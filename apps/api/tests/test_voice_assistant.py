from __future__ import annotations

import json
import sys
from pathlib import Path
from types import SimpleNamespace

import httpx
import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from adapters import ExternalAdapters
from composio_adapter import LocalDemoComposioAdapter
from compute import LocalComputeAdapter
from main import create_app
from schemas import VoiceCommandRequest, VoicePageContext
from speech_client import (
    DisabledGpuSpeechAdapter,
    MAX_AUDIO_UPLOAD_BYTES,
    NebiusGpuSpeechAdapter,
    SpeechServiceUnavailableError,
)
from storage import LocalDiskStorageAdapter
from tavily_client import LocalClinicalTavilyAdapter
from token_factory import LocalTokenFactoryAdapter
from voice_agent import LocalVoiceCommandAdapter, NebiusVoiceCommandAdapter


def test_local_voice_agent_multi_intent_intake_and_submit() -> None:
    agent = LocalVoiceCommandAdapter()
    req = VoiceCommandRequest(
        transcript="shoulder test, age 68, pain 2, note: stiff reaching shelves, I consent to 24 hour delete, begin screening",
        language="en",
        context=VoicePageContext(route="home"),
    )
    res = agent.interpret_command(req)
    names = [tc.name for tc in res.tool_calls]
    assert "select_protocol" in names
    assert "set_age_band" in names
    assert "set_pain_score" in names
    assert "set_patient_note" in names
    assert "set_consent_24h" in names
    assert names[-1] == "submit_safety_check"

    by_name = {tc.name: tc.arguments for tc in res.tool_calls}
    assert by_name["select_protocol"]["protocol_id"] == "shoulder_abduction"
    assert by_name["set_age_band"]["age_band"] == "65+"
    assert by_name["set_pain_score"]["score"] == 2
    assert by_name["set_consent_24h"]["accepted"] is True


def test_local_voice_agent_studio_controls_and_care_actions() -> None:
    agent = LocalVoiceCommandAdapter()
    res = agent.interpret_command(
        VoiceCommandRequest(
            transcript="open evidence tab, turn on large text, switch to Spanish, seek to 10.6 seconds, hide goniometer, show skeleton-only video, open pipeline trace",
            context=VoicePageContext(route="session", session_id="case-a-knee-valgus", has_analysis=True, has_skeleton_video=True),
        )
    )
    by_name = {tc.name: tc.arguments for tc in res.tool_calls}
    assert by_name["switch_tab"]["tab"] == "evidence"
    assert by_name["set_large_text"]["enabled"] is True
    assert by_name["set_language"]["language"] == "es"
    assert by_name["control_playback"] == {"action": "seek", "time_sec": 10.6}
    assert by_name["toggle_overlay_layer"] == {"layer": "goniometer", "enabled": False}
    assert by_name["set_video_view"]["mode"] == "skeleton"
    assert by_name["toggle_pipeline_trace"]["open"] is True

    care = agent.interpret_command(
        VoiceCommandRequest(
            transcript="email doctor@clinic.org and run all 3 care actions",
            context=VoicePageContext(route="session", session_id="s_test123456"),
        )
    )
    care_calls = [tc for tc in care.tool_calls if tc.name == "care_and_export"]
    assert any(c.arguments == {"action": "set_email", "email": "doctor@clinic.org"} for c in care_calls)
    assert any(
        c.arguments == {
            "action": "run_actions",
            "actions": ["calendar_schedule", "notion_log", "gmail_report"],
        }
        for c in care_calls
    )


