"""Hands-free voice command interpreter with OpenAI tool-calling against Nebius Token Factory."""

from __future__ import annotations

import json
import os
import re
from typing import Any, Sequence

from schemas import (
    VoiceCommandRequest,
    VoiceCommandResponse,
    VoicePageContext,
    VoiceToolCall,
)
from token_factory import (
    DEFAULT_LIGHTNING_MODEL,
    LIGHTNING_MODEL_CANDIDATES,
    NEBIUS_TOKEN_FACTORY_BASE_URL,
    NO_THINK_EXTRA_BODY,
    resolve_active_model_slug,
    validate_nebius_base_url,
)

ALLOWED_NAV_TARGETS = {"home", "case_a", "case_b", "case_c", "intake"}
ALLOWED_LANGUAGES = {"en", "es", "fr", "hi", "ar"}
ALLOWED_READ_SCOPES = {
    "page_summary",
    "protocol_guide",
    "drills",
    "red_flags",
    "metrics",
    "clinician_questions",
}
ALLOWED_PROTOCOLS = {
    "knee_mini_squat",
    "shoulder_abduction",
    "sit_to_stand_5x",
    "balance_hold",
}
ALLOWED_AGE_BANDS = {"18-34", "35-49", "50-64", "65+"}
ALLOWED_RED_FLAGS = {
    "acute_trauma_or_pop",
    "radiating_nerve_symptoms",
    "calf_swelling_or_warmth",
    "unapproved_post_op",
    "dizziness_or_chest_pain",
}
ALLOWED_TABS = {"summary", "evidence", "care"}
ALLOWED_PLAYBACK_ACTIONS = {
    "play",
    "pause",
    "seek",
    "step_forward",
    "step_back",
    "next_flag",
    "prev_flag",
}
ALLOWED_LAYERS = {"goniometer", "landmarks", "ref_band"}
ALLOWED_VIDEO_MODES = {"original", "skeleton"}
ALLOWED_UPLOAD_ACTIONS = {
    "focus_file_picker",
    "upload_clip",
    "run_analysis",
    "start_retake",
}
ALLOWED_CARE_ACTIONS_MODES = {
    "set_mode",
    "set_skeleton_only",
    "set_email",
    "run_actions",
    "copy_link",
    "print_pdf",
}
ALLOWED_WORKOUT_CARE = {"calendar_schedule", "notion_log", "gmail_report"}
ALLOWED_REFERRAL_CARE = {"clinician_booking", "clinician_referral_email"}
ALLOWED_ALL_CARE = ALLOWED_WORKOUT_CARE | ALLOWED_REFERRAL_CARE

