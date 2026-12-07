# VoxFlow

A **voice-only AI assistant** with a 3D holographic orb interface. Answers questions **strictly from your database** in **English** and **Hindi** (with Hinglish support) — no LLM, no hallucinations.

---

## Flowchart

```mermaid
flowchart TD
    A["Tap Screen to Start"] --> B["Mic Permission + IDLE Orb"]
    B --> C["User Speaks (Web Speech API)"]
    C --> D["LISTENING (Reacts to Mic Volume)"]
    D --> E["POST /ask (PROCESSING)"]
    E --> F{"Match Score >= 70?"}
    F -- "Yes" --> G["DB Answer (EN / HI)"]
    F -- "No" --> H["Fixed Fallback Message"]
    G --> I["SPEAKING (speechSynthesis)"]
    H --> I
    I --> J{"User Interrupts?"}
    J -- "Yes" --> K["Cancel Speech & Listen"]
    J -- "No" --> B
```

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React, TypeScript, Vite, Three.js, React Three Fiber, Web Audio API, Web Speech API |
| **Backend** | Python, FastAPI, SQLAlchemy, SQLite, RapidFuzz, Pydantic Settings |

---

## Setup & Run

> **Note:** Works best in **Google Chrome** or **Microsoft Edge**.

### 1. Environment Files
Create `backend/.env` and `frontend/.env` (see [`.env.example`](.env.example)):

```env
# backend/.env
DATABASE_URL=sqlite:///./voice_chatbot.db
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
MATCH_THRESHOLD=70
```

```env
# frontend/.env
VITE_API_BASE_URL=http://127.0.0.1:8000
```

### 2. Backend
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe seed.py
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

### 3. Frontend
```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in Chrome/Edge, tap anywhere once, and allow mic access.

---

## Voice Commands

- **Switch to Hindi:** *"Switch to Hindi"* or *"Hindi mein baat karo"*
- **Switch to English:** *"Switch to English"*, *"Speak in English"*, *"स्विच टू इंग्लिश"*, or *"इंग्लिश में बात करो"*

---

## Adding Questions & Answers

Add entries in `backend/seed.py`, run `.\.venv\Scripts\python.exe seed.py`, and restart the backend server.
