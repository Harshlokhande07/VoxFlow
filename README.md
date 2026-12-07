# Voice Chatbot

A voice-only AI assistant with a 3D holographic orb interface. It answers **strictly** from your database (English and Hindi) and never uses general knowledge or an LLM.

If an answer is not in the database, it always responds with:
- **English:** `"Sorry, I don't have this information in my database."`
- **Hindi:** `"माफ़ कीजिए, यह जानकारी मेरे डेटाबेस में उपलब्ध नहीं है।"`

---

## Browser Compatibility
- **Web Speech API (`SpeechRecognition` and `speechSynthesis`) works best in Google Chrome or Microsoft Edge.**
- Allow microphone permission when prompted on page load.

---

## How It Works (Architecture & Honest Notes)
- **Orb-Only UI**: Only the 3D orb and a subtle status indicator (`Ready`, `Listening`, `Thinking`, `Speaking`) are shown—no chat bubbles, text boxes, or menus.
- **Real Event-Driven States**:
  - `IDLE`: Slow breathing glow.
  - `LISTENING`: Reacts in real time to microphone volume via Web Audio API `AnalyserNode`.
  - `PROCESSING`: Rotating energy rings while waiting for `POST /ask`.
  - `SPEAKING`: Browser `speechSynthesis` does **not** expose real audio volume levels, so the `SPEAKING` pulse is driven by real `onstart` and `onboundary` (word boundary) speech events—never fake random numbers.
- **Echo Avoidance & Barge-In**:
  - `SpeechRecognition` is paused while the bot is speaking so the bot does not hear and transcribe its own voice.
  - Microphone `echoCancellation` is enabled, and if you speak loudly (`micVolume > 0.35`) while the bot is talking, it immediately calls `speechSynthesis.cancel()` and resumes listening.
- **Language Switching by Voice**:
  - Starts in `en-IN` (handles English and Hinglish).
  - Say *"switch to Hindi"* or *"Hindi mein baat karo"* to switch speech recognition to `hi-IN`, and *"switch to English"* to switch back.
- **Fast In-Memory Matching**:
  - Active `knowledge_entries` are loaded into memory at backend startup so `rapidfuzz` + keyword matching runs in under 1 ms without querying the database on every request.

---

## Setup & Running

### 1. Environment Files
Copy `.env.example` values if you haven't already:
- `backend/.env` (already created for local SQLite):
  ```env
  DATABASE_URL=sqlite:///./voice_chatbot.db
  CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
  MATCH_THRESHOLD=70
  ```
- `frontend/.env`:
  ```env
  VITE_API_BASE_URL=http://localhost:8000
  ```
*(To switch from SQLite to PostgreSQL later, update `DATABASE_URL` in `backend/.env` and install `psycopg2-binary`—no code changes needed.)*

### 2. Backend (FastAPI + SQLite)
```powershell
cd backend
.\.venv\Scripts\python.exe seed.py
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```
- API runs at `http://127.0.0.1:8000`
- Interactive docs: `http://127.0.0.1:8000/docs`

### 3. Frontend (React + Three.js)
```powershell
cd frontend
npm install
npm run dev
```
- Open `http://localhost:5173` in **Chrome** or **Edge**.

---

## Adding New Knowledge Entries
1. Open `backend/seed.py` and add a new dictionary to `ENTRIES` with `category`, `question`, `answer_en`, `answer_hi`, and comma-separated `keywords` (include English, Hinglish, and Hindi keywords).
2. Run:
   ```powershell
   cd backend
   .\.venv\Scripts\python.exe seed.py
   ```
3. Restart the backend (`uvicorn`) so it reloads the updated active entries into memory.

*(Only entries with `status = 'active'` are used by the bot.)*

---

## Tested vs. Untested
- **Tested**:
  - Frontend TypeScript check & production build (`tsc -b && vite build`) passed with 0 errors after final edits.
  - Backend database seeding (`seed.py`) added 12 active entries cleanly.
  - `POST /ask` route handler (`ask_question`) tested directly in Python against SQLite for English, rephrased English, Hinglish, Hindi (Devanagari), prompt-injection, and out-of-scope questions.
- **Untested in this environment**:
  - Live browser microphone (`getUserMedia` / `AnalyserNode`), `SpeechRecognition` (`en-IN` / `hi-IN`), `speechSynthesis` audio playback, barge-in, and live HTTP calls from browser to `uvicorn` (requires live browser + audio hardware).
