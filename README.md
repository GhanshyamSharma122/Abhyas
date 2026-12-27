# Abhyas (अभ्यास) — Learn anything & answer in your own words, in your own language

**Abhyas** is a multilingual study and practice web app built for Indian learners, government exam aspirants, and college students. Unlike apps that only grade multiple-choice clicks, Abhyas builds step-by-step learning paths and grades **typed, spoken, and handwritten answers** against key points—showing exactly what you covered, what you missed, and letting you listen to or translate explanations across **23 languages**.

Built for the **Sarvam Year-End Hackathon** using **six real Sarvam AI products**.

- **Live demo:** https://abhyas-ftm7.onrender.com/
- **Demo video:** `demo/abhyas-demo.mp4`
- **Repository:** https://github.com/GhanshyamSharma122/Abhyas

> **Note on the live demo:** The free Render deployment runs in **mock mode** by default (`*_PROVIDER=mock`) so visitors can test every flow without exhausting shared API credits. Switching the six provider environment variables to `sarvam` / `prism` and adding `SARVAM_API_KEY` enables the real Sarvam AI pipeline below.

---

## Sarvam AI products used (6 products)

Every AI capability in Abhyas is routed through a dedicated Sarvam provider module (`server/src/providers/`) with retries, timeouts, usage logging, safe error handling, and a matching deterministic mock provider for tests and offline demos.

| # | Sarvam Product | Model | Endpoint / SDK Call | Where it is used in Abhyas | Provider Code |
|---|---|---|---|---|---|
| 1 | **Sarvam Chat LLM** | `sarvam-105b` | `POST /v2/chat/completions` (`reasoning_effort: 'low'`) | Generates quizzes, Q&A sets, 5–7 step learning paths, bite-sized `< 200`-word lessons, key points, encouraging feedback, and viva follow-up questions | [`server/src/providers/llm/sarvam.js`](server/src/providers/llm/sarvam.js) |
| 2 | **Sarvam Prism** | `sarvam-prism` | `POST /v2/systemone` (`type: "noul"`) | Grades open-ended answers, "Explain it back" responses, and viva follow-ups against key points with calibrated probability scores and contradiction detection | [`server/src/providers/decision/prism.js`](server/src/providers/decision/prism.js) |
| 3 | **Saaras (STT)** | `saaras:v4` | `client.speechToText.transcribe({ model: 'saaras:v4', mode: 'codemix' })` | Turns spoken answers (including code-mixed speech like Hinglish, Tanglish, Benglish) into editable text | [`server/src/providers/stt/sarvam.js`](server/src/providers/stt/sarvam.js) |
| 4 | **Document AI (OCR)** | Parse (`md` output) | `client.docAi.parse` → `getStatus` → `getResults` | Reads handwritten answer photos (`content_type: 'handwritten'`) and scanned PDFs (`content_type: 'printed'`) via a background job loop | [`server/src/providers/ocr/sarvam.js`](server/src/providers/ocr/sarvam.js) |
| 5 | **Bulbul (TTS)** | `bulbul:v4-flash` | `client.textToSpeech.convert({ model: 'bulbul:v4-flash', output_audio_codec: 'wav' })` | Reads questions, lessons, listen-and-tap prompts, and feedback aloud across **11 verified Indian languages + English**, with SHA-256 disk caching | [`server/src/providers/tts/sarvam.js`](server/src/providers/tts/sarvam.js) |
| 6 | **Sarvam Translate** | `sarvam-translate:v1` | `client.text.translate({ model: 'sarvam-translate:v1', mode: 'formal' })` | Powers inline **"Read in another language"** on lessons and grading feedback across **all 23 languages** (including Nepali) | [`server/src/providers/translate/sarvam.js`](server/src/providers/translate/sarvam.js) |

### Engineering highlights per Sarvam product

