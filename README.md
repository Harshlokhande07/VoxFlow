# Voice Chatbot

A **voice-only AI assistant** featuring a 3D holographic orb interface. Built to answer questions **strictly from your own database** in **English** and **Hindi** (with Hinglish keyword support) — without using any LLM or external AI APIs.

If an answer is not present in the database, it always responds with a fixed fallback message:
- **English:** `"Sorry, I don't have this information in my database."`
- **Hindi:** `"माफ़ कीजिए, यह जानकारी मेरे डेटाबेस में उपलब्ध नहीं है।"`

---

## Key Features

- **Orb-Only Interface**: Full-screen 3D glowing orb on a dark background with a subtle status indicator — no chat bubbles, text boxes, or menus.
- **Event-Driven 3D States**:
  - `IDLE`: Slow breathing glow.
  - `LISTENING`: Real-time reaction to microphone volume via Web Audio API (`AnalyserNode`).
  - `PROCESSING`: Rotating energy rings while waiting for the backend response.
  - `SPEAKING`: Word-boundary pulse driven by `speechSynthesis` `onstart` and `onboundary` events.
- **Strict Database-Only Answers**: Enforced in backend code using `rapidfuzz` fuzzy matching and keyword overlap — never hallucinates or uses general knowledge.
- **Bilingual Voice Support**: Works in English (`en-IN`) and Hindi (`hi-IN`), with hands-free voice commands to switch languages.
- **Continuous Conversation & Barge-In**: Automatically resumes listening after each answer; speaking over the bot immediately cancels `speechSynthesis` and listens to the new question.
- **Fast In-Memory Matching**: Active knowledge entries are preloaded into memory at startup for sub-millisecond matching while logging all conversations to the database.

---

## Conversation & System Flowchart

```mermaid
flowchart TD
    A["App Opens (Tap Anywhere to Start)"] --> B["Request Mic Permission & Unlock TTS"]
    B --> C["Orb State: IDLE"]
    C --> D["User Speaks (Web Speech API + AnalyserNode)"]
    D --> E["Orb State: LISTENING (Reacts to Mic Volume)"]
    E --> F{"Speech Finalized?"}
    F -- "No" --> E
    F -- "Yes" --> G["Pause Recognition & Send POST /ask"]
    G --> H["Orb State: PROCESSING (Rotating Rings)"]
    H --> I["Backend: Normalize Text & Detect Language"]
    I --> J["Fuzzy Match Active DB Entries (rapidfuzz)"]
    J --> K{"Score >= Threshold (70)?"}
    K -- "Yes" --> L["Return Stored DB Answer (EN / HI)"]
    K -- "No" --> M["Return Fixed Fallback Line"]
    L --> N["Orb State: SPEAKING (speechSynthesis)"]
    M --> N
    N --> O{"User Barges In (micVolume > 0.45)?"}
    O -- "Yes" --> P["Cancel Speech Immediately"]
    P --> D
    O -- "No (Speech Ends)" --> Q["Auto-Resume Listening"]
    Q --> C
```

---

## Tech Stack

### Frontend
| Technology | Purpose |
|---|---|
| **React + TypeScript (Vite)** | Component UI and fast development/production bundling |
| **Three.js + React Three Fiber** | 3D holographic orb, custom GLSL glow shader, and rotating energy rings |
| **Web Audio API (`AnalyserNode`)** | Real-time microphone volume measurement for `LISTENING` and barge-in |
| **Web Speech API (`SpeechRecognition`)** | Continuous browser speech-to-text (`en-IN` and `hi-IN`) |
| **Web Speech API (`speechSynthesis`)** | Browser text-to-speech in English and Hindi |

### Backend
| Technology | Purpose |
|---|---|
| **Python + FastAPI** | Lightweight HTTP API (`POST /ask`, `GET /health`) |
| **SQLAlchemy** | ORM and parameterized queries (SQLite by default, PostgreSQL-ready) |
| **SQLite** | Zero-setup local relational database for knowledge entries & logs |
| **RapidFuzz** | Fast fuzzy string matching (`token_sort_ratio`, `token_set_ratio`, `partial_ratio`) |
| **Pydantic Settings** | Environment variable configuration via `.env` |

