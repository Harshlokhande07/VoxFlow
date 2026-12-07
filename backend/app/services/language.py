import re
from typing import Literal

LanguageCode = Literal["en", "hi"]

_DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")

FALLBACK_ANSWERS: dict[LanguageCode, str] = {
    "en": "Sorry, I don't have this information in my database.",
    "hi": "माफ़ कीजिए, यह जानकारी मेरे डेटाबेस में उपलब्ध नहीं है।",
}


def detect_language(text: str, requested_language: str | None = None) -> LanguageCode:
    """Detect Hindi if Devanagari script is present; otherwise honor requested language."""
    if _DEVANAGARI_RE.search(text):
        return "hi"
    if requested_language == "hi":
        return "hi"
    return "en"
