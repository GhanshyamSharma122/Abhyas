# Abhyas (अभ्यास) — explain any topic in your own words and see what you missed

**Abhyas** is a multilingual study app for Indian learners. It grades **typed, spoken, and handwritten answers** against the key points a good answer needs, then shows exactly what you covered, what you missed, and what to review next.

Built for the **Sarvam Year-End Hackathon** with **six real Sarvam AI products**.

- **Live demo:** https://abhyas-ftm7.onrender.com/
- **Demo video:** [`demo/abhyas-demo.mp4`](demo/abhyas-demo.mp4)
- **90-second demo script:** [`demo/DEMO_SCRIPT.md`](demo/DEMO_SCRIPT.md)
- **Repository:** https://github.com/GhanshyamSharma122/Abhyas

> The deployed site runs the real Sarvam AI pipeline. `SARVAM_API_KEY` is a Render secret (`sync: false` in `render.yaml`) and is never committed. Local Docker starts in **mock mode** by default from `.env.example`.

---

## The problem

Most study apps test recognition: pick A, B, C, or D. Exams and classrooms ask students to **write an answer in their own words**, often in a mix of Hindi and English, or by speaking and handwriting. Students who can recognise a topic still lose marks because they cannot recall the key points, structure an answer, or notice what they left out. Getting useful feedback on a written answer usually means waiting for a teacher.

### Who has this problem

- **Government exam aspirants** in India writing descriptive answers in English, Hindi, or a mix.
- **College and school students** revising from notes and PDFs who need to check their own understanding.
- **First-generation and regional-language learners** who think in one language, write in another, and learn better by speaking or photographing a handwritten page.

## What is different

- **Open-ended answers, not just MCQs.** Write, speak, or photograph your answer; Abhyas grades what you actually said against weighted key points.
- **Sarvam Prism, not an invented LLM score.** Each key point is graded with a calibrated probability and a contradiction check, then converted by transparent server-side thresholds.
- **Designed for Indian study habits.** Code-mixed voice answers (`saaras:v4`), handwritten notebook photos (Document AI), 11 verified read-aloud voices (Bulbul), and inline translation (Sarvam Translate).
- **A study loop, not a one-off quiz.** Learn Anything builds a 5–7 step path with lessons and "Explain it back"; missed points become spaced-review items in **Today's 5 minutes**; Viva asks a focused follow-up on the highest-weight missed point.

---

## Screenshots

All screenshots were captured on the live site with real Sarvam providers on 27 December 2026.

<p align="center">
  <img src="docs/screenshots/02-home-390.png" width="260" alt="Home first screen with one-sentence promise and primary explain-back action" />
  <img src="docs/screenshots/05-hindi-listening-390.png" width="260" alt="Hindi question while Sarvam is listening to a spoken answer" />
  <img src="docs/screenshots/04-graded-english-390.png" width="260" alt="Graded English answer showing score, covered points and missed points" />
</p>

<p align="center">
  <img src="docs/screenshots/07-learn-path-390.png" width="260" alt="Generated 6-step learning path in Hindi" />
  <img src="docs/screenshots/09-translate-390.png" width="260" alt="Lesson translated to English with Sarvam Translate" />
  <img src="docs/screenshots/10-explain-back-graded-390.png" width="260" alt="Explain-it-back step graded by Sarvam Prism with covered and missed points" />
</p>

<p align="center">
  <img src="docs/screenshots/01-login-390.png" width="260" alt="Login screen with one-sentence product description" />
  <img src="docs/screenshots/06-hindi-graded-390.png" width="260" alt="Hindi answer graded by Sarvam Prism with missed points" />
  <img src="docs/screenshots/11-home-desktop-1280.png" width="600" alt="Home screen on desktop" />
</p>

---

## Sarvam AI products used (6 products)

Every AI capability goes through a dedicated provider module in `server/src/providers/`, with retries, timeouts, usage logging, safe errors, and a deterministic mock provider for tests and offline demos.

