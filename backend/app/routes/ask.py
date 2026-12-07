import time
from typing import Literal
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import ConversationLog
from app.services.database_search import search_knowledge
from app.services.language import FALLBACK_ANSWERS, LanguageCode, detect_language

router = APIRouter()


class AskRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=1000)
    language: Literal["en", "hi"] = "en"
    session_id: str = Field(default="default", min_length=1, max_length=100)


class AskResponse(BaseModel):
    answer: str
    language: LanguageCode
    found: bool


@router.post("/ask", response_model=AskResponse)
def ask_question(payload: AskRequest, db: Session = Depends(get_db)) -> AskResponse:
    t_start = time.perf_counter()

    # 1. Detect output language (Devanagari script -> Hindi, otherwise requested language)
    lang = detect_language(payload.text, payload.language)

    # 2. Search active database entries (strictly DB-only, no LLM)
    t_match_start = time.perf_counter()
    matched_answer, score, matched_question = search_knowledge(
        user_text=payload.text,
        language=lang,
        session_id=payload.session_id,
    )
    matching_ms = (time.perf_counter() - t_match_start) * 1000

    found = matched_answer is not None
    final_answer = matched_answer if matched_answer is not None else FALLBACK_ANSWERS[lang]

    # 3. Log conversation safely via SQLAlchemy ORM
    log_row = ConversationLog(
        session_id=payload.session_id,
        question=payload.text,
        answer=final_answer,
        found=found,
    )
    db.add(log_row)
    db.commit()

    total_ms = (time.perf_counter() - t_start) * 1000
    print(
        f"[POST /ask] lang={lang} found={found} score={score} "
        f"matched={matched_question!r} match={matching_ms:.2f}ms total={total_ms:.2f}ms"
    )

    return AskResponse(answer=final_answer, language=lang, found=found)