---

## Project Structure

```text
.
├── backend/
│   ├── app/
│   │   ├── routes/
│   │   │   └── ask.py                 # POST /ask endpoint & latency logging
│   │   ├── services/
│   │   │   ├── database_search.py     # In-memory cache, fuzzy matching & session context
│   │   │   ├── language.py            # Devanagari/English detection & fixed fallbacks
│   │   │   └── question_processor.py  # Text normalization & filler-word removal
│   │   ├── config.py                  # Settings loaded from .env
│   │   ├── database.py                # SQLAlchemy engine & session setup
│   │   ├── main.py                    # FastAPI app, CORS & startup cache load
│   │   └── models.py                  # Categories, KnowledgeEntries & ConversationLogs
│   ├── requirements.txt
│   └── seed.py                        # Sample college FAQ seed script (19 entries)
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── AIOrb.tsx              # 3D Three.js orb & custom shader
│   │   │   └── VoiceStatus.tsx        # Subtle status dot and label
│   │   ├── hooks/
│   │   │   ├── useMicVolume.ts        # Web Audio API mic volume & permission
│   │   │   ├── useSpeechRecognition.ts# Continuous STT wrapper
│   │   │   ├── useSpeechSynthesis.ts  # TTS wrapper with word-boundary events
│   │   │   └── useVoiceAssistant.ts   # End-to-end conversation & barge-in logic
│   │   ├── services/
│   │   │   └── api.ts                 # HTTP client for POST /ask
│   │   ├── types/
│   │   │   └── assistant.ts           # OrbState types
│   │   ├── App.tsx
│   │   └── index.css
│   └── package.json
├── .env.example
├── .gitignore
└── README.md
```

---

## Getting Started

> **Browser Requirement:** Web Speech API (`SpeechRecognition` and `speechSynthesis`) works best in **Google Chrome** or **Microsoft Edge**.

### 1. Environment Configuration
Create `backend/.env` and `frontend/.env` based on [`.env.example`](.env.example):

**`backend/.env`**
```env
DATABASE_URL=sqlite:///./voice_chatbot.db
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
MATCH_THRESHOLD=70
```

**`frontend/.env`**
```env
VITE_API_BASE_URL=http://127.0.0.1:8000
```

### 2. Backend Setup & Run
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe seed.py
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```
- API runs at `http://127.0.0.1:8000`
- Interactive Swagger docs: `http://127.0.0.1:8000/docs`

### 3. Frontend Setup & Run
```powershell
cd frontend
npm install
npm run dev
```
- Open `http://localhost:5173` in **Chrome** or **Edge**.
- Click/tap anywhere once on the screen and **Allow** microphone access.

---

## Voice Commands

- **Switch to Hindi (`hi-IN`)**: Say *"Switch to Hindi"* or *"Hindi mein baat karo"*.
- **Switch back to English (`en-IN`)**: Say *"Switch to English"*, *"Speak in English"*, *"स्विच टू इंग्लिश"*, or *"इंग्लिश में बात करो"*.

---

## Customization

### Adding New Knowledge Entries
1. Add a new entry in `backend/seed.py` with `category`, `question`, `answer_en`, `answer_hi`, and comma-separated `keywords` (English, Hinglish, and Hindi).
2. Run `.\.venv\Scripts\python.exe seed.py` inside `backend/`.
3. Restart the FastAPI server so the in-memory cache loads the new entries.

### Switching from SQLite to PostgreSQL
Update `DATABASE_URL` in `backend/.env` (e.g., `postgresql://user:password@localhost:5432/voice_chatbot`) and install `psycopg2-binary` — no application code changes are required.

---

## Implementation Notes

- **Speaking Animation**: Browser `speechSynthesis` does not expose real-time audio volume levels, so the `SPEAKING` orb pulse is driven by real `onstart` and `onboundary` speech events rather than fake random numbers.
- **Echo Avoidance**: `SpeechRecognition` is paused while the bot is speaking so it does not transcribe its own voice, while `echoCancellation: true` and a `micVolume > 0.45` threshold (after a 500 ms grace period) enable barge-in interruption.
