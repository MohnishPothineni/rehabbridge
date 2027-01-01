from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from adapters import ExternalAdapters
from compute import LocalComputeAdapter
from main import create_app
from safety_gate import evaluate_red_flags
from schemas import PoseMetrics, PoseQuality, PoseTelemetry, RedFlagIntake
from storage import LocalDiskStorageAdapter
from tavily_client import (
    APPROVED_CLINICAL_DOMAINS,
    LocalClinicalTavilyAdapter,
    TavilyClinicalAdapter,
    _clean_citation_title,
    is_approved_clinical_url,
)


def test_tavily_prefers_html_over_pdf_and_cleans_raw_pdf_url_titles() -> None:
    class _FakeTavily:
        def search(self, **kwargs):
            return {
                "results": [
                    {
                        "url": "https://www.nhs.uk/docs/knee-red-flags.pdf",
                        "title": "https://www.nhs.uk/docs/knee-red-flags.pdf",
                        "content": "PDF red flags summary.",
                    },
                    {
                        "url": "https://medlineplus.gov/kneeinjuriesanddisorders.html",
                        "title": "Knee Injuries and Disorders",
                        "content": "HTML clinical page 1.",
                    },
                    {
                        "url": "https://www.nhs.uk/conditions/knee-pain/",
                        "title": "Knee pain - NHS",
                        "content": "HTML clinical page 2.",
                    },
                ]
            }

        def extract(self, urls, extract_depth="basic"):
            return {"results": [{"url": u, "raw_content": f"Extracted {u}"} for u in urls]}

    adapter = TavilyClinicalAdapter(client=_FakeTavily())
    res = adapter.retrieve_clinical_guidance("knee pain", "knee_mini_squat")
    assert [c.url for c in res.citations] == [
        "https://medlineplus.gov/kneeinjuriesanddisorders.html",
        "https://www.nhs.uk/conditions/knee-pain/",
    ]
    assert (
        _clean_citation_title(
            "https://gps.cityandhackneyccg.nhs.uk/docs/acute-knee-red-flags.pdf",
            "https://gps.cityandhackneyccg.nhs.uk/docs/acute-knee-red-flags.pdf",
            "nhs.uk",
        )
        == "Acute Knee Red Flags (nhs.uk PDF)"
    )
from token_factory import (
    LocalTokenFactoryAdapter,
    NEBIUS_TOKEN_FACTORY_BASE_URL,
    NebiusTokenFactoryAdapter,
    strip_markdown_fences,
    validate_nebius_base_url,
)


def _sample_intake(**overrides) -> RedFlagIntake:
    data = {
        "protocol_id": "knee_mini_squat",
        "pain_score": 2,
        "patient_note": "Stiff on stairs.",
        "consent_24h_delete": True,
        **overrides,
    }
    return RedFlagIntake(**data)


def _sample_telemetry(session_id: str = "s_tfTest123456") -> PoseTelemetry:
    return PoseTelemetry(
        session_id=session_id,
        protocol_id="knee_mini_squat",
        backend="local_cpu",
        model="rtmpose3d-body",
        fps=5,
        frame_count=15,
        duration_sec=3.0,
        quality=PoseQuality(
            mean_confidence=0.87,
            framing_ok=True,
            usable_frame_ratio=1.0,
            estimated_error_deg=4.0,
            warnings=[],
        ),
        metrics=PoseMetrics(
            primary_metric_label="Peak knee flexion",
            left_label="Left peak ROM",
            right_label="Right peak ROM",
            left_peak_rom_deg=96.0,
            right_peak_rom_deg=81.0,
            asymmetry_delta_deg=15.0,
            target_band_min_deg=60.0,
            target_band_max_deg=115.0,
            max_deviation_value=11.2,
            max_deviation_label="Right valgus drift (% hip width)",
            rep_count=1,
            rep_peaks_sec=[1.5],
        ),
        flagged_events=[],
        keyframes=[],
        frames=[],
    )


def _fake_resp(text: str, prompt_tokens: int = 120, completion_tokens: int = 60):
    return SimpleNamespace(
        choices=[SimpleNamespace(message=SimpleNamespace(content=text))],
        usage=SimpleNamespace(prompt_tokens=prompt_tokens, completion_tokens=completion_tokens),
    )


class _FakeOpenAIClient:
    def __init__(self, responses: list[str], model_ids: list[str] | None = None) -> None:
        self.responses = list(responses)
        self.calls: list[dict] = []
        self._model_ids = model_ids or [
            "nvidia/nemotron-3.5-super-vl-120b-a12b",
            "nvidia/Nemotron-3.5-Lightning",
        ]
        self.models = SimpleNamespace(
            list=lambda: SimpleNamespace(
                data=[SimpleNamespace(id=mid) for mid in self._model_ids]
            )
        )
        self.chat = SimpleNamespace(
            completions=SimpleNamespace(create=self._create)
        )

    def _create(self, **kwargs):
        self.calls.append(kwargs)
        text = self.responses.pop(0)
        return _fake_resp(text)