VOICE_TOOLS: list[dict[str, Any]] = [
    {
        "type": "function",
        "function": {
            "name": "navigate_to",
            "description": "Navigate to another RehabBridge page or section.",
            "parameters": {
                "type": "object",
                "properties": {
                    "target": {
                        "type": "string",
                        "enum": sorted(ALLOWED_NAV_TARGETS),
                    }
                },
                "required": ["target"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "set_language",
            "description": "Switch website language (en, es, fr, hi, ar).",
            "parameters": {
                "type": "object",
                "properties": {
                    "language": {"type": "string", "enum": sorted(ALLOWED_LANGUAGES)}
                },
                "required": ["language"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "set_large_text",
            "description": "Turn A+ large text accessibility mode on or off.",
            "parameters": {
                "type": "object",
                "properties": {"enabled": {"type": "boolean"}},
                "required": ["enabled"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "read_aloud",
            "description": "Read part of the current screen aloud using text-to-speech.",
            "parameters": {
                "type": "object",
                "properties": {
                    "scope": {"type": "string", "enum": sorted(ALLOWED_READ_SCOPES)},
                    "drill_index": {"type": "integer", "minimum": 0},
                },
                "required": ["scope"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "stop_speaking",
            "description": "Stop active text-to-speech audio immediately.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "select_protocol",
            "description": "Select a movement screening protocol on the intake form.",
            "parameters": {
                "type": "object",
                "properties": {
                    "protocol_id": {"type": "string", "enum": sorted(ALLOWED_PROTOCOLS)}
                },
                "required": ["protocol_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "set_age_band",
            "description": "Set user age band on the safety intake form.",
            "parameters": {
                "type": "object",
                "properties": {
                    "age_band": {"type": "string", "enum": sorted(ALLOWED_AGE_BANDS)}
                },
                "required": ["age_band"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "set_pain_score",
            "description": "Set today's pain level (0 to 10) on the safety intake form.",
            "parameters": {
                "type": "object",
                "properties": {"score": {"type": "integer", "minimum": 0, "maximum": 10}},
                "required": ["score"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "set_red_flag",
            "description": "Check or uncheck one of the 5 medical red-flag intake items.",
            "parameters": {
                "type": "object",
                "properties": {
                    "flag": {"type": "string", "enum": sorted(ALLOWED_RED_FLAGS)},
                    "value": {"type": "boolean"},
                },
                "required": ["flag", "value"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "set_patient_note",
            "description": "Fill the optional movement note on the intake form.",
            "parameters": {
                "type": "object",
                "properties": {"note": {"type": "string"}},
                "required": ["note"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "set_consent_24h",
            "description": "Accept or revoke the 24-hour auto-delete consent checkbox. Only pass true when the user explicitly consents.",
            "parameters": {
                "type": "object",
                "properties": {"accepted": {"type": "boolean"}},
                "required": ["accepted"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "submit_safety_check",
            "description": "Submit the 15-second safety check form.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "switch_tab",
            "description": "Switch Examination Studio dossier tab.",
            "parameters": {
                "type": "object",
                "properties": {"tab": {"type": "string", "enum": sorted(ALLOWED_TABS)}},
                "required": ["tab"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "control_playback",
            "description": "Control video/goniometer playback and timeline seeking.",
            "parameters": {
                "type": "object",
                "properties": {
                    "action": {"type": "string", "enum": sorted(ALLOWED_PLAYBACK_ACTIONS)},
                    "time_sec": {"type": "number", "minimum": 0},
                },
                "required": ["action"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "toggle_overlay_layer",
            "description": "Toggle or set Digital Goniometer overlay layers.",
            "parameters": {
                "type": "object",
                "properties": {
                    "layer": {"type": "string", "enum": sorted(ALLOWED_LAYERS)},
                    "enabled": {"type": "boolean"},
                },
                "required": ["layer"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "set_video_view",
            "description": "Switch between original clip and skeleton-only privacy preview.",
            "parameters": {
                "type": "object",
                "properties": {"mode": {"type": "string", "enum": sorted(ALLOWED_VIDEO_MODES)}},
                "required": ["mode"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "toggle_pipeline_trace",
            "description": "Open or close the Pipeline Trace inspection drawer.",
            "parameters": {
                "type": "object",
                "properties": {"open": {"type": "boolean"}},
                "required": ["open"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "upload_or_analyze",
            "description": "Open file picker, upload clip, start 3D pose analysis, or start a retake.",
            "parameters": {
                "type": "object",
                "properties": {"action": {"type": "string", "enum": sorted(ALLOWED_UPLOAD_ACTIONS)}},
                "required": ["action"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "care_and_export",
            "description": "Configure care mode, skeleton-only privacy, clinician email, run care/referral actions, copy link, or print PDF.",
            "parameters": {
                "type": "object",
                "properties": {
                    "action": {"type": "string", "enum": sorted(ALLOWED_CARE_ACTIONS_MODES)},
                    "mode": {"type": "string", "enum": ["demo_workspace", "user_oauth"]},
                    "skeleton_only": {"type": "boolean"},
                    "email": {"type": "string"},
                    "actions": {
                        "type": "array",
                        "items": {"type": "string", "enum": sorted(ALLOWED_ALL_CARE)},
                    },
                },
                "required": ["action"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "delete_session_data",
            "description": "Delete session video and stored records. Requires two-step confirmation.",
            "parameters": {
                "type": "object",
                "properties": {"confirmed": {"type": "boolean"}},
                "required": ["confirmed"],
            },
        },
    },
]

VOICE_SYSTEM_PROMPT = (
    "You are RehabBridge's hands-free accessibility assistant. Convert the user's spoken "
    "command into zero or more tool calls controlling the RehabBridge website, plus a brief "
    "plain-language spoken reply (1-2 short sentences). Rules: "
    "Never invent medical advice or diagnoses. "
    "Only call set_consent_24h(accepted=true) if the user explicitly gives consent. "
    "Only call delete_session_data(confirmed=true) when context.pending_delete_confirmation is true "
    "or the user explicitly says 'confirm delete' / 'yes delete' / 'permanently delete'. "
    "On red-flag stop sessions (red_flag_override=true), never run workout care actions or upload/analyze."
)


def _explicit_delete_confirmed(transcript: str) -> bool:
    low = transcript.lower()
    return any(
        phrase in low
        for phrase in (
            "confirm delete",
            "confirm deletion",
            "yes delete",
            "yes, delete",
            "permanently delete",
            "go ahead and delete",
        )
    )


def sanitize_voice_tool_calls(
    tool_calls: Sequence[VoiceToolCall],
    context: VoicePageContext,
    transcript: str,
) -> tuple[list[VoiceToolCall], bool, str | None]:
    """Enforce allowed tool schemas, red-flag medical blocks, and two-step delete confirmation."""
    sanitized: list[VoiceToolCall] = []
    requires_confirmation = False
    safety_note: str | None = None

    for call in tool_calls:
        name = call.name
        args = dict(call.arguments or {})

        if name == "navigate_to":
            target = str(args.get("target", ""))
            if target in ALLOWED_NAV_TARGETS:
                sanitized.append(VoiceToolCall(name=name, arguments={"target": target}))
        elif name == "set_language":
            lang = str(args.get("language", "")).lower()
            if lang in ALLOWED_LANGUAGES:
                sanitized.append(VoiceToolCall(name=name, arguments={"language": lang}))
        elif name == "set_large_text":
            if isinstance(args.get("enabled"), bool):
                sanitized.append(VoiceToolCall(name=name, arguments={"enabled": args["enabled"]}))
        elif name == "read_aloud":
            scope = str(args.get("scope", "page_summary"))
            if scope in ALLOWED_READ_SCOPES:
                clean: dict[str, Any] = {"scope": scope}
                if isinstance(args.get("drill_index"), int) and args["drill_index"] >= 0:
                    clean["drill_index"] = args["drill_index"]
                sanitized.append(VoiceToolCall(name=name, arguments=clean))
        elif name == "stop_speaking":
            sanitized.append(VoiceToolCall(name=name, arguments={}))
        elif name == "select_protocol":
            proto = str(args.get("protocol_id", ""))
            if proto in ALLOWED_PROTOCOLS:
                sanitized.append(VoiceToolCall(name=name, arguments={"protocol_id": proto}))
        elif name == "set_age_band":
            band = str(args.get("age_band", ""))
            if band in ALLOWED_AGE_BANDS:
                sanitized.append(VoiceToolCall(name=name, arguments={"age_band": band}))
        elif name == "set_pain_score":
            raw_score = args.get("score")
            if isinstance(raw_score, (int, float)):
                clamped = max(0, min(10, int(round(raw_score))))
                sanitized.append(VoiceToolCall(name=name, arguments={"score": clamped}))
        elif name == "set_red_flag":
            flag = str(args.get("flag", ""))
            if flag in ALLOWED_RED_FLAGS and isinstance(args.get("value"), bool):
                sanitized.append(VoiceToolCall(name=name, arguments={"flag": flag, "value": args["value"]}))
        elif name == "set_patient_note":
            note = str(args.get("note", "")).strip()
            if note:
                sanitized.append(VoiceToolCall(name=name, arguments={"note": note[:500]}))
        elif name == "set_consent_24h":
            if isinstance(args.get("accepted"), bool):
                sanitized.append(VoiceToolCall(name=name, arguments={"accepted": args["accepted"]}))
        elif name == "submit_safety_check":
            sanitized.append(VoiceToolCall(name=name, arguments={}))
        elif name == "switch_tab":
            tab = str(args.get("tab", ""))
            if tab in ALLOWED_TABS:
                sanitized.append(VoiceToolCall(name=name, arguments={"tab": tab}))
        elif name == "control_playback":
            action = str(args.get("action", ""))
            if action in ALLOWED_PLAYBACK_ACTIONS:
                clean_pb: dict[str, Any] = {"action": action}
                if action == "seek" and isinstance(args.get("time_sec"), (int, float)):
                    clean_pb["time_sec"] = max(0.0, float(args["time_sec"]))
                sanitized.append(VoiceToolCall(name=name, arguments=clean_pb))
        elif name == "toggle_overlay_layer":
            layer = str(args.get("layer", ""))
            if layer in ALLOWED_LAYERS:
                clean_layer: dict[str, Any] = {"layer": layer}
                if isinstance(args.get("enabled"), bool):
                    clean_layer["enabled"] = args["enabled"]
                sanitized.append(VoiceToolCall(name=name, arguments=clean_layer))
        elif name == "set_video_view":
            mode = str(args.get("mode", ""))
            if mode in ALLOWED_VIDEO_MODES:
                sanitized.append(VoiceToolCall(name=name, arguments={"mode": mode}))
        elif name == "toggle_pipeline_trace":
            if isinstance(args.get("open"), bool):
                sanitized.append(VoiceToolCall(name=name, arguments={"open": args["open"]}))
        elif name == "upload_or_analyze":
            if context.red_flag_override:
                safety_note = "Upload and 3D pose analysis are blocked on a red-flag safety stop session."
                continue
            action = str(args.get("action", ""))
            if action in ALLOWED_UPLOAD_ACTIONS:
                sanitized.append(VoiceToolCall(name=name, arguments={"action": action}))
        elif name == "care_and_export":
            action = str(args.get("action", ""))
            if action not in ALLOWED_CARE_ACTIONS_MODES:
                continue
            if action == "set_mode":
                mode = str(args.get("mode", ""))
                if mode in ("demo_workspace", "user_oauth"):
                    sanitized.append(VoiceToolCall(name=name, arguments={"action": action, "mode": mode}))
            elif action == "set_skeleton_only":
                if isinstance(args.get("skeleton_only"), bool):
                    sanitized.append(
                        VoiceToolCall(
                            name=name,
                            arguments={"action": action, "skeleton_only": args["skeleton_only"]},
                        )
                    )
            elif action == "set_email":
                email = str(args.get("email", "")).strip()
                if email:
                    sanitized.append(VoiceToolCall(name=name, arguments={"action": action, "email": email}))
            elif action == "run_actions":
                raw_actions = args.get("actions") or []
                clean_actions = [str(a) for a in raw_actions if str(a) in ALLOWED_ALL_CARE]
                if context.red_flag_override:
                    blocked = [a for a in clean_actions if a in ALLOWED_WORKOUT_CARE]
                    clean_actions = [a for a in clean_actions if a in ALLOWED_REFERRAL_CARE]
                    if blocked:
                        safety_note = (
                            "Workout care actions are blocked on a red-flag stop session. "
                            "Only clinician referral actions are allowed."
                        )
                if clean_actions:
                    sanitized.append(
                        VoiceToolCall(
                            name=name,
                            arguments={"action": action, "actions": clean_actions},
                        )
                    )
            else:
                sanitized.append(VoiceToolCall(name=name, arguments={"action": action}))
        elif name == "delete_session_data":
            if context.is_reference_case:
                safety_note = "Protected reference cases are read-only and cannot be deleted."
                continue
            wants_confirm = bool(args.get("confirmed"))
            is_confirmed = wants_confirm and (
                context.pending_delete_confirmation or _explicit_delete_confirmed(transcript)
            )
            if not is_confirmed:
                requires_confirmation = True
                sanitized.append(VoiceToolCall(name=name, arguments={"confirmed": False}))
            else:
                sanitized.append(VoiceToolCall(name=name, arguments={"confirmed": True}))

    return sanitized, requires_confirmation, safety_note


def _parse_age_band(low: str) -> str | None:
    if re.search(r"\b(65\+|65\s*plus|over\s*65|65\s*and\s*over|older\s*than\s*65)\b", low):
        return "65+"
    if re.search(r"\b50\s*[-–to]+\s*64\b", low):
        return "50-64"
    if re.search(r"\b35\s*[-–to]+\s*49\b", low):
        return "35-49"
    if re.search(r"\b18\s*[-–to]+\s*34\b", low):
        return "18-34"
    m = re.search(r"\b(?:age|i'?m|i\s+am)\s*(?:is\s*)?(\d{2})\b", low)
    if not m:
        m = re.search(r"\b(\d{2})\s*years?\s*old\b", low)
    if m:
        age = int(m.group(1))
        if age >= 65:
            return "65+"
        if age >= 50:
            return "50-64"
        if age >= 35:
            return "35-49"
        if age >= 18:
            return "18-34"
    return None


class LocalVoiceCommandAdapter:
    """Deterministic zero-cloud multi-intent voice command parser covering all 20 tools."""

    def interpret_command(self, req: VoiceCommandRequest) -> VoiceCommandResponse:
        text = req.transcript.strip()
        low = text.lower()
        calls: list[VoiceToolCall] = []
        notes: list[str] = []

        # Stop speaking
        if re.search(r"\b(stop speaking|stop reading|stop audio|be quiet|quiet please|mute audio)\b", low):
            calls.append(VoiceToolCall(name="stop_speaking", arguments={}))
            notes.append("Stopped audio.")

        # Explicit patient note extraction (before other keyword matching on note text)
        note_match = re.search(
            r"\b(?:patient\s+note|add\s+note|my\s+note\s+is|note)\s*[:\-]?\s*([^,;\n]+)",
            text,
            flags=re.IGNORECASE,
        )
        if note_match and not re.search(r"\b(notion|open note)\b", low):
            note_val = note_match.group(1).strip().strip('"').strip("'")
            note_val = re.sub(r"\s+(?:and\s+)?(?:i\s+consent|begin\s+screening|submit).*$", "", note_val, flags=re.IGNORECASE).strip()
            if note_val:
                calls.append(VoiceToolCall(name="set_patient_note", arguments={"note": note_val}))
                notes.append("Added movement note.")

        # Language switching
        lang_map = [
            (r"\b(switch|change|set)(?:\s+\w+){0,2}\s+(?:to\s+)?(?:spanish|español)\b|\bin spanish\b", "es", "Spanish"),
            (r"\b(switch|change|set)(?:\s+\w+){0,2}\s+(?:to\s+)?(?:french|français)\b|\bin french\b", "fr", "French"),
            (r"\b(switch|change|set)(?:\s+\w+){0,2}\s+(?:to\s+)?(?:hindi|हिन्दी)\b|\bin hindi\b", "hi", "Hindi"),
            (r"\b(switch|change|set)(?:\s+\w+){0,2}\s+(?:to\s+)?(?:arabic|العربية)\b|\bin arabic\b", "ar", "Arabic"),
            (r"\b(switch|change|set)(?:\s+\w+){0,2}\s+(?:to\s+)?english\b|\bin english\b", "en", "English"),
        ]
        for pattern, code, label in lang_map:
            if re.search(pattern, low):
                calls.append(VoiceToolCall(name="set_language", arguments={"language": code}))
                notes.append(f"Switched language to {label}.")
                break

        # Large text toggle
        if re.search(r"\b(turn\s+off|disable|smaller|normal|default)\s+(?:large|big|a\+)\s*text\b|\bnormal\s+text\s+size\b", low):
            calls.append(VoiceToolCall(name="set_large_text", arguments={"enabled": False}))
            notes.append("Turned off large text.")
        elif re.search(r"\b(turn\s+on|enable|bigger|larger|increase)\s+(?:the\s+)?(?:large|big|text|a\+|font)\b|\blarge\s+text\b|\ba\+\s*text\b", low):
            calls.append(VoiceToolCall(name="set_large_text", arguments={"enabled": True}))
            notes.append("Turned on large text.")

        # Navigation
        if re.search(r"\b(case\s*c|red[\s\-]?flag\s+(?:case|sample|dossier))\b", low):
            calls.append(VoiceToolCall(name="navigate_to", arguments={"target": "case_c"}))
            notes.append("Opening Case C.")
        elif re.search(r"\b(case\s*b|shoulder\s+case)\b", low):
            calls.append(VoiceToolCall(name="navigate_to", arguments={"target": "case_b"}))
            notes.append("Opening Case B.")
        elif re.search(r"\b(case\s*a|knee\s+case)\b", low):
            calls.append(VoiceToolCall(name="navigate_to", arguments={"target": "case_a"}))
            notes.append("Opening Case A.")
        elif re.search(r"\b(go\s+home|home\s+page|triage\s+board|back\s+to\s+board|return\s+home)\b", low):
            calls.append(VoiceToolCall(name="navigate_to", arguments={"target": "home"}))
            notes.append("Returning to triage board.")
        elif re.search(r"\b(go\s+to\s+intake|scroll\s+to\s+intake|jump\s+to\s+safety\s+check)\b", low):
            calls.append(VoiceToolCall(name="navigate_to", arguments={"target": "intake"}))
            notes.append("Jumping to safety check.")

        # Protocol selection
        if re.search(r"\b(shoulder(?:\s+abduction|\s+test|\s+screen|\s+protocol)?|overhead\s+shoulder)\b", low) and "case b" not in low:
            calls.append(VoiceToolCall(name="select_protocol", arguments={"protocol_id": "shoulder_abduction"}))
            notes.append("Selected shoulder abduction.")
        elif re.search(r"\b(sit[\s\-]+to[\s\-]+stand|chair\s+rise|5x\s+sit)\b", low):
            calls.append(VoiceToolCall(name="select_protocol", arguments={"protocol_id": "sit_to_stand_5x"}))
            notes.append("Selected 5x sit-to-stand.")
        elif re.search(r"\b(balance(?:\s+hold|\s+test|\s+screen)?|tandem|single[\s\-]+leg)\b", low):
            calls.append(VoiceToolCall(name="select_protocol", arguments={"protocol_id": "balance_hold"}))
            notes.append("Selected balance hold.")
        elif re.search(r"\b(mini[\s\-]+squat|knee\s+(?:test|screen|protocol|flexion))\b", low) and "case a" not in low:
            calls.append(VoiceToolCall(name="select_protocol", arguments={"protocol_id": "knee_mini_squat"}))
            notes.append("Selected knee mini-squat.")

        # Age band
        age_band = _parse_age_band(low)
        if age_band is not None:
            calls.append(VoiceToolCall(name="set_age_band", arguments={"age_band": age_band}))
            notes.append(f"Set age band to {age_band}.")

        # Pain score
        pain_match = re.search(r"\bpain(?:\s+level|\s+score|\s+is)?\s*(\d{1,2})\b", low)
        if pain_match:
            score = max(0, min(10, int(pain_match.group(1))))
            calls.append(VoiceToolCall(name="set_pain_score", arguments={"score": score}))
            notes.append(f"Set pain score to {score} out of 10.")
        elif re.search(r"\bno\s+pain\b", low):
            calls.append(VoiceToolCall(name="set_pain_score", arguments={"score": 0}))
            notes.append("Set pain score to 0 out of 10.")

        # Red flags (supporting negation)
        flag_patterns = [
            ("acute_trauma_or_pop", r"(?:acute\s+trauma|sudden\s+pop|\bpop\b|\bsnap\b|trauma)", "acute trauma/pop"),
            ("radiating_nerve_symptoms", r"(?:radiating\s+nerve|\bnerve\b|numbness|tingling|foot\s+drop)", "nerve symptoms"),
            ("calf_swelling_or_warmth", r"(?:calf\s+swelling|swollen\s+calf|calf\s+warmth|\bcalf\b)", "calf swelling"),
            ("unapproved_post_op", r"(?:post[\s\-]?op|recent\s+surgery|\bsurgery\b)", "unapproved post-op"),
            ("dizziness_or_chest_pain", r"(?:dizz(?:y|iness)|fainting|chest\s+pain|shortness\s+of\s+breath)", "dizziness or chest pain"),
        ]
        for flag_id, pat, label in flag_patterns:
            neg = re.search(rf"\b(?:no|not|without|uncheck|clear|remove)\s+(?:\w+\s+){{0,2}}{pat}", low)
            pos = re.search(pat, low)
            if neg:
                calls.append(VoiceToolCall(name="set_red_flag", arguments={"flag": flag_id, "value": False}))
                notes.append(f"Cleared {label} flag.")
            elif pos and not re.search(r"\bread\s+(?:red\s+flags|emergency)\b", low):
                calls.append(VoiceToolCall(name="set_red_flag", arguments={"flag": flag_id, "value": True}))
                notes.append(f"Flagged {label}.")

        # Consent checkbox (explicit affirmative statement only)
        if re.search(r"\b(revoke|remove|uncheck|decline|do\s+not|don't)\s+(?:my\s+)?consent\b", low):
            calls.append(VoiceToolCall(name="set_consent_24h", arguments={"accepted": False}))
            notes.append("Unchecked 24-hour consent.")
        elif re.search(r"\b(i\s+consent|accept\s+consent|agree\s+to\s+24[\s\-]*hour|i\s+agree(?:\s+to\s+delete)?|consent\s+to\s+24[\s\-]*hour)\b", low):
            calls.append(VoiceToolCall(name="set_consent_24h", arguments={"accepted": True}))
            notes.append("Accepted 24-hour auto-delete consent.")

        # Studio tabs
        if re.search(r"\b(evidence(?:\s+tab)?|citations(?:\s+tab)?|drills(?:\s+tab)?)\b", low) and "read" not in low:
            calls.append(VoiceToolCall(name="switch_tab", arguments={"tab": "evidence"}))
            notes.append("Opened Evidence tab.")
        elif re.search(r"\b(care\s+plan|care\s+tab|open\s+care|export\s+tab)\b", low):
            calls.append(VoiceToolCall(name="switch_tab", arguments={"tab": "care"}))
            notes.append("Opened Care Plan tab.")
        elif re.search(r"\b(summary\s+tab|open\s+summary|switch\s+to\s+summary)\b", low):
            calls.append(VoiceToolCall(name="switch_tab", arguments={"tab": "summary"}))
            notes.append("Opened Summary tab.")

        # Playback controls
        seek_match = re.search(r"\b(?:seek|jump|skip|go)\s+(?:to\s+)?(\d+(?:\.\d+)?)\s*(?:s|sec|seconds?)?\b", low)
        if seek_match:
            sec = float(seek_match.group(1))
            calls.append(VoiceToolCall(name="control_playback", arguments={"action": "seek", "time_sec": sec}))
            notes.append(f"Seeking to {sec:.1f} seconds.")
        elif re.search(r"\b(step\s+forward|forward\s+a\s+frame|next\s+frame)\b", low):
            calls.append(VoiceToolCall(name="control_playback", arguments={"action": "step_forward"}))
            notes.append("Stepped forward.")
        elif re.search(r"\b(step\s+back|rewind\s+a\s+frame|previous\s+frame|back\s+a\s+frame)\b", low):
            calls.append(VoiceToolCall(name="control_playback", arguments={"action": "step_back"}))
            notes.append("Stepped back.")
        elif re.search(r"\b(next\s+flag(?:ged)?(?:\s+moment)?)\b", low):
            calls.append(VoiceToolCall(name="control_playback", arguments={"action": "next_flag"}))
            notes.append("Jumped to next flagged moment.")
        elif re.search(r"\b(prev(?:ious)?\s+flag(?:ged)?(?:\s+moment)?)\b", low):
            calls.append(VoiceToolCall(name="control_playback", arguments={"action": "prev_flag"}))
            notes.append("Jumped to previous flagged moment.")
        elif re.search(r"\bpause(?:\s+video|\s+playback)?\b", low):
            calls.append(VoiceToolCall(name="control_playback", arguments={"action": "pause"}))
            notes.append("Paused playback.")
        elif re.search(r"\bplay(?:\s+video|\s+playback)?\b", low) and "display" not in low:
            calls.append(VoiceToolCall(name="control_playback", arguments={"action": "play"}))
            notes.append("Started playback.")

        # Overlay layers
        for layer, pat, label in (
            ("goniometer", r"goniometer", "goniometer"),
            ("landmarks", r"landmarks?", "landmarks"),
            ("ref_band", r"(?:ref(?:erence)?\s+band)", "reference band"),
        ):
            if re.search(rf"\b(hide|turn\s+off|disable)\s+(?:the\s+)?{pat}\b", low):
                calls.append(VoiceToolCall(name="toggle_overlay_layer", arguments={"layer": layer, "enabled": False}))
                notes.append(f"Hid {label}.")
            elif re.search(rf"\b(show|turn\s+on|enable)\s+(?:the\s+)?{pat}\b", low):
                calls.append(VoiceToolCall(name="toggle_overlay_layer", arguments={"layer": layer, "enabled": True}))
                notes.append(f"Showed {label}.")
            elif re.search(rf"\btoggle\s+(?:the\s+)?{pat}\b", low):
                calls.append(VoiceToolCall(name="toggle_overlay_layer", arguments={"layer": layer}))
                notes.append(f"Toggled {label}.")

        # Video view mode
        if re.search(r"\b(skeleton[\s\-]?only\s+(?:view|video|preview|mode)|show\s+skeleton(?:\s+video)?)\b", low):
            calls.append(VoiceToolCall(name="set_video_view", arguments={"mode": "skeleton"}))
            notes.append("Switched to skeleton-only preview.")
        elif re.search(r"\b(original\s+(?:clip|video|view)|show\s+original)\b", low):
            calls.append(VoiceToolCall(name="set_video_view", arguments={"mode": "original"}))
            notes.append("Switched to original clip.")

        # Pipeline Trace drawer
        if re.search(r"\b(close|hide)\s+(?:the\s+)?(?:pipeline\s+)?trace\b", low):
            calls.append(VoiceToolCall(name="toggle_pipeline_trace", arguments={"open": False}))
            notes.append("Closed Pipeline Trace.")
        elif re.search(r"\b(open|show)\s+(?:the\s+)?(?:pipeline\s+)?trace\b", low):
            calls.append(VoiceToolCall(name="toggle_pipeline_trace", arguments={"open": True}))
            notes.append("Opened Pipeline Trace.")

        # Upload & analysis controls
        if re.search(r"\b(choose\s+(?:a\s+)?clip|pick\s+(?:a\s+)?video|select\s+(?:a\s+)?file|open\s+file\s+picker)\b", low):
            calls.append(VoiceToolCall(name="upload_or_analyze", arguments={"action": "focus_file_picker"}))
            notes.append("Opened file picker.")
        elif re.search(r"\b(upload\s+(?:the\s+)?(?:clip|video|movement\s+clip))\b", low):
            calls.append(VoiceToolCall(name="upload_or_analyze", arguments={"action": "upload_clip"}))
            notes.append("Uploading movement clip.")
        elif re.search(r"\b(run\s+(?:3d\s+)?(?:pose\s+)?analysis|start\s+analysis|analyze\s+(?:clip|video|pose))\b", low):
            calls.append(VoiceToolCall(name="upload_or_analyze", arguments={"action": "run_analysis"}))
            notes.append("Starting 3D pose analysis.")
        elif re.search(r"\b(retake(?:\s+clip)?|upload\s+a\s+retake)\b", low):
            calls.append(VoiceToolCall(name="upload_or_analyze", arguments={"action": "start_retake"}))
            notes.append("Ready for a retake clip.")

        # Care & export actions
        email_match = re.search(r"([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})", text)
        if email_match:
            addr = email_match.group(1)
            calls.append(
                VoiceToolCall(name="care_and_export", arguments={"action": "set_email", "email": addr})
            )
            notes.append(f"Set clinician email to {addr}.")

        if re.search(r"\b(my\s+oauth|user\s+oauth)\b", low):
            calls.append(VoiceToolCall(name="care_and_export", arguments={"action": "set_mode", "mode": "user_oauth"}))
            notes.append("Switched care mode to My OAuth.")
        elif re.search(r"\bdemo\s+workspace\b", low):
            calls.append(VoiceToolCall(name="care_and_export", arguments={"action": "set_mode", "mode": "demo_workspace"}))
            notes.append("Switched care mode to Demo Workspace.")

        if re.search(r"\b(turn\s+off|disable|uncheck)\s+skeleton[\s\-]?only\b", low):
            calls.append(VoiceToolCall(name="care_and_export", arguments={"action": "set_skeleton_only", "skeleton_only": False}))
            notes.append("Turned off skeleton-only email privacy.")
        elif re.search(r"\b(turn\s+on|enable|check)\s+skeleton[\s\-]?only\b", low):
            calls.append(VoiceToolCall(name="care_and_export", arguments={"action": "set_skeleton_only", "skeleton_only": True}))
            notes.append("Enabled skeleton-only email privacy.")

        care_actions: list[str] = []
        if re.search(r"\b(run\s+all\s*(?:3|three)|all\s*(?:3|three)\s*care\s+actions)\b", low):
            care_actions.extend(["calendar_schedule", "notion_log", "gmail_report"])
        else:
            if re.search(r"\b(schedule\s+calendar|google\s+calendar|calendar\s+reminder)\b", low):
                care_actions.append("calendar_schedule")
            if re.search(r"\b(log\s+(?:to\s+)?notion|notion\s+tracker|save\s+to\s+notion)\b", low):
                care_actions.append("notion_log")
            if re.search(r"\b(send\s+gmail|email\s+report|gmail\s+report)\b", low):
                care_actions.append("gmail_report")
            if re.search(r"\b(book\s+(?:an?\s+)?evaluation|clinician\s+booking|book\s+clinician)\b", low):
                care_actions.append("clinician_booking")
            if re.search(r"\b(referral\s+email|email\s+referral)\b", low):
                care_actions.append("clinician_referral_email")
        if care_actions:
            calls.append(
                VoiceToolCall(
                    name="care_and_export",
                    arguments={"action": "run_actions", "actions": care_actions},
                )
            )
            notes.append("Running care actions.")

        if re.search(r"\bcopy\s+(?:the\s+|this\s+)?(?:session\s+)?link\b", low):
            calls.append(VoiceToolCall(name="care_and_export", arguments={"action": "copy_link"}))
            notes.append("Copied session link.")
        if re.search(r"\b(print(?:\s+page|\s+handout|\s+report|\s+pdf)?|save\s+pdf)\b", low):
            calls.append(VoiceToolCall(name="care_and_export", arguments={"action": "print_pdf"}))
            notes.append("Opening print/PDF handout.")

        # Read aloud scopes
        if re.search(r"\bread\s+(?:the\s+)?(?:protocol|guide|instructions?|how\s+to\s+film)\b", low):
            calls.append(VoiceToolCall(name="read_aloud", arguments={"scope": "protocol_guide"}))
            notes.append("Reading protocol guide aloud.")
        elif re.search(r"\bread\s+(?:the\s+)?(?:drills?|exercises?)\b", low):
            d_match = re.search(r"\b(?:drill|exercise)\s*(\d+)\b", low)
            args: dict[str, Any] = {"scope": "drills"}
            if d_match:
                args["drill_index"] = max(0, int(d_match.group(1)) - 1)
            calls.append(VoiceToolCall(name="read_aloud", arguments=args))
            notes.append("Reading exercises aloud.")
        elif re.search(r"\bread\s+(?:the\s+)?(?:red\s+flags?|emergency|warning)\b", low):
            calls.append(VoiceToolCall(name="read_aloud", arguments={"scope": "red_flags"}))
            notes.append("Reading safety guidance aloud.")
        elif re.search(r"\bread\s+(?:the\s+)?(?:metrics?|angles?|numbers?|measurements?)\b", low):
            calls.append(VoiceToolCall(name="read_aloud", arguments={"scope": "metrics"}))
            notes.append("Reading measurements aloud.")
        elif re.search(r"\bread\s+(?:the\s+)?(?:clinician\s+)?questions?\b", low):
            calls.append(VoiceToolCall(name="read_aloud", arguments={"scope": "clinician_questions"}))
            notes.append("Reading clinician questions aloud.")
        elif re.search(r"\b(read\s+aloud|read\s+(?:this\s+)?page|read\s+summary|speak\s+summary)\b", low):
            calls.append(VoiceToolCall(name="read_aloud", arguments={"scope": "page_summary"}))
            notes.append("Reading page summary aloud.")

        # Delete session data (two-step confirmation)
        if _explicit_delete_confirmed(low):
            calls.append(VoiceToolCall(name="delete_session_data", arguments={"confirmed": True}))
            notes.append("Confirmed permanent deletion.")
        elif re.search(r"\b(delete\s+(?:my\s+)?(?:video|data|session)|purge\s+session|remove\s+my\s+data)\b", low):
            calls.append(VoiceToolCall(name="delete_session_data", arguments={"confirmed": False}))

        # Submit safety check (emit last so all intake fields update first)
        if re.search(r"\b(begin\s+screening|start\s+screening|submit\s+(?:the\s+)?(?:safety\s+check|form|intake)|open\s+referral\s+dossier)\b", low):
            calls.append(VoiceToolCall(name="submit_safety_check", arguments={}))
            notes.append("Submitting safety check.")

        sanitized, requires_confirmation, safety_note = sanitize_voice_tool_calls(
            calls, req.context, text
        )
        if requires_confirmation:
            reply = "Say or type 'confirm delete' to permanently delete your video and session data."
        elif safety_note and not sanitized:
            reply = safety_note
        elif sanitized:
            reply = " ".join(notes) if notes else "Done."
            if safety_note:
                reply = f"{reply} {safety_note}"
        else:
            reply = (
                "I didn't match a command. Try saying 'pain 2, shoulder test', "
                "'open Evidence', 'read page', or 'open Pipeline Trace'."
            )

        return VoiceCommandResponse(
            spoken_reply=reply.strip(),
            tool_calls=sanitized,
            model="local_voice_fallback",
            used_fallback=True,
            requires_confirmation=requires_confirmation,
        )


class NebiusVoiceCommandAdapter:
    """Direct Nebius Token Factory tool-calling interpreter using Nemotron-3.5-Lightning."""

    def __init__(
        self,
        api_key: str | None = None,
        base_url: str = NEBIUS_TOKEN_FACTORY_BASE_URL,
        model: str | None = None,
        client: Any | None = None,
    ) -> None:
        self.base_url = validate_nebius_base_url(base_url)
        self.requested_model = model or os.environ.get("NEBIUS_LIGHTNING_MODEL", DEFAULT_LIGHTNING_MODEL)
        self._resolved_model: str | None = None
        if client is not None:
            self.client = client
        else:
            from openai import OpenAI

            self.client = OpenAI(
                base_url=self.base_url,
                api_key=api_key or os.environ["NEBIUS_API_KEY"],
            )

    def _active_model(self) -> str:
        if self._resolved_model is None:
            self._resolved_model = resolve_active_model_slug(
                self.client, self.requested_model, LIGHTNING_MODEL_CANDIDATES
            )
        return self._resolved_model

    def interpret_command(self, req: VoiceCommandRequest) -> VoiceCommandResponse:
        try:
            model = self._active_model()
            resp = self.client.chat.completions.create(
                model=model,
                messages=[
                    {"role": "system", "content": VOICE_SYSTEM_PROMPT},
                    {
                        "role": "user",
                        "content": json.dumps(
                            {
                                "transcript": req.transcript,
                                "language": req.language,
                                "context": req.context.model_dump(),
                            }
                        ),
                    },
                ],
                tools=VOICE_TOOLS,
                tool_choice="auto",
                temperature=0.1,
                max_tokens=450,
                extra_body=NO_THINK_EXTRA_BODY,
            )
            choices = getattr(resp, "choices", []) or []
            message = getattr(choices[0], "message", None) if choices else None
            raw_calls = getattr(message, "tool_calls", None) or []
            parsed_calls: list[VoiceToolCall] = []
            for tc in raw_calls:
                fn = getattr(tc, "function", None)
                if fn is None:
                    continue
                name = str(getattr(fn, "name", "") or "")
                raw_args = getattr(fn, "arguments", "{}") or "{}"
                args = json.loads(raw_args) if isinstance(raw_args, str) else dict(raw_args)
                if isinstance(args, dict):
                    parsed_calls.append(VoiceToolCall(name=name, arguments=args))

            sanitized, requires_confirmation, safety_note = sanitize_voice_tool_calls(
                parsed_calls, req.context, req.transcript
            )
            content = str(getattr(message, "content", "") or "").strip()
            if requires_confirmation:
                reply = "Say or type 'confirm delete' to permanently delete your video and session data."
            elif safety_note and not sanitized:
                reply = safety_note
            else:
                reply = content or (
                    f"Executed {len(sanitized)} action(s)."
                    if sanitized
                    else "Ready for your next command."
                )
                if safety_note:
                    reply = f"{reply} {safety_note}"

            return VoiceCommandResponse(
                spoken_reply=reply.strip(),
                tool_calls=sanitized,
                model=model,
                used_fallback=False,
                requires_confirmation=requires_confirmation,
            )
        except Exception:
            return LocalVoiceCommandAdapter().interpret_command(req)


def build_default_voice_agent() -> NebiusVoiceCommandAdapter | LocalVoiceCommandAdapter:
    offline = os.environ.get("REHABBRIDGE_OFFLINE_AI", "").strip().lower() == "true"
    api_key = os.environ.get("NEBIUS_API_KEY", "").strip()
    if not offline and api_key:
        return NebiusVoiceCommandAdapter(api_key=api_key)
    return LocalVoiceCommandAdapter()