def test_voice_safety_guards_block_workout_on_red_flag_and_require_delete_confirm() -> None:
    agent = LocalVoiceCommandAdapter()

    # Red-flag stop blocks workout actions & upload/analyze
    stop_res = agent.interpret_command(
        VoiceCommandRequest(
            transcript="upload clip, run analysis, and run all 3 care actions",
            context=VoicePageContext(route="session", session_id="case-c-red-flag-stop", red_flag_override=True),
        )
    )
    assert not any(tc.name == "upload_or_analyze" for tc in stop_res.tool_calls)
    assert not any(tc.name == "care_and_export" for tc in stop_res.tool_calls)
    assert "blocked" in stop_res.spoken_reply.lower()

    # Delete requires explicit two-step confirmation
    first_del = agent.interpret_command(
        VoiceCommandRequest(
            transcript="delete my video",
            context=VoicePageContext(route="session", session_id="s_live12345678", is_reference_case=False),
        )
    )
    assert first_del.requires_confirmation is True
    assert first_del.tool_calls[0].arguments == {"confirmed": False}

    second_del = agent.interpret_command(
        VoiceCommandRequest(
            transcript="confirm delete",
            context=VoicePageContext(
                route="session",
                session_id="s_live12345678",
                is_reference_case=False,
                pending_delete_confirmation=True,
            ),
        )
    )
    assert second_del.requires_confirmation is False
    assert second_del.tool_calls[0].arguments == {"confirmed": True}

    # Protected reference case refuses deletion
    ref_del = agent.interpret_command(
        VoiceCommandRequest(
            transcript="confirm delete",
            context=VoicePageContext(route="session", session_id="case-a-knee-valgus", is_reference_case=True, pending_delete_confirmation=True),
        )
    )
    assert ref_del.tool_calls == []
    assert "read-only" in ref_del.spoken_reply.lower()


def test_nebius_voice_adapter_direct_tool_calls_and_fallback() -> None:
    calls_seen: list[dict] = []

    class _FakeToolClient:
        def __init__(self, should_fail: bool = False) -> None:
            self.should_fail = should_fail
            self.models = SimpleNamespace(
                list=lambda: SimpleNamespace(
                    data=[SimpleNamespace(id="nvidia/Nemotron-3.5-Lightning")]
                )
            )
            self.chat = SimpleNamespace(completions=SimpleNamespace(create=self._create))

        def _create(self, **kwargs):
            calls_seen.append(kwargs)
            if self.should_fail:
                raise RuntimeError("Token Factory timeout")
            return SimpleNamespace(
                choices=[
                    SimpleNamespace(
                        message=SimpleNamespace(
                            content="Switched to Evidence tab.",
                            tool_calls=[
                                SimpleNamespace(
                                    function=SimpleNamespace(
                                        name="switch_tab",
                                        arguments=json.dumps({"tab": "evidence"}),
                                    )
                                ),
                                SimpleNamespace(
                                    function=SimpleNamespace(
                                        name="unknown_hallucinated_tool",
                                        arguments="{}",
                                    )
                                ),
                            ],
                        )
                    )
                ]
            )

    ok_adapter = NebiusVoiceCommandAdapter(api_key="test", client=_FakeToolClient())
    ok_res = ok_adapter.interpret_command(
        VoiceCommandRequest(transcript="open evidence", context=VoicePageContext(route="session"))
    )
    assert ok_res.used_fallback is False
    assert ok_res.model == "nvidia/Nemotron-3.5-Lightning"
    assert [tc.name for tc in ok_res.tool_calls] == ["switch_tab"]
    assert calls_seen[0]["tool_choice"] == "auto"

    fail_adapter = NebiusVoiceCommandAdapter(api_key="test", client=_FakeToolClient(should_fail=True))
    fallback_res = fail_adapter.interpret_command(
        VoiceCommandRequest(transcript="open evidence tab", context=VoicePageContext(route="session"))
    )
    assert fallback_res.used_fallback is True
    assert [tc.name for tc in fallback_res.tool_calls] == ["switch_tab"]


