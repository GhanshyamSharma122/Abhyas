# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Indian government exam aspirants (e.g., UPSC Prelims, SSC CGL) and college students (e.g., B.Tech CSE, MBBS) preparing for objective and written exams, including learners studying primarily on budget Android phones and slower mobile connections.

## Product Purpose
Abhyas helps learners turn study topics, pasted text, PDFs, JSON, or manual questions into structured practice sets—then drill them through shuffled quizzes, multi-modal open-ended Q&A (typed, voice dictation, cropped handwritten photo OCR), weighted key-point grading with model answers and feedback audio, resumable mistake review, and one-follow-up viva practice. Success means a learner can practice consistently from their own material, see weak subjects and recent activity, and evaluate answers without needing to configure an API key for the demo.

## Positioning
Abhyas is built specifically for Indian exam preparation around Sarvam AI's Indic stack (`sarvam-105b` LLM, Prism grading, Saaras v4 STT, Document AI OCR, Bulbul v4 Flash TTS), combining multi-modal answer capture (typed, voice, cropped photo OCR) with weighted key-point grading and oral-style follow-up viva across English and five Indian languages—while remaining runnable end-to-end on mock providers for zero-key demos.

## Operating Context
- Web SPA served by Express 5 in production (`client/dist`) and Vite (5173) proxying `/api` to Express (8000) during local development; MongoDB persists user data, sets, attempts, mistakes, jobs, and usage logs.
- Core workflows and routes: auth (`/login`, `/register`), dashboard library & stats (`/`), set creation (`/quizzes/new`, `/qna/new`), quiz detail & play (`/quizzes/:id`, `/quizzes/:id/play`), Q&A detail, practice & history (`/qna/:id`, `/qna/:id/practice`), resumable mistakes practice (`/mistakes`), viva mode (`/viva/:id`), and settings (`/settings`).
- Active quiz and mistake practice sessions persist locally per user (`abhyas:<userId>:...`) so learners can pause or reload without losing progress.
- Voice input requires HTTPS on public origins due to browser microphone restrictions.
- Free public demo blueprint targets Render (Docker web service, sleeps after 15 min idle) and MongoDB Atlas M0, running in mock-provider mode.

## Capabilities and Constraints
- **Languages:** English-only UI. Content supports 6 languages: `en-IN` (English), `hi-IN` (Hindi), `bn-IN` (Bengali), `mr-IN` (Marathi), `ta-IN` (Tamil), and `te-IN` (Telugu).
- **Privacy & Ownership:** All user data is private to its owner via email/password cookie auth. Answers, audio, and photos are sent to AI services for transcription/grading and are not stored by the app itself; Sarvam retention is disclosed in Settings.
- **Provider & Deployment Rules:** Public demos run on mock providers with `SARVAM_API_KEY` cleared. Do not place an owner API key on a public host or switch live provider env vars without explicit approval.
- **Scope Flexibility:** Future work may introduce new UI components or UX refinements beyond `plan.md`, while preserving privacy, mock-safe defaults, and the English-only UI.
- **Core Limits & Modes:** Grading modes `lenient`, `balanced` (default), `strict`; optional read-aloud (`autoRead`). Daily AI limit defaults to 200 per user (`USER_DAILY_AI_LIMIT`). Upload caps: PDF 10 MB, image 5 MB, audio 2 MB. Generation/manual caps: up to 100 quiz / 50 Q&A per generated request (100 manual questions max), 8 key points, 10 keywords.
- **Terminology:**
  - *Quiz:* 4-option multiple-choice question set.
  - *Q&A set:* open-ended questions with model answers and weighted key points.
  - *Key point:* one checkable statement a good answer contains, weighted 1–3.
  - *Level:* free text such as `UPSC Prelims`, `SSC CGL`, `B.Tech CSE`, `MBBS`.
  - *Job:* background task (OCR or generation) with polled progress.
- **Explicitly Open / Undecided:**
  - Public-release BYOK (bring-your-own-key) architecture is deferred pending Sarvam terms confirmation.
  - Live Sarvam quiz generation batch size 10 previously returned `AI_UNAVAILABLE` and needs follow-up.
  - Live HTTPS phone tests (microphone, camera/handwritten photo OCR) and calibration answers remain unverified.

## Brand Commitments
- Committed product name: **Abhyas**.
- UI language commitment: English UI with authentic Indic language names (`English`, `हिंदी`, `বাংলা`, `मराठी`, `தமிழ்`, `తెలుగు`).
- Honesty & transparency copy in `client/src/i18n/en.ts`: AI-generated content carries verification reminders (`"AI generated, verify important facts."`), and Settings includes a plain-language privacy disclosure covering AI processing and retention.
- Note: No visual system is recorded here; incumbent CSS tokens in `client/src/index.css` are existing code, not locked brand rules.

## Evidence on Hand
- Built-in English and Hindi sample sets loaded via `POST /api/v1/samples` (no AI request required).
- Fixed mock providers for local development and zero-key public demos.
- Automated tests: server API/unit tests under `server/tests/` and client library unit tests under `client/src/lib/*.test.ts`.
- Provider-level smoke test findings recorded in `DECISIONS.md` and `progress.md`.
- **Absences (do not fabricate):** No real user testimonials, case studies, usage counts, accuracy benchmarks, pricing tiers, press mentions, or production screenshots exist in the repository.

## Product Principles
1. **Practice over setup friction:** Learners should reach a working quiz, Q&A session, or sample set quickly, even without a live AI key.
2. **Real exam inputs, real exam feedback:** Support typed, spoken, and handwritten photo answers, then tie grading back to explicit weighted key points, missing items, and model answers.
3. **Resumable, low-friction mobile study:** Preserve progress across reloads and slow connections so short phone sessions never lose work.
4. **Transparent AI boundaries:** Remind learners to verify AI-generated facts and clearly explain when answers, audio, or photos are sent to external AI services.
5. **Private and safe by default:** Keep every learner's sets and history strictly private and keep public demos mock-safe without exposing owner API keys.

## Accessibility & Inclusion
- **Primary device/network priority:** Budget Android and mobile-first study sessions on slow connections.
- **Language inclusion:** Content supports six Indic/Indian-English scripts (`en-IN`, `hi-IN`, `bn-IN`, `mr-IN`, `ta-IN`, `te-IN`) with an English UI.
- **Current baseline:** Semantic HTML, native `<dialog>` modals, wired ARIA tab/panel/label relationships, visible focus rings, and generous touch targets (`min-h-11` / `min-h-14` in the shell). No formal external compliance certification target (e.g., WCAG 2.1 AA) has been established yet.
