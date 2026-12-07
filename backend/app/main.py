from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import Base, SessionLocal, engine
from app.routes.ask import router as ask_router
from app.services.database_search import refresh_cache


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Ensure tables exist and preload active knowledge entries into memory
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        count = refresh_cache(db)
        print(f"[Startup] Loaded {count} active knowledge entries into memory.")
    finally:
        db.close()
    yield


app = FastAPI(title="Voice Chatbot API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

app.include_router(ask_router)


@app.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}