def test_direct_base_url_blocks_third_party_routers() -> None:
    assert validate_nebius_base_url(NEBIUS_TOKEN_FACTORY_BASE_URL) == NEBIUS_TOKEN_FACTORY_BASE_URL
    with pytest.raises(ValueError):
        validate_nebius_base_url("https://openrouter.ai/api/v1/")
    with pytest.raises(ValueError):
        validate_nebius_base_url("https://api.together.xyz/v1/")


def test_tavily_restricts_domains_filters_rogues_and_caches_extracts() -> None:
    assert is_approved_clinical_url("https://www.nhs.uk/conditions/knee-pain/")[0] is True
    assert is_approved_clinical_url("https://orthoinfo.aaos.org/en/recovery/knee/")[0] is True
    assert is_approved_clinical_url("https://random-fitness-blog.example/squats")[0] is False

    search_calls: list[dict] = []
    extract_calls: list[list[str]] = []

    class _FakeTavilyClient:
        def search(self, **kwargs):
            search_calls.append(kwargs)
            return {
                "results": [
                    {
                        "title": "Rogue Blog",
                        "url": "https://random-fitness-blog.example/squats",
                        "content": "Bad advice",
                    },
                    {
                        "title": "NHS Knee Exercises",
                        "url": "https://www.nhs.uk/conditions/knee-pain/",
                        "content": "NHS fallback snippet",
                    },
                    {
                        "title": "AAOS Knee Conditioning",
                        "url": "https://orthoinfo.aaos.org/en/recovery/knee-conditioning-program/",
                        "content": "AAOS fallback snippet",
                    },
                    {
                        "title": "MedlinePlus Knee",
                        "url": "https://medlineplus.gov/kneeinjuriesanddisorders.html",
                        "content": "Medline snippet",
                    },
                ]
            }

        def extract(self, urls, extract_depth="basic"):
            extract_calls.append(list(urls))
            return {
                "results": [
                    {"url": u, "raw_content": f"Verbatim extracted text from {u}."}
                    for u in urls
                ]
            }

    adapter = TavilyClinicalAdapter(client=_FakeTavilyClient())
    first = adapter.retrieve_clinical_guidance("knee mini squat rehab", "knee_mini_squat")
    assert search_calls[0]["include_domains_mode"] == "restrict"
    assert tuple(search_calls[0]["include_domains"]) == APPROVED_CLINICAL_DOMAINS
    assert extract_calls == [
        [
            "https://www.nhs.uk/conditions/knee-pain/",
            "https://orthoinfo.aaos.org/en/recovery/knee-conditioning-program/",
        ]
    ]
    assert first.search_hits == 3  # rogue domain excluded
    assert first.extracted_pages == 2
    assert len(first.citations) == 2
    assert first.citations[0].domain == "nhs.uk"
    assert "Verbatim extracted text" in first.citations[0].extracted_snippet

    # Second call runs live search() again, but skips redundant extract() via 24h cache
    second = adapter.retrieve_clinical_guidance("knee mini squat rehab", "knee_mini_squat")
    assert len(search_calls) == 2
    assert len(extract_calls) == 1
    assert len(second.citations) == 2


