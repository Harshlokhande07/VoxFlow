import re

# Keep ASCII letters/digits, whitespace, and Devanagari characters (\u0900-\u097F)
_PUNCTUATION_RE = re.compile(r"[^\w\s\u0900-\u097F]", re.UNICODE)
_MULTISPACE_RE = re.compile(r"\s+")

_FILLER_WORDS = {
    "a", "an", "the", "is", "are", "was", "were", "am", "be",
    "what", "which", "who", "where", "when", "why", "how",
    "tell", "me", "about", "please", "kindly", "can", "you", "could",
    "do", "does", "did", "i", "want", "to", "know", "of", "in", "for", "on", "at",
    "kya", "hai", "hain", "ka", "ki", "ke", "ko", "se", "me", "mein",
    "batao", "bataye", "bataiye", "kripya", "kaise", "kitna", "kitni", "kitne",
    "क्या", "है", "हैं", "का", "की", "के", "को", "से", "में", "बताओ", "बताइए", "कृपया",
}


def normalize_text(text: str) -> str:
    """Lowercase, strip punctuation, and collapse extra whitespace."""
    cleaned = _PUNCTUATION_RE.sub(" ", text.lower().strip())
    return _MULTISPACE_RE.sub(" ", cleaned).strip()


def extract_core_text(text: str) -> str:
    """Remove common filler/question words so matching focuses on the topic."""
    normalized = normalize_text(text)
    tokens = [tok for tok in normalized.split() if tok not in _FILLER_WORDS]
    return " ".join(tokens) if tokens else normalized