- **`sarvam-105b` (Chat LLM):** Live testing showed hidden reasoning tokens count toward `max_tokens` even with `reasoning_effort: 'low'`. The provider enforces a minimum budget of `4096` tokens (retrying once at `8192` if truncated) and strips stray `<ANSWER>...</ANSWER>` wrappers on plain-text feedback.
- **`sarvam-prism` (Semantic Grading):** Instead of asking an LLM to invent a score, Abhyas sends one structured `noul` question per weighted key point plus a `contradiction` check to `/v2/systemone`. Pure server-side math converts those probabilities using **Lenient** (`0.50 / 0.20`), **Balanced** (`0.70 / 0.30`), or **Strict** (`0.85 / 0.50`) thresholds, applies a `-2` contradiction penalty above `0.70`, and clamps to `0–10`.
- **`saaras:v4` (Speech-to-Text):** Browser audio is recorded in standalone 25-second segments, resampled client-side to `16 kHz` mono 16-bit PCM WAV, and uploaded sequentially in `codemix` mode so learners can naturally mix regional languages with English technical terms. Failed segments stay queued for retry so nothing is lost.
- **Document AI (Handwriting & Scanned PDF OCR):** Images are cropped in the browser, converted to JPEG, validated by magic bytes, and processed in a dedicated OCR worker loop (separate from question generation so a long quiz never blocks a photo answer). PDFs extract text locally first and fall back to Document AI OCR only for scanned PDFs up to 10 pages. Temp files are deleted immediately after processing.
- **`bulbul:v4-flash` (Text-to-Speech):** All 11 supported languages are mapped to live-tested `bulbul:v4-flash` persona voices (note: Odia `od-IN` uses the `_or_` persona tag). Responses are cached under `data/tts/<sha256>.wav` so replays cost zero daily quota and zero extra Sarvam credits. For unsupported languages such as Nepali (`ne-IN`), `/api/v1/speech` returns `422` and the **Listen** button hides automatically.
- **`sarvam-translate:v1` (Translate):** Formal-mode translation up to `2,000` characters per call across all 23 scheduled languages + English. Same-language requests skip the API and daily limit; translated text also gets its own **Listen** button when Bulbul supports the target language.

### Real-provider verification status

| Product | Live test status | Notes |
|---|---|---|
| `sarvam-prism` | Passed (2026-12-25) | Answered key-point and contradiction probabilities on `/v2/systemone` |
| `saaras:v4` | Passed (2026-12-25) | Transcribed English and Hindi WAV samples |
| Document AI OCR | Passed (2026-12-25) | Parsed a rendered PNG in ~11 s (real handwritten photo sweep still open) |
| `bulbul:v4-flash` | Passed (2026-12-27) | All 11 supported languages returned valid WAV audio (102–127 KB each); `ne-IN` returned unsupported, `as-IN` returned beta-access required |
| `sarvam-translate:v1` | Passed (2026-12-27) | Verified `en-IN` → `hi-IN`, `ne-IN`, and `bn-IN` |
| `sarvam-105b` | Partial (2026-12-25) | Q&A batch of 5 passed; quiz batch of 10 failed twice with safe `AI_UNAVAILABLE` (budget increased for retries, needs follow-up live recheck) |

---

## Architecture

```text
Browser (React 19 + TypeScript + Tailwind v4)
   │  same-origin REST + HttpOnly JWT cookie
   ▼
Express 5 API (rate limits · Joi strict validation · origin check · Helmet CSP)
   ├── MongoDB 8 (Users · Quizzes · QnASets · Attempts · Mistakes · LearningPaths · ReviewItems · Jobs · UsageLogs)
   ├── Worker Loop A: Generation jobs (text / topic / PDF → batched MCQs & Q&A)
   ├── Worker Loop B: OCR jobs (handwritten photos & scanned PDFs)
   └── Sarvam AI Provider Layer (sarvam/prism + deterministic mock)
          ├── Chat LLM        (sarvam-105b)          → paths, lessons, questions, feedback, viva
          ├── Prism           (sarvam-prism)         → key-point grading & contradiction check
          ├── Saaras          (saaras:v4)            → code-mixed speech-to-text
          ├── Document AI     (parse / poll / md)    → handwriting & scanned PDF OCR
          ├── Bulbul          (bulbul:v4-flash)      → 11-language read-aloud + WAV cache
          └── Translate       (sarvam-translate:v1)  → 23-language inline translation
```

---

## Key features

1. **Learn Anything (Adaptive Paths)**
   - From Home: enter **"What do you want to learn?"**, pick your level (**New**, **Some knowledge**, **Advanced**) and language.
   - Creates a saved **5 to 7 step** learning path. Each step generates lazily **only when opened** (re-opening is cached with zero extra AI cost).
   - Standard steps include a `< 200`-word lesson with one example, a **Listen** button (when supported), **3 quick-check MCQs**, and **"Explain it back"** by voice, text, or photo graded with **Prism**.
   - Shows covered and missed points. A score of **6/10 or higher** completes the step; otherwise **"Try again"**.
   - **Alphabet / early-reader mode:** automatically switches to **listen-and-tap** questions only (`>= 2/3` completes).
   - Every lesson displays **"AI generated, check important facts."** Fast-changing topics (news, elections, tax, versions, prices, etc.) also display an out-of-date notice.

