from dataclasses import dataclass
from typing import Dict
import re


@dataclass(frozen=True)
class VoiceLanguageSpec:
    locale: str
    short_code: str
    label: str
    native_label: str
    model_id: str


LANGUAGE_REGISTRY: Dict[str, VoiceLanguageSpec] = {
    "en": VoiceLanguageSpec(
        locale="en-IN",
        short_code="en",
        label="English (India)",
        native_label="English",
        model_id="facebook/mms-tts-eng",
    ),
    "ta": VoiceLanguageSpec(
        locale="ta-IN",
        short_code="ta",
        label="Tamil (India)",
        native_label="தமிழ்",
        model_id="facebook/mms-tts-tam",
    ),
    "hi": VoiceLanguageSpec(
        locale="hi-IN",
        short_code="hi",
        label="Hindi (India)",
        native_label="हिन्दी",
        model_id="facebook/mms-tts-hin",
    ),
    "te": VoiceLanguageSpec(
        locale="te-IN",
        short_code="te",
        label="Telugu (India)",
        native_label="తెలుగు",
        model_id="facebook/mms-tts-tel",
    ),
    "ml": VoiceLanguageSpec(
        locale="ml-IN",
        short_code="ml",
        label="Malayalam (India)",
        native_label="മലയാളം",
        model_id="facebook/mms-tts-mal",
    ),
}


def resolve_language(code: str) -> VoiceLanguageSpec | None:
    if not code:
        return None
    normalized = code.strip().lower().split("-")[0]
    return LANGUAGE_REGISTRY.get(normalized)


def normalize_text_for_mms(text: str, lang_code: str) -> str:
    cleaned = re.sub(r"\s+", " ", text).strip()
    # Expand common medical abbreviations & units cleanly for natural pronunciation
    replacements = [
        (r"\bHbA1c\b", "H b A 1 c"),
        (r"\beGFR\b", "e G F R"),
        (r"\bALT\b", "A L T"),
        (r"\bAST\b", "A S T"),
        (r"\bLDL\b", "L D L"),
        (r"\bHDL\b", "H D L"),
        (r"\bTSH\b", "T S H"),
        (r"\bWBC\b", "W B C"),
        (r"\bRBC\b", "R B C"),
    ]
    if lang_code == "en":
        replacements.extend([
            (r"\bmg/dL\b", "milligrams per decilitre"),
            (r"\bg/dL\b", "grams per decilitre"),
            (r"\bmmol/L\b", "millimoles per litre"),
            (r"\bmIU/L\b", "milli international units per litre"),
            (r"\buIU/mL\b", "micro international units per millilitre"),
            (r"\bU/L\b", "units per litre"),
        ])
    else:
        cleaned = cleaned.replace("mg/dL", "m g per d L").replace("g/dL", "g per d L")
        cleaned = cleaned.replace("mIU/L", "m I U per L").replace("mmol/L", "m mol per L")

    for pattern, repl in replacements:
        cleaned = re.sub(pattern, repl, cleaned, flags=re.IGNORECASE if "/" in pattern else 0)

    # Remove characters that MMS tokenizers drop awkwardly while keeping Unicode scripts & punctuation
    cleaned = re.sub(r"[•·–—*()\[\]{}<>\"'~`]", " ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


def split_sentences(text: str) -> list[str]:
    parts = [p.strip() for p in re.split(r"(?<=[.!?।])\s+", text) if p.strip()]
    return parts if parts else ([text.strip()] if text.strip() else [])