| # | Sarvam Product | Model / Endpoint | Where it is used in Abhyas | Provider code |
|---|---|---|---|---|
| 1 | **Sarvam Chat LLM** | `sarvam-105b` · `POST /v2/chat/completions` | Quizzes, Q&A sets, 5–7 step learning paths, short lessons, key points, feedback, and viva follow-up questions | [`server/src/providers/llm/sarvam.js`](server/src/providers/llm/sarvam.js) |
| 2 | **Sarvam Prism** | `sarvam-prism` · `POST /v2/systemone` (`type: "noul"`) | Grades open-ended answers, "Explain it back", and viva follow-ups against weighted key points, with contradiction detection | [`server/src/providers/decision/prism.js`](server/src/providers/decision/prism.js) |
| 3 | **Saaras (STT)** | `saaras:v4` · `speechToText.transcribe` (`mode: 'codemix'`) | Turns spoken answers, including mixed-language speech, into editable text | [`server/src/providers/stt/sarvam.js`](server/src/providers/stt/sarvam.js) |
| 4 | **Document AI (OCR)** | `docAi.parse` → `getStatus` → `getResults` (`md` output) | Reads handwritten answer photos (`content_type: 'handwritten'`) and scanned PDFs (`content_type: 'printed'`) in a background job | [`server/src/providers/ocr/sarvam.js`](server/src/providers/ocr/sarvam.js) |
| 5 | **Bulbul (TTS)** | `bulbul:v4-flash` · `textToSpeech.convert` (`wav`) | Reads questions, lessons, listen-and-tap prompts, and feedback aloud; cached on disk by SHA-256 | [`server/src/providers/tts/sarvam.js`](server/src/providers/tts/sarvam.js) |
| 6 | **Sarvam Translate** | `sarvam-translate:v1` · `text.translate` (`mode: 'formal'`) | Powers inline **"Read in another language"** on lessons and grading feedback | [`server/src/providers/translate/sarvam.js`](server/src/providers/translate/sarvam.js) |

### Implementation notes

- **Chat LLM:** `sarvam-105b` reasoning tokens count toward `max_tokens`. The provider requests at least `4096` tokens, retries once at `8192` if output is cut off with `finish_reason: "length"`, and strips stray `<ANSWER>...</ANSWER>` wrappers from plain-text feedback. Interactive requests allow up to 45 seconds because live step generation can take ~19 seconds.
- **Prism:** One structured `noul` question per weighted key point plus a contradiction check. Server-side math converts probabilities with **Lenient** (`0.50 / 0.20`), **Balanced** (`0.70 / 0.30`), or **Strict** (`0.85 / 0.50`) thresholds, applies a `-2` contradiction penalty above `0.70`, and clamps the result to `0–10`.
- **Saaras STT:** Browser audio is recorded in 25-second segments, resampled to 16 kHz mono 16-bit PCM WAV, and uploaded sequentially in `codemix` mode. Failed segments stay queued for retry.
- **Document AI:** Photos are cropped in the browser, converted to JPEG, validated by magic bytes, and processed in a separate OCR worker loop so long quiz generation never blocks a photo answer. Temp files are deleted after processing. PDFs extract text locally first and fall back to OCR for scanned PDFs up to 10 pages.
- **Bulbul TTS:** Dedicated `bulbul:v4-flash` voices are mapped per language and cached under `data/tts/<sha256>.wav`. Unsupported languages hide the **Listen** button.
- **Sarvam Translate:** Formal-mode translation up to 2,000 characters per call. Same-language requests skip the API; translated output gets its own **Listen** button when Bulbul supports that language.

---

## Tested languages (only what was verified)

The UI offers English and 22 Indian languages. **Only English and Hindi have been tested from start to finish.** For other languages, only the provider checks listed below have been run.

### End-to-end live browser checks

| Language | What was tested on the live site |
|---|---|
| **English (`en-IN`)** | Register, primary explain-back action, sample Q&A, photo answer OCR, typed answer grading with covered/missed points and feedback, TTS read-aloud, learning-path creation, step open, explain-back grading, translation to Hindi |
| **Hindi (`hi-IN`)** | Sample Q&A in Hindi, spoken answer via microphone, handwritten-style Hindi photo OCR, Prism grading and feedback, learning-path creation, lesson step, explain-back grading, translation to English |