def test_vlm_fenced_json_repair_and_bounded_fallback() -> None:
    grounding = LocalClinicalTavilyAdapter().retrieve_clinical_guidance("knee", "knee_mini_squat")
    intake = _sample_intake()
    telemetry = _sample_telemetry()
    gate = evaluate_red_flags(intake)

    valid_json = json.dumps(
        {
            "safety_status": "caution",
            "headline": "Right knee stops 15.0° short of left.",
            "plain_language_summary": "Move slowly and avoid loose rugs.",
            "observations": [
                {
                    "timestamp_sec": 1.5,
                    "source": "combined_3d_and_vision",
                    "finding": "Mild inward drift at bottom of rep.",
                    "citation_ids": ["INVENTED_99"],
                }
            ],
            "environment_hazards": [],
            "drills": [
                {
                    "title": "Seated Heel Slide",
                    "dosage": "2x8 slow reps",
                    "cue": "Stop if sharp pain develops.",
                    "citation_id": "NHS_1",
                }
            ],
            "clinician_questions": ["Should I limit bend depth?"],
        }
    )
    assert strip_markdown_fences(f"Here you go:\n```json\n{valid_json}\n```") == valid_json

    # Case 1: fenced JSON succeeds in 1 call (0 retries) and clamps hallucinated citation ID
    client_ok = _FakeOpenAIClient([f"```json\n{valid_json}\n```"])
    adapter_ok = NebiusTokenFactoryAdapter(api_key="test", client=client_ok)
    res_ok = adapter_ok.generate_multimodal_assessment(
        intake=intake,
        telemetry=telemetry,
        keyframe_data_urls=[f"data:image/jpeg;base64,img{i}" for i in range(12)],
        grounding=grounding,
        gate=gate,
    )
    assert res_ok.used_fallback is False
    assert len(client_ok.calls) == 1
    assert res_ok.trace_calls[0].keyframes == 10  # capped at 10
    assert res_ok.trace_calls[0].input_tokens == 120
    assert res_ok.assessment.observations[0].citation_ids == [grounding.citations[0].id]

    # Case 2: malformed initial + valid repair -> exactly 1 retry
    client_repair = _FakeOpenAIClient(["{not valid json", valid_json])
    adapter_repair = NebiusTokenFactoryAdapter(api_key="test", client=client_repair)
    res_repair = adapter_repair.generate_multimodal_assessment(
        intake=intake,
        telemetry=telemetry,
        keyframe_data_urls=["data:image/jpeg;base64,abc"],
        grounding=grounding,
        gate=gate,
    )
    assert res_repair.used_fallback is False
    assert len(client_repair.calls) == 2
    assert [c.role for c in res_repair.trace_calls] == ["multimodal_assessment", "json_repair"]

    # Case 3: double malformed -> bounded at 1 retry -> safe degraded fallback
    client_fail = _FakeOpenAIClient(["not json 1", "still not json 2"])
    adapter_fail = NebiusTokenFactoryAdapter(api_key="test", client=client_fail)
    res_fail = adapter_fail.generate_multimodal_assessment(
        intake=intake,
        telemetry=telemetry,
        keyframe_data_urls=["data:image/jpeg;base64,abc"],
        grounding=grounding,
        gate=gate,
    )
    assert res_fail.used_fallback is True
    assert len(client_fail.calls) == 2
    assert res_fail.assessment.citations == grounding.citations
    assert "96.0°" in res_fail.assessment.plain_language_summary
    assert "81.0°" in res_fail.assessment.plain_language_summary


def test_red_flag_skips_vlm_and_translates_all_languages() -> None:
    grounding = LocalClinicalTavilyAdapter().retrieve_clinical_guidance(
        "urgent knee", "knee_mini_squat", urgent_only=True
    )
    red_intake = _sample_intake(pain_score=9, acute_trauma_or_pop=True)
    red_gate = evaluate_red_flags(red_intake)

    client_red = _FakeOpenAIClient([])
    adapter_red = NebiusTokenFactoryAdapter(api_key="test", client=client_red)
    red_res = adapter_red.generate_multimodal_assessment(
        intake=red_intake,
        telemetry=_sample_telemetry(),
        keyframe_data_urls=[],
        grounding=grounding,
        gate=red_gate,
    )
    assert client_red.calls == []  # never calls VLM for drills on red-flag stop
    assert red_res.assessment.red_flag_override is True
    assert red_res.assessment.safety_status == "stop"
    assert red_res.assessment.drills == []
    assert red_res.assessment.citations == grounding.citations

    trans_json = json.dumps(
        {
            "en": "Move slowly.",
            "es": "Muévase despacio.",
            "fr": "Bougez lentement.",
            "hi": "धीरे चलें।",
            "ar": "تحرك ببطء.",
        }
    )
    client_tr = _FakeOpenAIClient([f"```json\n{trans_json}\n```"])
    adapter_tr = NebiusTokenFactoryAdapter(api_key="test", client=client_tr)
    tr_res = adapter_tr.translate_summary("Move slowly.")
    assert tr_res.translations["es"] == "Muévase despacio."
    assert tr_res.translations["ar"] == "تحرك ببطء."
    assert tr_res.trace_call.role == "translation"
    assert tr_res.trace_call.model == "nvidia/Nemotron-3.5-Lightning"