2. **Read in another language (Sarvam Translate)**
   - Inline **"Read in another language"** control on lessons and grading feedback.
   - Translates into any of the 23 supported languages via `sarvam-translate:v1` (up to 2,000 characters), with a **Listen** button on the translated output where Bulbul supports that language.

3. **Today's 5 minutes (Spaced Review)**
   - Home card displaying up to **3 due mistakes or missed points**, your **next unfinished learning-path step**, and your **daily streak**.
   - Uses a **1, 3, and 7 day** review schedule (remembered advances to 3d → 7d → mastered; forgotten resets to 1d).
   - Missed points from Q&A grading and Learn Anything explain-it-back are queued automatically without slowing down or breaking grading.

4. **Quizzes & Q&A sets**
   - Create from a **Topic**, pasted **Text**, **PDF**, **JSON**, or **Manual** entry.
   - Batched background generation with progress polling, deduplication, Fisher–Yates option shuffling, edit mode, and "Add harder questions / Add more".
   - Resume saved quiz and mistake sessions from `localStorage`.

5. **Written, spoken, and handwritten answer practice + Viva**
   - Type your answer, record voice segments (`saaras:v4`), or crop and upload a handwriting photo (Document AI).
   - Receive a `0–10` Prism score, covered points, missing points, encouraging feedback, **Listen to feedback**, and a collapsible model answer.
   - **Viva mode:** reads the question aloud, grades your answer, asks one targeted follow-up on the highest-weight missed point, and grades the follow-up.

6. **Mistakes, Weak subjects & One-tap Sample sets**
   - Wrong quiz answers are tracked automatically by normalized question hash; answering right marks them mastered.
   - Dashboard shows streak, open mistakes, quiz average, Q&A average, weak subjects (subjects with `>= 3` attempts below 60%), and recent activity.
   - Load 4 built-in English and Hindi sample sets in one tap (no AI credits required).

---

## Supported languages (23 languages)

The UI menus and buttons are in English. Study content, paths, lessons, answers, feedback, and translations support all **23 Sarvam languages** (`en-IN` + all 22 scheduled Indian languages):

| Language | Script | Code | Text / LLM / STT / Translate | Bulbul v4 Flash Read-Aloud | Verified Default Voice |
|---|---|---|---|---|---|
| English (India) | English | `en-IN` | Yes | Yes | `shubh_enhi_ads` (env override; `aparna_en_edtech` also verified) |
| Hindi | हिंदी | `hi-IN` | Yes | Yes | `aparna_hi_customer` |
| Bengali | বাংলা | `bn-IN` | Yes | Yes | `roopa_bn_conversational` |
| Gujarati | ગુજરાતી | `gu-IN` | Yes | Yes | `pooja_gu_conversational` |
| Kannada | ಕನ್ನಡ | `kn-IN` | Yes | Yes | `chaitra_kn_narration` |
| Malayalam | മലയാളം | `ml-IN` | Yes | Yes | `anagha_ml_companion` |
| Marathi | मराठी | `mr-IN` | Yes | Yes | `ritu_mr_narration` |
| Odia | ଓଡ଼ିଆ | `od-IN` | Yes | Yes | `jyotirmayee_or_edtech` |
| Punjabi | ਪੰਜਾਬੀ | `pa-IN` | Yes | Yes | `harpreet_pa_narration` |
| Tamil | தமிழ் | `ta-IN` | Yes | Yes | `gokul_ta_narration` |
| Telugu | తెలుగు | `te-IN` | Yes | Yes | `kavitha_te_narration` |
| Assamese | অসমীয়া | `as-IN` | Yes | No (beta access required) | Listen hidden |
| Nepali | नेपाली | `ne-IN` | Yes | No (not in `bulbul:v4-flash`) | Listen hidden |
| Urdu | اردو | `ur-IN` | Yes | No | Listen hidden |
| Konkani | कोंकणी | `kok-IN` | Yes | No | Listen hidden |
| Kashmiri | कश्मीरी | `ks-IN` | Yes | No | Listen hidden |
| Sindhi | सिन्धी | `sd-IN` | Yes | No | Listen hidden |
| Sanskrit | संस्कृतम् | `sa-IN` | Yes | No | Listen hidden |
| Santali | संताली | `sat-IN` | Yes | No | Listen hidden |
| Manipuri | মৈতৈলোন্ | `mni-IN` | Yes | No | Listen hidden |
| Bodo | बड़ो | `brx-IN` | Yes | No | Listen hidden |
| Maithili | मैथिली | `mai-IN` | Yes | No | Listen hidden |
| Dogri | डोगरी | `doi-IN` | Yes | No | Listen hidden |