### Provider-level checks

| Sarvam product | Languages verified | Notes |
|---|---|---|
| **Sarvam Chat LLM** (`sarvam-105b`) | English, Hindi | Q&A generation, path creation, step lesson, explain-back feedback, full Socratic tutor sessions (diagnostic → learning → final test → complete: Calvin cycle, 25 turns English and 33 turns Hindi) |
| **Sarvam Prism** (`sarvam-prism`) | English, Hindi | Partial-credit answers, full-credit answers, missed points |
| **Saaras STT** (`saaras:v4`) | English, Hindi | WAV samples and live browser recording; transcripts inserted into the answer box |
| **Document AI OCR** | English, Hindi | Generated handwritten-style JPEG photos; English printed image |
| **Bulbul TTS** (`bulbul:v4-flash`) | English, Hindi, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil, Telugu | All 11 returned valid WAV audio. Assamese (`as-IN`) requires beta access; Nepali (`ne-IN`) is unsupported and hides **Listen**. |
| **Sarvam Translate** (`sarvam-translate:v1`) | English → Hindi, Nepali, Bengali; Hindi → English | Only these directions/pairs were called successfully. Other pairs are untested. |

Configured but **not** verified end to end: `as-IN`, `ur-IN`, `ne-IN`, `kok-IN`, `ks-IN`, `sd-IN`, `sa-IN`, `sat-IN`, `mni-IN`, `brx-IN`, `mai-IN`, `doi-IN`.

Additional local live checks (real Sarvam providers): full Socratic tutor sessions for the Calvin cycle in English (25 turns) and Hindi (33 turns), reaching diagnostic → learning → final test → complete with weak-areas summaries and no question marks in the final message. A final-prompt smoke session (Photosynthesis, start + 4 answers) also reached learning with one question per turn. The tutor UI was checked at 390px and 360px phone widths (no horizontal overflow, exact `(i)` copy, saved state/resume dialog) and a session survived a page refresh.

---

## Features

1. **Explain it in your own words** — Home's primary action opens a ready question; answer by typing, recording voice, or adding a handwriting photo, then see a 0–10 Prism score, covered points, missed points, feedback, and a model answer.
2. **Learn Anything** — Enter a topic, level, and language to get a saved 5–7 step path. Each step opens lazily and is cached: a short lesson, **Listen**, quick-check MCQs, and **Explain it back**. A 6/10 or higher completes the step. Every lesson shows "AI generated, check important facts."
3. **Socratic tutor mode (optional)** — Off by default on Learn Anything. Tick **Socratic tutor mode** to start a one-question-at-a-time session instead of a lesson path. A diagnostic comes first; the tutor then tracks each subskill from 0 to 5 with an overall percentage and focus, revisits old skills, and moves through **Diagnostic → Learning → Final test**. Levels rise only after two separate checks (at least one unprompted), all subskills must reach 4/5 before the final test, and the session ends with a weak-areas summary. Answer by text, voice, or photo; use **Listen**, **Harder**, **Easier**, **Just tell me**, **Show progress**, **Save state** (copy) and **Resume**. Sessions are saved server-side and survive refresh. Unchecked Learn Anything is unchanged.
4. **Today's 5 minutes** — Home card with up to 3 due mistakes or missed points, the next unfinished path step, and the daily streak. Review intervals move 1 → 3 → 7 days on success and reset to 1 day on failure.
5. **Quizzes & Q&A sets** — Create from a topic, pasted text, PDF, JSON, or manual entry; background generation, edit mode, resume saved sessions, and four built-in English/Hindi sample sets.
6. **Viva** — Reads the question aloud, grades your answer, asks one targeted follow-up on the highest-weight missed point, and grades the follow-up.
7. **Read in another language** — Inline Sarvam Translate on lessons and feedback, with **Listen** on supported target languages.
8. **Mistakes & weak subjects** — Quiz mistakes are tracked by normalized question hash; stats show streak, open mistakes, quiz/Q&A averages, weak subjects, and recent activity.