def test_full_analyze_pipeline_emits_tavily_and_nemotron_stages_and_trace(tmp_path: Path) -> None:
    storage = LocalDiskStorageAdapter(base_dir=tmp_path / "store", secret=b"t06-secret")
    compute = LocalComputeAdapter(backend="local_cpu", data_root=storage.base_dir)
    adapters = ExternalAdapters(
        storage=storage,
        compute=compute,
        token_factory=LocalTokenFactoryAdapter(),
        tavily=LocalClinicalTavilyAdapter(),
        composio=object(),  # type: ignore[arg-type]
    )
    app = create_app(db_path=tmp_path / "sessions.db", adapters=adapters)
    client = TestClient(app)

    created = client.post(
        "/api/sessions",
        json={"protocol_id": "knee_mini_squat", "pain_score": 2, "consent_24h_delete": True},
    )
    assert created.status_code == 201
    session_id = created.json()["id"]

    clip_path = storage.base_dir / "sessions" / session_id / "input.mp4"
    clip_path.parent.mkdir(parents=True, exist_ok=True)
    proc = subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-f",
            "lavfi",
            "-i",
            "testsrc2=duration=3:size=640x360:rate=10",
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            str(clip_path),
        ],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 0, proc.stderr

    assert client.post(f"/api/sessions/{session_id}/analyze").status_code == 202
    sse_out = ""
    with client.stream("GET", f"/api/sessions/{session_id}/events") as stream:
        for chunk in stream.iter_text():
            sse_out += chunk

    assert "tavily_retrieval" in sse_out
    assert "nemotron_reasoning" in sse_out
    assert '"stage": "complete"' in sse_out

    fetched = client.get(f"/api/sessions/{session_id}").json()
    assert len(fetched["assessment"]["drills"]) >= 1
    assert len(fetched["assessment"]["citations"]) >= 2
    assert set(fetched["assessment"]["translations"].keys()) == {"en", "es", "fr", "hi", "ar"}
    assert len(fetched["trace"]["token_factory"]) == 3
    assert fetched["trace"]["tavily"]["extracted_pages"] >= 1


def test_strip_think_blocks_and_resolve_live_nemotron_slugs() -> None:
    raw = '<think>{"ignored": true}</think>\n```json\n{"safety_status": "cleared"}\n```'
    assert strip_markdown_fences(raw) == '{"safety_status": "cleared"}'

    client = _FakeOpenAIClient(
        [
            "<think>plan search terms</think>\nknee osteoarthritis safe mini squat guidelines",
            json.dumps({"en": "Ok.", "es": "Bien."}),
        ],
        model_ids=["nvidia/Nemotron-3.5-Super-VL", "nvidia/Nemotron-3_5-Lightning"],
    )
    adapter = NebiusTokenFactoryAdapter(api_key="test", client=client)
    q_res = adapter.generate_clinical_query(_sample_intake(), _sample_telemetry())
    assert q_res.query == "knee osteoarthritis safe mini squat guidelines"
    assert q_res.trace_call.model == "nvidia/Nemotron-3_5-Lightning"
    assert adapter._vl_model() == "nvidia/Nemotron-3.5-Super-VL"
    assert client.calls[0]["max_tokens"] == 300
    assert client.calls[0]["extra_body"] == {"chat_template_kwargs": {"enable_thinking": False}}

    tr_res = adapter.translate_summary("Ok.", ("en", "es"))
    assert tr_res.translations["es"] == "Bien."
    assert tr_res.trace_call.model == "nvidia/Nemotron-3_5-Lightning"
    assert client.calls[1]["max_tokens"] == 1400


def test_local_compute_adapter_bridges_remote_storage(tmp_path: Path) -> None:
    clip_path = tmp_path / "sample.mp4"
    proc = subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-f",
            "lavfi",
            "-i",
            "testsrc2=duration=2:size=320x240:rate=10",
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            str(clip_path),
        ],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 0, proc.stderr

    class _InMemoryS3Storage:
        def __init__(self) -> None:
            self.objects: dict[str, tuple[bytes, str]] = {}

        def object_exists(self, key: str) -> bool:
            return key in self.objects

        def read_bytes(self, key: str) -> bytes:
            return self.objects[key][0]

        def put_bytes(
            self,
            key: str,
            data: bytes,
            content_type: str = "application/octet-stream",
        ) -> None:
            self.objects[key] = (data, content_type)

    session_id = "s_bridgeTest123"
    mem_storage = _InMemoryS3Storage()
    mem_storage.put_bytes(f"sessions/{session_id}/input.mp4", clip_path.read_bytes(), "video/mp4")

    adapter = LocalComputeAdapter(backend="local_cpu", storage=mem_storage)
    result = adapter.run_analysis(session_id=session_id, protocol_id="knee_mini_squat")
    assert result.telemetry.session_id == session_id

    uploaded_keys = set(mem_storage.objects.keys())
    assert f"sessions/{session_id}/playback.mp4" in uploaded_keys
    assert f"sessions/{session_id}/skeleton.mp4" in uploaded_keys
    assert f"sessions/{session_id}/telemetry.json" in uploaded_keys
    assert any(k.startswith(f"sessions/{session_id}/keyframes/") and k.endswith(".jpg") for k in uploaded_keys)
    assert mem_storage.objects[f"sessions/{session_id}/playback.mp4"][1] == "video/mp4"
    assert mem_storage.objects[f"sessions/{session_id}/telemetry.json"][1] == "application/json"