---

## Try it in two minutes

1. Open the [live demo](https://abhyas-ftm7.onrender.com/) (first wake-up on the free tier can take ~1 minute).
2. Register a new account.
3. Click **Load sample sets** to add ready-made English and Hindi quizzes and Q&A sets.
4. Try **What do you want to learn?** to generate a 5-step path, open Step 1, take the quick check, and submit an explanation.
5. Open **Read in another language** on a lesson or feedback block.
6. Check **Today's 5 minutes** on Home to review due mistakes or missed points and jump into your next path step.

---

## Quick start (Docker)

```bash
git clone https://github.com/GhanshyamSharma122/Abhyas.git
cd Abhyas
cp .env.example .env
```

Set `JWT_SECRET` in `.env` to a random string of at least 32 characters, then run:

```bash
docker compose up --build
```

Open http://localhost:8000 (starts in **mock mode** with fixed sample AI outputs).

### Enable all 6 real Sarvam AI products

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
| `SARVAM_API_KEY` | empty | Required if any provider is `sarvam` or `prism` |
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

## Tests and build

```bash
npm test -w server -- tests/unit   # unit tests (no MongoDB required; 10 files / 40 tests)
npm test -w server                 # full server suite including API tests (needs MongoDB)
npm test -w client                 # client unit tests (4 files / 35 tests)
npm run build -w client            # TypeScript check + Vite production build
```

## API overview (`/api/v1`)

- **Auth:** `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `PATCH /auth/me`
- **Learn Anything:** `GET /paths`, `POST /paths`, `GET /paths/:id`, `DELETE /paths/:id`, `POST /paths/:id/steps/:index/open`, `POST /paths/:id/steps/:index/quiz`, `POST /paths/:id/steps/:index/explain`
- **Quizzes & Q&A:** `GET/POST /quizzes`, `GET/PATCH/DELETE /quizzes/:id`, `POST /quizzes/:id/questions`, `GET/POST /quizzes/:id/attempts`, plus matching `/qna-sets` routes and `POST /qna-sets/:id/follow-up`, `POST /qna-sets/:id/follow-up/grade`
- **Today's 5 Minutes:** `GET /today`, `POST /today/review`
- **Mistakes, Stats & Samples:** `GET /mistakes`, `PATCH/DELETE /mistakes/:id`, `GET /stats`, `POST /samples`
- **Media & Translate:** `POST /transcriptions`, `POST /ocr-jobs`, `GET /ocr-jobs/:id`, `POST /speech`, `POST /translate`
- **Jobs & Health:** `GET /generation-jobs/:id`, `GET /health`

## Deploy (Render + MongoDB Atlas)

`render.yaml` deploys the Docker image to Render with MongoDB Atlas as the database:

1. Create a free Atlas M0 cluster and copy its connection string.
2. In Render, choose **New > Blueprint** and select this repository.
3. Set `MONGO_URI` and `CORS_ORIGIN` (service URL, no trailing slash).
4. Verify `/api/v1/health` returns `{"success":true,"data":{"status":"ok","db":"up"}}`.

To run with live Sarvam AI on Render, set the six `*_PROVIDER` variables (`sarvam` / `prism`) and add `SARVAM_API_KEY`.

## Security, privacy & limits

- All data is private per authenticated user (every query filters by owner; other users receive `404`).
- `HttpOnly; SameSite=Lax` JWT cookies, origin verification, Helmet CSP, strict Joi schemas (unknown keys rejected), and redacted structured logs (never logs keys, cookies, answers, audio, or images).
- Audio recordings and photos are **not stored** by Abhyas after processing; temp files are deleted on job completion and cleaned up at startup. Sarvam may retain document-processing data for a limited period.
- **Limits:** `200` AI actions/user/day (`USER_DAILY_AI_LIMIT`), `20` AI requests/min/user, uploads max PDF `10 MB` / image `5 MB` / audio `2 MB`, Translate max `2,000` chars, TTS max `1,000` chars.
- Microphone voice input requires `localhost` or HTTPS.

AI-generated lessons, questions, translations, and grades can be wrong. Verify important facts.