---

## Try it in two minutes

1. Open the [live demo](https://abhyas-ftm7.onrender.com/) (first wake-up on Render's free tier can take ~1 minute).
2. Register a new account.
3. On Home, click **Explain it in your own words and see what you missed**. If your library is empty, Abhyas loads the English and Hindi sample sets and opens a Q&A question in your language.
4. Type, record a voice answer, or upload a handwriting photo; click **Check my answer**.
5. Try **What do you want to learn?** to create a real 5–7 step path, open a step, and submit **Explain it back**.
6. Still on **Learn Anything**, tick **Socratic tutor mode** (and its **(i)** note) to try one-question tutoring with a skill map, **Harder** / **Easier** / **Just tell me**, **Save state** and **Resume**.
7. Use **Read in another language** on a lesson or feedback block.
8. Check **Today's 5 minutes** on Home to review missed points and continue your path.

---

## Demo video and 90-second script

- **Video:** [`demo/abhyas-demo.mp4`](demo/abhyas-demo.mp4)
- **Shot-by-shot narration script:** [`demo/DEMO_SCRIPT.md`](demo/DEMO_SCRIPT.md) — one student, one problem, Hindi voice answer, handwritten answer, missed points, and next-day review in 90 seconds.

---

## Run locally (Docker)

```bash
git clone https://github.com/GhanshyamSharma122/Abhyas.git
cd Abhyas
cp .env.example .env
```

Set `JWT_SECRET` in `.env` to a random string of at least 32 characters, then run:

```bash
docker compose up --build
```

Open http://localhost:8000. Local Docker starts in **mock mode** by default with deterministic sample AI outputs.

### Enable all 6 real Sarvam products locally

Update `.env` and restart:

```dotenv
LLM_PROVIDER=sarvam
DECISION_PROVIDER=prism
STT_PROVIDER=sarvam
OCR_PROVIDER=sarvam
TTS_PROVIDER=sarvam
TRANSLATE_PROVIDER=sarvam
SARVAM_API_KEY=your-sarvam-api-key
```

Never commit `.env` or any API key.

---

## Deploy on Render + MongoDB Atlas

1. Create a free Atlas M0 cluster and copy its connection string.
2. In Render, choose **New > Blueprint** and select this repository. `render.yaml` sets all six providers to the real Sarvam stack (`sarvam` / `prism`) and marks `SARVAM_API_KEY` as a secret (`sync: false`).
3. Set `MONGO_URI` and `CORS_ORIGIN` (service URL, no trailing slash), and paste `SARVAM_API_KEY` in the Render dashboard.
4. Verify `/api/v1/health` returns `{"success":true,"data":{"status":"ok","db":"up"}}`.

---

## Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `NODE_ENV` | `development` | `development`, `test`, or `production` |
| `PORT` | `8000` | Server port |
| `MONGO_URI` | *(required)* | MongoDB connection string |
| `JWT_SECRET` | *(required, >= 32 chars)* | Session cookie signing secret |
| `CORS_ORIGIN` | `http://localhost:5173,http://localhost:8000` | Comma-separated allowed origins (trailing slashes normalized) |
| `COOKIE_SECURE` | `false` | Set `true` behind HTTPS |
| `APP_TIMEZONE` | `Asia/Kolkata` | Timezone for daily limits and streaks |
| `LOG_LEVEL` | `info` | Pino log level |
| `LLM_PROVIDER` | `mock` | `mock` or `sarvam` |
| `DECISION_PROVIDER` | `mock` | `mock`, `llm`, or `prism` |
| `STT_PROVIDER` | `mock` | `mock` or `sarvam` |
| `OCR_PROVIDER` | `mock` | `mock` or `sarvam` |
| `TTS_PROVIDER` | `mock` | `mock` or `sarvam` |
| `TRANSLATE_PROVIDER` | `mock` | `mock` or `sarvam` |
| `SARVAM_API_KEY` | empty | Required when any provider is `sarvam` or `prism` |
| `SARVAM_BASE_URL` | `https://api.sarvam.ai` | Sarvam API base URL |
| `SARVAM_LLM_MODEL` | `sarvam-105b` | Chat completion model ID |
| `SARVAM_TTS_SPEAKER_HI` | `aparna_hi_customer` | Hindi Bulbul v4 Flash voice override |
| `SARVAM_TTS_SPEAKER_EN` | `shubh_enhi_ads` | English/Hinglish Bulbul v4 Flash voice override |
| `USER_DAILY_AI_LIMIT` | `200` | Per-user daily limit across AI actions |

---

## Local development

Requires Node.js 22 and Docker (for MongoDB):

```bash
cp .env.example .env        # set JWT_SECRET
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d mongo
npm ci
npm run dev                 # on Windows, run server and client scripts in two terminals
```

Open http://localhost:5173.

### Tests and build

```bash
npm test -w server -- tests/unit   # unit tests (no MongoDB; 11 files / 61 tests)
npm test -w server                 # full server suite including API tests (needs MongoDB)
npm test -w client                 # client unit tests (5 files / 41 tests)
npm run build -w client            # TypeScript check + Vite production build
```

---

## API overview (`/api/v1`)

- **Auth:** `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `PATCH /auth/me`
- **Learn Anything:** `GET /paths`, `POST /paths`, `GET /paths/:id`, `DELETE /paths/:id`, `POST /paths/:id/steps/:index/open`, `POST /paths/:id/steps/:index/quiz`, `POST /paths/:id/steps/:index/explain`
- **Socratic tutor:** `GET /tutor`, `POST /tutor`, `GET /tutor/:id`, `DELETE /tutor/:id`, `POST /tutor/:id/answer`, `POST /tutor/:id/command`, `POST /tutor/resume`
- **Quizzes & Q&A:** `GET/POST /quizzes`, `GET/PATCH/DELETE /quizzes/:id`, `POST /quizzes/:id/questions`, `GET/POST /quizzes/:id/attempts`, plus matching `/qna-sets` routes and `POST /qna-sets/:id/follow-up`, `POST /qna-sets/:id/follow-up/grade`
- **Today's 5 Minutes:** `GET /today`, `POST /today/review`
- **Mistakes, Stats & Samples:** `GET /mistakes`, `PATCH/DELETE /mistakes/:id`, `GET /stats`, `POST /samples`
- **Media & Translate:** `POST /transcriptions`, `POST /ocr-jobs`, `GET /ocr-jobs/:id`, `POST /speech`, `POST /translate`
- **Jobs & Health:** `GET /generation-jobs/:id`, `GET /health`

---

## Security, privacy & limits

- All data is private per authenticated user (every query filters by owner; other users receive `404`).
- `HttpOnly; SameSite=Lax` JWT cookies, origin verification, Helmet CSP, strict Joi schemas (unknown keys rejected), and redacted structured logs (never logs keys, cookies, answers, audio, or images).
- Audio recordings and photos are **not stored** by Abhyas after processing; temp files are deleted on job completion and cleaned up at startup. Sarvam may retain document-processing data for a limited period.
- **Limits:** `200` AI actions/user/day (`USER_DAILY_AI_LIMIT`), `20` AI requests/min/user, uploads max PDF `10 MB` / image `5 MB` / audio `2 MB`, Translate max `2,000` chars, TTS max `1,000` chars.
- Microphone voice input requires `localhost` or HTTPS.

AI-generated lessons, questions, translations, and grades can be wrong. Verify important facts.

---

## Credits

Socratic tutor mode is based on the **`socratic-tutor`** skill from [Jane Street's `agent_skills`](https://github.com/janestreet/agent_skills), used under the MIT License. The original [`SKILL.md`](server/src/skills/socratic-tutor/SKILL.md) and [`LICENSE.md`](server/src/skills/socratic-tutor/LICENSE.md) (Copyright © 2026 Jane Street Group, LLC) are copied unchanged into `server/src/skills/socratic-tutor/`; the licence text ships with the skill.
