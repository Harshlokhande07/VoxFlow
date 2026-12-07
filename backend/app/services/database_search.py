from dataclasses import dataclass
from rapidfuzz import fuzz
from sqlalchemy.orm import Session

from app.config import settings
from app.models import KnowledgeEntry
from app.services.question_processor import extract_core_text, normalize_text


@dataclass(frozen=True)
class CachedEntry:
    id: int
    category_id: int
    question_raw: str
    question_norm: str
    question_core: str
    keywords_core: list[str]
    answer_en: str
    answer_hi: str


# In-memory cache of active knowledge entries for fast, zero-DB-query matching
_entries_cache: list[CachedEntry] = []

# Basic per-session follow-up memory: session_id -> last matched category_id
_session_last_category: dict[str, int] = {}


def refresh_cache(db: Session) -> int:
    """Load all active knowledge entries from the database into memory."""
    global _entries_cache
    rows = db.query(KnowledgeEntry).filter(KnowledgeEntry.status == "active").all()
    _entries_cache = [
        CachedEntry(
            id=row.id,
            category_id=row.category_id,
            question_raw=row.question,
            question_norm=normalize_text(row.question),
            question_core=extract_core_text(row.question),
            keywords_core=[
                extract_core_text(kw)
                for kw in row.keywords.split(",")
                if extract_core_text(kw)
            ],
            answer_en=row.answer_en.strip(),
            answer_hi=row.answer_hi.strip(),
        )
        for row in rows
    ]
    return len(_entries_cache)


def _score_entry(query_norm: str, query_core: str, entry: CachedEntry) -> float:
    """Compute the best fuzzy/keyword match score (0-100) for one entry."""
    if not query_norm:
        return 0.0

    # 1. Compare against stored question (full normalized + core tokens)
    q_full_score = fuzz.token_sort_ratio(query_norm, entry.question_norm)
    q_core_score = fuzz.token_sort_ratio(query_core, entry.question_core) if query_core else 0.0

    # 2. Compare against each keyword phrase (using core tokens so filler words don't block matches)
    best_kw_score = 0.0
    query_tokens = set(query_core.split())
    for kw in entry.keywords_core:
        kw_tokens = set(kw.split())
        if not kw_tokens:
            continue

        # Multi-word keyword phrase contained in query -> strong match
        if len(kw_tokens) >= 2 and kw_tokens.issubset(query_tokens):
            best_kw_score = max(best_kw_score, 96.0)
            continue

        # Single-word keyword contained in query -> strong if short query, solid if longer
        if len(kw_tokens) == 1 and kw_tokens.issubset(query_tokens):
            single_score = 92.0 if len(query_tokens) <= 2 else 82.0
            best_kw_score = max(best_kw_score, single_score)
            continue

        # Partial token overlap boost + rapidfuzz token_set / partial_ratio
        overlap_ratio = len(kw_tokens & query_tokens) / len(kw_tokens)
        kw_score = fuzz.token_sort_ratio(query_core, kw)
        if overlap_ratio >= 0.5:
            kw_score = max(kw_score, fuzz.token_set_ratio(query_core, kw) * 0.9 + overlap_ratio * 10)
        if len(query_core) >= len(kw) and len(kw) >= 5:
            kw_score = max(kw_score, fuzz.partial_ratio(query_core, kw) * 0.85)

        best_kw_score = max(best_kw_score, kw_score)

    return max(q_full_score, q_core_score, best_kw_score)


def search_knowledge(
    user_text: str, language: str, session_id: str = "default"
) -> tuple[str | None, float, str | None]:
    """
    Find the best matching active entry above the configured threshold.
    Returns (answer_text, best_score, matched_question).
    Returns (None, best_score, None) if not found.
    """
    if not _entries_cache:
        return None, 0.0, None

    query_norm = normalize_text(user_text)
    query_core = extract_core_text(user_text)
    last_cat_id = _session_last_category.get(session_id)

    best_entry: CachedEntry | None = None
    best_score = 0.0

    for entry in _entries_cache:
        score = _score_entry(query_norm, query_core, entry)
        # Small follow-up boost for the previous topic if there is already a decent match
        if last_cat_id is not None and entry.category_id == last_cat_id and score >= 55.0:
            score = min(100.0, score + 5.0)

        if score > best_score:
            best_score = score
            best_entry = entry

    if best_entry is None or best_score < settings.match_threshold:
        return None, round(best_score, 2), None

    answer = best_entry.answer_hi if language == "hi" else best_entry.answer_en
    if not answer:
        return None, round(best_score, 2), None

    _session_last_category[session_id] = best_entry.category_id
    return answer, round(best_score, 2), best_entry.question_raw