def test_nebius_gpu_speech_adapter_and_http_endpoints(tmp_path: Path) -> None:
    seen_requests: list[tuple[str, dict]] = []

    class _FakeHttpClient:
        def post(self, url: str, headers: dict | None = None, timeout: float = 15.0, **kwargs):
            seen_requests.append((url, dict(headers or {})))
            if url.endswith("/v1/audio/transcriptions"):
                return httpx.Response(200, json={"text": "pain 2, shoulder test"})
            if url.endswith("/v1/audio/speech"):
                return httpx.Response(200, content=b"RIFFWAVEBYTES", headers={"content-type": "audio/wav"})
            return httpx.Response(404)

    # 1) Disabled speech adapter returns honest capabilities and 503 on STT/TTS
    disabled_app = create_app(
        db_path=tmp_path / "disabled.db",
        adapters=ExternalAdapters(
            storage=LocalDiskStorageAdapter(base_dir=tmp_path / "s1", secret=b"k1"),
            compute=LocalComputeAdapter(backend="local_cpu", data_root=tmp_path / "s1"),
            token_factory=LocalTokenFactoryAdapter(),
            tavily=LocalClinicalTavilyAdapter(),
            composio=LocalDemoComposioAdapter(),
            voice_agent=LocalVoiceCommandAdapter(),
            speech=DisabledGpuSpeechAdapter(),
        ),
    )
    dc = TestClient(disabled_app)
    caps = dc.get("/api/voice/capabilities").json()
    assert caps["speech_backend"] == "browser_fallback"
    assert caps["gpu_speech_configured"] is False
    assert dc.post("/api/voice/stt", content=b"", headers={"Content-Type": "audio/webm"}).status_code == 422
    assert dc.post("/api/voice/stt", content=b"x" * (MAX_AUDIO_UPLOAD_BYTES + 1)).status_code == 413
    assert dc.post("/api/voice/stt", content=b"fakeaudio", headers={"Content-Type": "audio/webm"}).status_code == 503
    assert dc.post("/api/voice/tts", json={"text": "Hello", "language": "en"}).status_code == 503
    cmd_res = dc.post("/api/voice/command", json={"transcript": "open case a", "language": "en"})
    assert cmd_res.status_code == 200
    assert cmd_res.json()["tool_calls"][0] == {"name": "navigate_to", "arguments": {"target": "case_a"}}

    # 2) Configured NVIDIA GPU speech adapter proxies STT + TTS with Bearer token
    gpu_speech = NebiusGpuSpeechAdapter(
        endpoint_url="https://speech.nebius.example",
        api_key="secret-token",
        http_client=_FakeHttpClient(),
    )
    gpu_app = create_app(
        db_path=tmp_path / "gpu.db",
        adapters=ExternalAdapters(
            storage=LocalDiskStorageAdapter(base_dir=tmp_path / "s2", secret=b"k2"),
            compute=LocalComputeAdapter(backend="local_cpu", data_root=tmp_path / "s2"),
            token_factory=LocalTokenFactoryAdapter(),
            tavily=LocalClinicalTavilyAdapter(),
            composio=LocalDemoComposioAdapter(),
            voice_agent=LocalVoiceCommandAdapter(),
            speech=gpu_speech,
        ),
    )
    gc = TestClient(gpu_app)
    gcaps = gc.get("/api/voice/capabilities").json()
    assert gcaps["speech_backend"] == "nebius_nvidia_gpu"
    assert gcaps["gpu_speech_configured"] is True
    assert gcaps["stt_model"] == "nvidia/parakeet-tdt-0.6b-v2"
    assert gcaps["tts_model"] == "nvidia/magpie-tts-multilingual"

    stt = gc.post("/api/voice/stt?language=es", content=b"fakewebm", headers={"Content-Type": "audio/webm"})
    assert stt.status_code == 200
    assert stt.json()["transcript"] == "pain 2, shoulder test"
    assert stt.json()["backend"] == "nebius_nvidia_gpu"

    tts = gc.post("/api/voice/tts", json={"text": "Move slowly", "language": "en"})
    assert tts.status_code == 200
    assert tts.content == b"RIFFWAVEBYTES"
    assert tts.headers["x-rehabbridge-speech-backend"] == "nebius_nvidia_gpu"
    assert seen_requests[0][1]["Authorization"] == "Bearer secret-token"

    with pytest.raises(SpeechServiceUnavailableError):
        DisabledGpuSpeechAdapter().synthesize_speech("hi", "en")
