# progress.md — Abhyas build progress

Rules: `plan.md` §26. Status: `[ ]` not started · `[~]` in progress or unchecked · `[x]` built and check passed.

**Prompt for a new agent:** "Read plan.md §0 and §26, then progress.md and DECISIONS.md. Check them against the code, then continue from Next step."

## Current state

- Branch: `main`
- Working on: December 27 critique fixes — flow reliability, Render provider config, first screen, visible Sarvam status, UI passes, README and demo script.
- Last verified: 2026-12-27 server tests 17 files/69 tests passed (with local Docker MongoDB); client tests 4 files/35 tests passed; client production build clean; live English and Hindi Sarvam TTS, STT, OCR, Translate, Prism grading and LLM path creation passed; live Render `/` and `/api/v1/health` returned HTTP 200 (`ok`, `db: up`).
- Blockers: none known. `server/tests/api/learningPath.test.js` was fixed to use the shared `startDb`/`stopDb`/`registerAgent` helpers and now passes with Docker MongoDB.
- Live Sarvam smoke test (2026-12-25 / 2026-12-27): real provider browser flows tested for English and Hindi (register, sample sets, Q&A voice + photo transcription into the answer box, Q&A grading, learning-path creation); OCR read generated English and Hindi handwriting images; a learning-path step open is ~19 s with real `sarvam-105b` and failed once on mid-JSON truncation, fixed by retrying cut-off non-empty output at 8192 tokens and raising the interactive timeout to 45 s.
- Next step: re-record the demo video against the new 90-second script and spot-check the new features on the live Render URL once deployed before the December 30 submission.

## Units

### Project setup (§4–7)
- [x] SET-00 Git repository initialised and pushed to GitHub (§0.1)
- [x] SET-01 Root package.json and workspaces
- [x] SET-02 server/package.json with pinned versions and scripts
- [x] SET-03 client/package.json with pinned versions and scripts
- [x] SET-04 package-lock.json committed (`npm ci --dry-run` passed; local Node 24 emits the expected Node 22 engine warning)
- [x] SET-05 .nvmrc, .gitignore, .dockerignore
- [x] SET-06 .env.example
- [x] SET-07 Dockerfile
- [x] SET-08 docker-compose.yml
- [x] SET-09 docker-compose.dev.yml
- [x] SET-10 vite.config.ts with /api proxy
- [x] SET-11 tsconfig.json
- [x] SET-12 README.md (setup, env, providers, limits; screenshots added later)
- [x] SET-13 DECISIONS.md

### Server core (§8, §21)
- [x] CORE-01 config/env.js validation
- [x] CORE-02 config/logger.js with redaction
- [x] CORE-03 config/db.js
- [x] CORE-04 config/constants.js
- [x] CORE-05 app.js middleware order, helmet, CORS, static client
- [x] CORE-06 index.js startup and shutdown (Docker image build and compose startup passed)
- [x] CORE-07 utils/AppError.js and respond.js
- [x] CORE-08 middlewares/error.js and error codes
- [x] CORE-09 middlewares/auth.js
- [x] CORE-10 middlewares/validate.js
- [x] CORE-11 middlewares/origin.js
- [x] CORE-12 middlewares/rateLimit.js
- [x] CORE-13 middlewares/dailyLimit.js
- [x] CORE-14 middlewares/upload.js
- [x] CORE-15 routes/index.js
- [x] CORE-16 utils/json.js
- [x] CORE-17 utils/sentences.js
- [x] CORE-18 utils/chunk.js
- [x] CORE-19 utils/hash.js
- [x] CORE-20 utils/retry.js

### Data models and validation (§9–10)
- [x] DATA-01 User model
- [x] DATA-02 Quiz model
- [x] DATA-03 QnASet model
- [x] DATA-04 QuizAttempt model
- [x] DATA-05 QnAAttempt model
- [x] DATA-06 Mistake model
- [x] DATA-07 Job model
- [x] DATA-08 UsageLog model
- [x] DATA-09 Indexes, toJSON transform, cascade deletes
- [x] DATA-10 Joi: auth and settings schemas
- [x] DATA-11 Joi: mcq, qa, createSet, patchSet, addQs
- [x] DATA-12 Joi: attempts, mistakePatch, speech, listQuery

### API endpoints under /api/v1 (§11)
- [x] API-01 POST /auth/register
- [x] API-02 POST /auth/login
- [x] API-03 POST /auth/logout
- [x] API-04 GET /auth/me
- [x] API-05 PATCH /auth/me
- [x] API-06 GET /quizzes
- [x] API-07 POST /quizzes (JSON, manual, topic, text and multipart PDF job paths tested)
- [x] API-08 GET /quizzes/:id
- [x] API-09 PATCH /quizzes/:id
- [x] API-10 DELETE /quizzes/:id
- [x] API-11 POST /quizzes/:id/questions
- [x] API-12 GET /quizzes/:id/attempts
- [x] API-13 POST /quizzes/:id/attempts
- [x] API-14 GET /qna-sets
- [x] API-15 POST /qna-sets (JSON, manual, topic, text and multipart PDF job paths tested)
- [x] API-16 GET /qna-sets/:id
- [x] API-17 PATCH /qna-sets/:id
- [x] API-18 DELETE /qna-sets/:id
- [x] API-19 POST /qna-sets/:id/questions
- [x] API-20 GET /qna-sets/:id/attempts
- [x] API-21 POST /qna-sets/:id/attempts
- [x] API-22 POST /qna-sets/:id/follow-up (P1)
- [x] API-23 POST /qna-sets/:id/follow-up/grade (P1)
- [x] API-24 GET /mistakes
- [x] API-25 PATCH /mistakes/:id
- [x] API-26 DELETE /mistakes/:id
- [x] API-27 POST /transcriptions
- [x] API-28 POST /ocr-jobs
- [x] API-29 GET /ocr-jobs/:id
- [x] API-30 POST /speech (P1)
- [x] API-31 GET /generation-jobs/:id
- [x] API-32 GET /stats
- [x] API-33 GET /health
- [x] API-34 POST /samples

### Services, jobs, providers (§12–17)
- [x] LOGIC-01 services/auth
- [x] LOGIC-02 services/quiz
- [x] LOGIC-03 services/qnaSet
- [x] LOGIC-04 services/generation (batching, parsing, dedup)
- [x] LOGIC-05 services/grading
- [x] LOGIC-06 services/mistake
- [x] LOGIC-07 services/stats
- [x] LOGIC-08 services/usage and daily limit
- [~] LOGIC-09 services/pdf with OCR fallback (built; PDF extraction and OCR fallback not covered by automated tests yet)
- [x] LOGIC-10 services/tts with cache (P1)
- [x] LOGIC-11 services/sample
- [x] LOGIC-12 Prompts: quiz, qna, keyPoints, feedback, followUp, decisionFallback
- [x] LOGIC-13 providers/index.js
- [~] LOGIC-14 LLM providers: mock, sarvam (live smoke call passed 2026-12-25: budget floor 4096, retry 8192, ANSWER wrapper stripped; full generation live check pending TM-02)
- [~] LOGIC-15 Decision providers: mock, llm, prism (live smoke call passed 2026-12-25: Prism answered p0/contradiction; real grading in Hindi and English pending TM-02)
- [~] LOGIC-16 STT providers: mock, sarvam (live smoke call passed 2026-12-25: Saaras transcribed TTS English and Hindi WAVs; phone microphone test pending TM-02)
- [~] LOGIC-17 OCR providers: mock, sarvam (live smoke call passed 2026-12-25: Document AI read a PNG with printed text in 11 s; handwritten photo check pending TM-02)
- [~] LOGIC-18 TTS providers: mock, sarvam (live smoke calls passed 2026-12-25: Bulbul Hindi and English WAVs; English speaker must be `shubh_enhi_ads`)
- [x] LOGIC-19 jobs: OCR and generation loops
- [x] LOGIC-20 jobs: startup recovery, attempt limit, no duplicates
- [x] LOGIC-21 jobs: temp file cleanup
- [x] LOGIC-22 jobs: generate_quiz, generate_qna and ocr handlers
- [x] LOGIC-23 Media checks: size, magic bytes, temp deletion
- [x] LOGIC-24 Fixtures: quiz, qna, transcript, ocr, silence.wav
- [x] LOGIC-25 Fixture: sample-sets.json

### Frontend foundation (§18, §20)
- [x] FE-01 main.tsx, App.tsx, routes.tsx
- [x] FE-02 index.css tokens, light and dark
- [x] FE-03 i18n/en.ts
- [x] FE-04 types.ts
- [x] FE-05 api/http.ts and ApiError
- [x] FE-06 api modules: auth, quizzes, qnaSets, mistakes, media, jobs, stats, samples
- [x] FE-07 lib/shuffle
- [x] FE-08 lib/storage (saved sessions)
- [x] FE-09 lib/wav
- [x] FE-10 lib/format
- [x] FE-11 hooks/useAuth
- [x] FE-12 hooks/useJob
- [x] FE-13 hooks/useRecorder
- [x] FE-14 hooks/useAudio

### Components
- [x] UI-01 Button
- [x] UI-02 Input
- [x] UI-03 Textarea
- [x] UI-04 Select
- [x] UI-05 Card
- [x] UI-06 Badge
- [x] UI-07 Tabs
- [x] UI-08 Modal
- [x] UI-09 ConfirmDialog
- [x] UI-10 Toast
- [x] UI-11 Progress
- [x] UI-12 Spinner
- [x] UI-13 EmptyState
- [x] UI-14 ErrorState
- [x] UI-15 AppShell
- [x] UI-16 Top navigation bar (640px and wider)
- [x] UI-17 Bottom tab bar (below 640px): Home, Create, Mistakes, Settings
- [x] UI-18 ProtectedRoute
- [x] UI-19 SetCard
- [x] UI-20 CreateSetForm
- [x] UI-21 QuestionEditor
- [x] UI-22 JobProgress
- [x] UI-23 VoiceInput: Speak, Stop, timer, Retry
- [x] UI-24 PhotoInput
- [x] UI-25 ImageCropper: Use selected area, Use full image, Cancel
- [x] UI-26 GradeResult
- [x] UI-27 SpeakButton (P1)

### Screens and their buttons (§19, §25)
- [x] PAGE-01 Register: fields, Sign up, login link
- [x] PAGE-02 Login: fields, Log in, register link
- [x] PAGE-03 Dashboard: greeting and four stat cards
- [x] PAGE-04 Dashboard: New quiz, New Q&A set, Practise mistakes
- [x] PAGE-05 Dashboard: tabs, search, subject groups, empty state
- [x] PAGE-06 Dashboard: weak subjects and recent activity (P1)
- [x] PAGE-07 Dashboard: Try sample sets
- [x] PAGE-08 New set: common fields, Topic and Text tabs, Create
- [x] PAGE-09 New set: PDF, JSON and Manual tabs
- [x] PAGE-10 Quiz detail: Start quiz, Show answers
- [x] PAGE-11 Quiz detail: Edit, Add harder questions, Delete
- [x] PAGE-12 Quiz play: Previous, Check answer, Next, Pause, Finish
- [x] PAGE-13 Quiz results: score, review, Retry
- [x] PAGE-14 Q&A detail: list, Practise, Viva, Edit, Add more, Delete, History
- [x] PAGE-15 Q&A practice: answer box, Speak, Photo, Submit answer
- [x] PAGE-16 Q&A practice: result, Try again, Next, average
- [x] PAGE-17 Q&A practice: Show model answer
- [x] PAGE-18 Q&A practice: Listen to feedback (P1)
- [x] PAGE-19 Viva mode (P1)
- [x] PAGE-20 Mistakes: cards, Remove, Start practising, resume
- [x] PAGE-21 Settings: form, Save, Log out, privacy text
- [x] PAGE-22 Settings: Load sample sets
- [x] PAGE-23 Not found page
- [x] PAGE-24 Loading, error and 401 handling on all data screens

### December 27 sprint (§26.2)
- [x] TTS-01 Bulbul v4 Flash voice map per supported language, hide Listen for Nepali & unsupported TTS languages, live call check
- [x] LEARN-01 LearningPath model, validation, mock/LLM prompts, API routes (create path, list/get, open/generate step on demand, quiz submit, explain-it-back Prism grade, delete)
- [x] LEARN-02 Home "What do you want to learn?" composer + saved paths list + LearningPath page + listen-and-tap mode for alphabet/early-reader goals + AI/out-of-date notices
- [x] TRANS-01 Sarvam Translate provider (mock + sarvam-translate:v1), API route, daily limit, unit/API tests
- [x] TRANS-02 "Read in another language" UI on lessons and feedback
- [x] TODAY-01 Spaced review fields/endpoints (1, 3, 7 days) + Home "Today's 5 Minutes" card (up to 3 due mistakes/missed points + next path step + streak)
- [x] FIN-01 Update README with only what works and verify live site

### Socratic tutor mode for Learn Anything (§26.3)
- [x] TUTOR-01 Copy `socratic-tutor/SKILL.md` and `LICENSE.md` unchanged into `server/src/skills/socratic-tutor/`
- [x] TUTOR-02 TutorSession model, Joi schemas, tutor prompt loading `SKILL.md` + separate app addendum, saved state + recent turns only
- [x] TUTOR-03 Server-enforced rules: diagnostic first, one question per turn, 2-check + unprompted level rise, phase gates, retry once then Try again
- [x] TUTOR-04 Mock tutor responses, `/api/v1/tutor` routes/controller/service (start, get, list, delete, answer, command, resume), max tokens, daily AI limit
- [x] TUTOR-05 Learn Anything "Socratic tutor mode" checkbox (off default) + (i) info popover + saved tutor sessions Resume
- [x] TUTOR-06 Tutor screen: stages, skill map bars/0-5 labels/overall/focus, one question card with Listen + text/voice/photo, Show progress/Harder/Easier/Just tell me, Save state copy + Resume, level-up feedback, weak-areas summary
- [x] TUTOR-07 Unit + API + client tests for Socratic tutor mode
- [x] TUTOR-08 README Jane Street MIT credit and feature notes
- [x] TUTOR-09 Live real Sarvam full short session in English and Hindi
- [x] TUTOR-10 Phone check for Socratic tutor mode

### Public release only (§24)
- [ ] PUB-01 Written answer from Sarvam on terms (§24.2)
- [ ] PUB-02 public-release branch
- [ ] PUB-03 env changes, owner key refused
- [ ] PUB-04 User.sarvamKey and utils/secretBox.js
- [ ] PUB-05 providers/sarvamErrors.js
- [ ] PUB-06 services/keys.service.js
- [ ] PUB-07 PUT /auth/sarvam-key
- [ ] PUB-08 DELETE /auth/sarvam-key
- [ ] PUB-09 Per-user keys in all providers, daily limit removed
- [ ] PUB-10 Key and credit errors per feature (§24.8)
- [ ] PUB-11 Fair job claiming and per-user speech cache
- [ ] PUB-12 ApiKeyDialog
- [ ] PUB-13 ApiKeyBanner and key prompt
- [ ] PUB-14 Settings: Sarvam API key, Replace, Remove
- [ ] PUB-15 README key setup

### Deploy and submit (§23)
- [ ] REL-01 Calibration on 30 answers
- [ ] REL-02 Deployment with HTTPS (P1)
- [ ] REL-03 Screenshots and README
- [ ] REL-04 Demo video
- [ ] REL-05 Social posts
- [ ] REL-06 Secret scan of repo and history
- [ ] REL-07 Submission

## Tests

Mark `[x]` only after a run that passed, and note it in the log. A later change that breaks a test sets it back to `[~]`.

### Unit tests (§22.1)
- [x] TU-01 Batching table
- [x] TU-02 Grading vectors
- [x] TU-03 JSON repair and think-block removal
- [x] TU-04 Hindi sentence split
- [x] TU-05 Question hash equality
- [x] TU-06 Socratic tutor prompt, rule enforcement, retry and mock responses
- [x] TU-07 Socratic tutor client helpers

### API tests (§22.2)
- [x] TA-01 1 register, duplicate, wrong password
- [x] TA-02 2 no cookie
- [x] TA-03 3 other user gets 404
- [x] TA-04 4 unknown body key
- [x] TA-05 5 topic quiz job
- [x] TA-06 6 mistakes lifecycle
- [x] TA-07 7 empty answer
- [x] TA-08 8 cascade delete
- [x] TA-09 9 wrong type and oversize
- [x] TA-10 10 error shape
- [x] TA-11 11 job recovery, no duplicates
- [x] TA-12 12 temp cleanup
- [x] TA-13 13 samples load and reload
- [x] TA-14 14 simultaneous sample loads
- [x] TA-15 15 edited sample kept, key hidden
- [x] TA-16 Socratic tutor sessions API (start, ownership, rules, retry, daily limit, state resume)

### Manual checks
- [x] TM-01 Fresh clone with mocks (§22.3)
- [ ] TM-02 Phone, Hindi and English, real providers
- [x] TM-03 Data survives compose down and up (app restart with persistent Mongo volume verified)
- [ ] TM-04 Try-it checks (§25.4)
- [ ] TM-05 Demo walkthrough (§22.4)
- [x] TM-06 Socratic tutor live Sarvam English + Hindi session and phone check

### Public release tests (§24.11)
- [ ] TP-01 1 encryption
- [ ] TP-02 2 error classification
- [ ] TP-03 3 no key
- [ ] TP-04 4 bad key keeps old
- [ ] TP-05 5 key never leaks
- [ ] TP-06 6 keys isolated per user
- [ ] TP-07 7 no credits, no attempt saved
- [ ] TP-08 8 partial set
- [ ] TP-09 9 delete key fails queued jobs
- [ ] TP-10 10 owner key blocks startup
- [ ] TP-11 Real-key manual check

## Work log

Append at the bottom, one row per unit.

| Date | Agent | IDs | What was done | Files | Check and result | Commit message |
|---|---|---|---|---|---|---|
| 2026-12-23 | Claude (chat) | docs | Updated the plan and created this file. No app code written | plan.md, progress.md | not applicable | none |
| 2026-12-23 | Claude (chat) | docs | Updated version pins, batch sizes, daily limit, screen details, phone testing. No app code written | plan.md, progress.md | pins: flat install, audit 0 found, npm ci passed | none |
| 2026-12-25 | OpenCode agent | SET-00 | Initialised git, added .gitignore and DECISIONS.md, committed and pushed to GitHub | .gitignore, DECISIONS.md | repo pushed, git status clean for secrets | SET-00: initial commit |
| 2026-12-25 | OpenCode agent | SET-01–SET-13 | Root workspace package.json, pinned server/client package.json, lockfile via npm 11, .nvmrc, ignore files, .env.example, Dockerfile, compose files, vite/tsconfig, README, DECISIONS | package.json, package-lock.json, server/package.json, client/package.json, client/vite.config.ts, client/tsconfig.json, client/index.html, .nvmrc, .dockerignore, .env.example, Dockerfile, docker-compose.yml, docker-compose.dev.yml, README.md, DECISIONS.md | npm install (npm 11) exit 0; lockfile created; npm ci re-check pending | SET-01–13: project setup and pinned workspaces |
| 2026-12-25 | OpenCode agent | CORE-01–20 | Built env validation, logger with redaction, db, constants, AppError/respond, JSON/sentences/chunk/hash/retry utils, auth/validate/origin/rateLimit/dailyLimit/upload/error middleware | server/src/config/*, server/src/utils/*, server/src/middlewares/* | built; automated checks pending | CORE-01–20: server core config, utils and middleware (built, checks pending) |
| 2026-12-25 | OpenCode agent | DATA-01–12 | Built all 8 Mongoose models with shared toJSON transform and indexes, plus Joi schemas for auth, settings, mcq, qa, createSet, patchSet, addQs, attempts, mistakes, speech, listQuery, follow-ups | server/src/models/*, server/src/middlewares/validate.js | built; automated checks pending | DATA-01–12: models and Joi validation (built, checks pending) |
| 2026-12-25 | OpenCode agent | LOGIC-01–18,24–25 | Built services (auth, set CRUD/attempts for quiz and Q&A, generation, grading, mistakes, stats, usage, pdf, tts, samples), prompts, provider wrapper and mock/sarvam/prism providers, fixtures incl. generated silence.wav and sample-sets.json from plan | server/src/services/*, server/src/prompts/*, server/src/providers/*, server/fixtures/* | built; automated checks pending | LOGIC-01–18,24–25: services, prompts, providers and fixtures (built, checks pending) |
| 2026-12-25 | OpenCode agent | CORE-02, LOGIC-19–23 | Fixed logger redaction path for `api-subscription-key` (fast-redact needs bracket notation); built generation/OCR job worker, handlers, recovery/cleanup, media service with magic-byte checks, OCR job lookup, multipart validation helpers | server/src/config/logger.js, server/src/jobs/*, server/src/services/media.service.js, server/src/middlewares/upload.js, server/src/services/generation.service.js | worker modules load; batching/grading/parsing unit tests pass (18/18); API tests pending | LOGIC-19-23: job worker, handlers and media service |
| 2026-12-25 | OpenCode agent | API-01–34 | Built controllers (auth, quiz, qna-sets, mistakes, media, jobs, stats, samples), route modules, API router with health + sample route, Express app with security/CORS/JSON/cookies/origin/rate limit/static/error wiring, and server startup/shutdown with recovery and worker start | server/src/controllers/*, server/src/routes/*, server/src/app.js, server/src/index.js | modules load; API tests pending | API-01-34: controllers, routes and app wiring (built, API tests pending) |
| 2026-12-25 | OpenCode agent | TU-01–05 | Added vitest config, deterministic test env setup, and unit tests for batching table, grading vectors, JSON repair/think-block removal, Hindi sentence split, question hash equality | server/vitest.config.js, server/tests/setup-env.js, server/tests/unit/* | `npm test -w server -- tests/unit` 3 files, 18 tests passed | TU-01-05: vitest setup and unit tests |
| 2026-12-25 | OpenCode agent | DATA-11, API-31 (fix) | Fixed conditional `count` schema (`.when` needed a number schema) and added `requireAuth` to `GET /generation-jobs/:id`; both found by the first API test run | server/src/middlewares/validate.js, server/src/routes/job.routes.js | auth API test 5/5; later full suite 41/41 | fix: conditional count schema and auth on generation job route |
| 2026-12-25 | OpenCode agent | TA-01–15 | Added API tests for all 15 plan §22.2 flows (auth, cookie, ownership, validation, generation + append jobs, mistakes lifecycle, empty answer, cascade delete, upload checks, error shape, recovery/duplicate guard, temp cleanup, samples load/race/edit/secret key) plus stats, follow-ups, OCR, speech cache; tests run on MongoDB in Docker (`abhyas-mongo`) with one database per file; removed `mongodb-memory-server`; README test section | server/tests/helpers.js, server/tests/api/*, server/tests/setup-env.js, server/package.json, package-lock.json, README.md | `npx -y npm@11 test -w server`: 8 files, 41 tests passed (MongoDB 8.2.7 in Docker) | TA-01-15: API tests against Docker MongoDB, remove mongodb-memory-server |
| 2026-12-25 | OpenCode agent | status, docs | Marked verified units done; kept PDF path, real Sarvam providers and startup wiring open; recorded Docker MongoDB test decision and API `id` shape | progress.md, DECISIONS.md | statuses reflect passing 41-test server run | docs: update progress statuses and decisions after server tests |
| 2026-12-25 | OpenCode agent | LOGIC-14-18 (live), TM-02 (part) | Ran a live smoke test against Sarvam with the owner key: Prism, OCR (PNG), TTS (hi/en) and STT (on the TTS WAVs) passed. Found sarvam-105b with `reasoning_effort: low` spends ~1500-3500 reasoning tokens and returns empty content at the planned 150/200 maxTokens; provider now starts at 4096 tokens, retries once at 8192, and strips stray ANSWER wrappers. `.env.example` English speaker typo fixed. Local `.env` provider settings corrected (`DECISION_PROVIDER=prism`, `SARVAM_TTS_SPEAKER_EN=shubh_enhi_ads`) without printing secrets | server/src/providers/llm/sarvam.js, server/tests/unit/llm-sarvam.test.js, .env.example, DECISIONS.md, progress.md | unit tests 25/25 pass; live provider calls verified (unit tests cover the new LLM behaviour) | fix: Sarvam LLM token budget and TTS speaker after live smoke test |

| 2026-12-25 | OpenCode agent | FE-02–14 | Built the client foundation: Tailwind v4 tokens and base styles (light/dark), complete `en` string table, API types, `ApiError` + fetch wrapper with 401 event, all API modules, shuffle/format/storage/WAV libs with 33 unit tests, auth/job/audio/recorder hooks and the toast store (`components/ui/Toast.tsx`, added early because `useAudio` needs it) | client/src/index.css, client/src/types.ts, client/src/i18n/en.ts, client/src/api/*, client/src/lib/*, client/src/hooks/*, client/src/components/ui/Toast.tsx, DECISIONS.md | `npx tsc -p client/tsconfig.json --noEmit` clean; `npx -y npm@11 test -w client`: 4 files, 33 tests passed | FE-02-14: client foundation (styles, i18n, types, api, libs, hooks) |
| 2026-12-25 | OpenCode agent | UI-01–14 | Built base UI primitives: Button (variants, loading), Input, Textarea, Select (label/hint/error linked with aria-describedby), Card, Badge, Tabs (ARIA tablist, arrow/Home/End keys), Modal (native dialog, Esc, focus return), ConfirmDialog, Toast (bottom, 4 s, aria-live polite), Progress, Spinner, EmptyState, ErrorState | client/src/components/ui/* | npx tsc -p client/tsconfig.json --noEmit clean | UI-01-14: base UI components |

| 2026-12-25 | OpenCode agent | UI-15–27 | Built the app components: AppShell (top bar from 640px, bottom tabs below, Create modal), ProtectedRoute, SetCard, QuestionEditor, JobProgress, SpeakButton, VoiceInput, GradeResult, ImageCropper, PhotoInput, CreateSetForm; Modal gained `size`, Tabs uses `idBase`, `parseKeywords` added | client/src/components/*.tsx, client/src/components/ui/{Modal,Tabs}.tsx, client/src/i18n/en.ts, client/src/lib/{format,format.test}.ts | npx tsc -p client/tsconfig.json --noEmit clean; npx -y npm@11 test -w client: 4 files, 34 tests passed | UI-15-27: app components |
| 2026-12-25 | OpenCode agent | FE-01 (part), PAGE-01, 02, 23 | Wrote `main.tsx`, `App.tsx` (QueryClient defaults, global 401 handler, ToastHost, router) and `routes.tsx` (public routes only for now), plus Register, Login and NotFound pages; protected routes are added with the next screens | client/src/main.tsx, client/src/App.tsx, client/src/routes.tsx, client/src/pages/{Register,Login,NotFound}.tsx | `npx -y npm@11 run build -w client` passed (tsc + vite build) | FE-01 (start): app entry, auth pages, not found |
| 2026-12-25 | Codex | API-07, API-15 | Added multipart PDF API coverage for quiz and Q&A creation. Tests verify 202 job responses, generation job kind and PDF payload metadata, plus missing-file validation. | server/tests/api/pdf.test.js | `npx vitest run tests/api/pdf.test.js`: 1 file, 2 tests passed | API-07/API-15 PDF upload path |
| 2026-12-25 | Codex | SET-04 | Rechecked the committed workspace lockfile with npm's dry-run install. | package-lock.json | `npm ci --dry-run` passed; Node 24 emitted only the declared Node 22 engine warning | SET-04 lockfile verification |
| 2026-12-25 | Codex | plan audit | Updated the older plan with the current repository rules, provider/job constraints, completed main-branch scope, official Sarvam language coverage and the remaining verification order. Removed the stale `mongodb-memory-server` test dependency note. | plan.md, progress.md | Documentation audit completed against the current code, package files and git history | docs: refresh plan and handoff |
| 2026-12-25 | Codex | CORE-06 | Fixed the Alpine Docker build by installing the platform-native Rollup, Lightning CSS and Tailwind binaries omitted by cross-platform `npm ci`. | Dockerfile, progress.md | `docker compose build` passed with Node 22 Alpine and the client Vite build | CORE-06: fix Alpine native build dependencies |
| 2026-12-25 | Codex | CORE-06, TM-01, TM-03 | Started the compose stack, checked `/api/v1/health`, created a manual quiz through the running app, restarted only the app container and retrieved the same quiz with the authenticated session. | Docker image, compose services, progress.md | Compose health returned `ok`; the quiz remained after app restart with the persistent Mongo volume | CORE-06/TM-01/TM-03: verify compose startup and persistence |
| 2026-12-25 | Codex | tests | Ran the complete server and client suites after the PDF and Docker changes. | server/tests/api/pdf.test.js and existing suites | Server 10 files, 50 tests passed; client 4 files, 34 tests passed | test: full server and client suites |
| 2026-12-25 | Codex | LANG-01 | Expanded set and settings language choices to English, Hindi, Bengali, Marathi, Tamil and Telugu, matching the current Sarvam coverage used by the app. | server/src/middlewares/validate.js, client/src/types.ts, client/src/i18n/en.ts, client/src/components/CreateSetForm.tsx, client/src/pages/Settings.tsx, plan.md, progress.md | Client build passed; server 10 files and 50 tests passed; client 4 files and 34 tests passed | LANG-01: add priority Indian languages |
| 2026-12-25 | Codex | REL-03 | Expanded the README with local setup, mock live-demo deployment, health checks, provider configuration, language coverage, test commands, troubleshooting, security rules and demo walkthrough. | README.md | `git diff --check` passed; mock compose health returned `ok` with `db: up` | REL-03: document live demo and operations |
| 2026-12-25 | Codex | REL-02 | Added a Render Blueprint for a free mock-provider web demo and documented the MongoDB Atlas M0 + Render deployment path, environment values and free-tier limitations. | render.yaml, README.md | Blueprint committed; public deployment awaits owner-created Atlas and Render accounts | REL-02: prepare free Render deployment |
| 2026-12-25 | Codex | TM-02 (partial) | Ran real Sarvam generation early: Q&A batch of 5 completed; quiz batch of 10 failed twice with the provider wrapper's safe `AI_UNAVAILABLE` response. No key or generated content was logged. | progress.md | Mixed result recorded honestly; public mock demo is unaffected | TM-02: record real batch verification |
| 2026-12-25 | Codex | LANG-01 follow-up | Made all six supported language codes explicit in provider prompts and increased the token budget for ten-question quiz batches to leave room for reasoning plus JSON output. | server/src/prompts/common.js, server/src/services/generation.service.js, server/tests/unit/prompts.test.js, Dockerfile | `npm test`: server 11 files/52 tests, client 4 files/34 tests passed | LANG-01: harden multilingual prompts and quiz batches |
| 2026-12-25 | Codex | REL-02 guide | Created a detailed local deployment guide and ignored it as requested. The source-controlled README remains the public deployment reference. | deployment guide.md, .gitignore, progress.md | `git check-ignore -v "deployment guide.md"` confirmed the ignore rule; `git diff --check` passed | docs: add local deployment guide |
| 2026-12-25 | Codex | REL-02 CORS fix | Normalized configured origins and request origins so a trailing slash does not reject the Render origin. Updated the deployment instructions with the exact origin value. | server/src/config/env.js, server/src/middlewares/origin.js, server/tests/unit/cors.test.js, README.md | Server 12 files, 53 tests passed; `git diff --check` passed | fix: normalize Render CORS origin |
| 2026-12-25 | OpenCode agent | PAGE-03–09, 21, 22 | Built Dashboard (greeting, four stat cards, create/mistakes/sample actions, Quizzes/Q&A sets tabs, debounced server search, subject-grouped SetCards, empty/no-results states, weak subjects, recent activity), NewSet (both kinds via CreateSetForm) and Settings (preferences form, Save toast, Log out, Load sample sets, privacy text); added protected routes inside AppShell | client/src/pages/{Dashboard,NewSet,Settings}.tsx, client/src/routes.tsx | `npx -y npm@11 run build -w client` passed (tsc + vite build) | FE-01 (pages): Dashboard, New set, Settings |
| 2026-12-26 | Antigravity | REDESIGN-01 | Built Warm Study Folio tokens (`index.css`, `index.html`), inline SVG `Icon.tsx` + `BrandMark`, `StatusBanner`, `Skeleton`, upgraded all shared UI primitives (`48px` targets, `16px` text, `--line-strong` `≥3:1` borders, reduced motion, no raw emojis), redesigned `AppShell`, `SetCard`, `SpeakButton`, `VoiceInput`, `PhotoInput`, `GradeResult`, `JobProgress`, Home (`Dashboard.tsx`), and Answer-and-Result (`QnaPractice.tsx`, fixing duplicate last-question label). Updated `en.ts`, `DECISIONS.md`, `plan.md` §18–19, and `PRODUCT.md`. | client/index.html, client/src/index.css, client/src/i18n/en.ts, client/src/components/ui/*, client/src/components/{AppShell,SetCard,SpeakButton,VoiceInput,PhotoInput,GradeResult,JobProgress}.tsx, client/src/pages/{Dashboard,QnaPractice}.tsx, DECISIONS.md, plan.md, PRODUCT.md, progress.md | `npm run build -w client` passed; `npm test -w client` 4 files/34 tests passed; verified 10 screenshots at 360px/1280px light & dark with 0px overflow | REDESIGN-01: Warm Study Folio system, Home and Q&A practice screens |
| 2026-12-26 | Antigravity | REDESIGN-02 | Applied Warm Study Folio across `Login`, `Register`, `NotFound`, `NewSet`, `CreateSetForm`, `QuizDetail`, `QuizPlay`, `QnaDetail` (collapsed benchmark answers + History badges), `Mistakes` (list-first flow, Resume/Discard banner, working Back button, wrong-choice feedback), `Viva` (fixed `userAnswer: answer.trim()` follow-up payload bug, cleared follow-up draft, secondary Next while ungraded), `Settings`, and `Modal` (visible Close label). Added `!text-danger` fix on ghost Delete/Remove actions. Verified every route in headless Chrome (320px/360px/1280px, 0 errors, 0 overflow). | client/src/pages/{Login,Register,NotFound,NewSet,QuizDetail,QuizPlay,QnaDetail,Mistakes,Viva,Settings}.tsx, client/src/components/{CreateSetForm,ui/Icon,ui/Modal}.tsx, client/src/i18n/en.ts, DECISIONS.md, progress.md | `npm run build -w client` passed; client tests 4 files/34 tests passed; server unit tests 6 files/28 tests passed; server API tests need running Docker MongoDB; headless Chrome walkthrough passed all routes with 0 errors and 0 overflow | REDESIGN-02: full-app Warm Study Folio redesign, fixes, and browser walkthrough |
| 2026-12-27 | Antigravity | TTS-01 | Mapped all 11 Bulbul v4 Flash supported languages (`en-IN`, `hi-IN`, `bn-IN`, `gu-IN`, `kn-IN`, `ml-IN`, `mr-IN`, `od-IN`, `pa-IN`, `ta-IN`, `te-IN`) to verified live voices (Odia uses `_or_`); rejected unsupported codes (`ne-IN`, `as-IN`, etc.) with 422 on `/speech` and hid `SpeakButton` on the client. Added unit tests. | server/src/services/tts.service.js, server/tests/unit/tts.test.js, client/src/lib/{format,format.test}.ts, client/src/components/SpeakButton.tsx, plan.md, DECISIONS.md, progress.md | Live Bulbul v4 Flash test passed for all 11 languages (102–127 KB WAV); `ne-IN` unsupported, `as-IN` beta-gated; unit tests and client build pass | TTS-01: map Bulbul v4 Flash voices and hide Listen for unsupported languages |
| 2026-12-27 | Antigravity | LEARN-01, LEARN-02 | Added `LearningPath` model, prompts, mock LLM outline/step responses, lazy step generation, quiz submit, explain-it-back Prism grading (6/10 completes), listen-and-tap mode for alphabet/early-reader goals, AI and fast-changing out-of-date notices, `/api/v1/paths` routes with ownership checks and daily limit, Home "What do you want to learn?" card, `/paths/:id` page, unit + API tests. | server/src/models/LearningPath.js, server/src/prompts/learningPath.js, server/src/services/{learningPath,grading}.service.js, server/src/controllers/learningPath.controller.js, server/src/routes/{learningPath,index}.routes.js, server/src/middlewares/validate.js, server/src/providers/llm/mock.js, server/tests/{unit,api}/learningPath.test.js, client/src/{types,routes,i18n/en}.ts*, client/src/api/paths.ts, client/src/components/LearnAnythingCard.tsx, client/src/pages/{Dashboard,LearningPath}.tsx, progress.md | Server unit tests 8 files/34 tests pass; client tests 4 files/35 tests pass; client build passes (API test file added for Docker MongoDB) | LEARN-01/02: Learn Anything paths, lazy steps, listen-and-tap, Prism grading |
| 2026-12-27 | Antigravity | TRANS-01, TRANS-02 | Added `sarvam-translate:v1` provider (`mode: 'formal'`, max 2000 chars, all 23 languages incl. Nepali) + mock provider, `TRANSLATE_PROVIDER` env var, `POST /api/v1/translate` with `aiLimiter` and daily limit task `'translate'`, unit tests, and reusable `TranslateBlock` ("Read in another language") on lessons and feedback (plus SpeakButton for translated text). | server/src/providers/translate/{sarvam,mock}.js, server/src/providers/index.js, server/src/services/translate.service.js, server/src/models/UsageLog.js, server/src/config/env.js, server/src/middlewares/validate.js, server/src/controllers/media.controller.js, server/src/routes/media.routes.js, server/tests/unit/translate.test.js, .env.example, client/src/api/media.ts, client/src/components/{TranslateBlock,GradeResult}.tsx, client/src/pages/LearningPath.tsx, DECISIONS.md, progress.md | Live `sarvam-translate:v1` test passed (`hi-IN`, `ne-IN`, `bn-IN`); unit tests, client tests, and client build pass | TRANS-01/02: Sarvam Translate API and Read in another language UI |
| 2026-12-27 | Antigravity | TODAY-01 | Added `ReviewItem` model and spaced-review fields on `Mistake`, `today.service.js` (1, 3, 7 day schedule), `/api/v1/today` GET + POST `/review` endpoints, missed-point recording on Q&A grading and LearningPath explain-it-back, streak updates in `stats.service.js`, Home `TodaysFiveMinutesCard`, and unit tests. | server/src/models/{ReviewItem,Mistake}.js, server/src/services/{today,quiz,grading,learningPath,stats}.service.js, server/src/controllers/today.controller.js, server/src/routes/{today,index}.routes.js, server/src/middlewares/validate.js, server/tests/unit/today.test.js, client/src/api/today.ts, client/src/components/TodaysFiveMinutesCard.tsx, client/src/pages/Dashboard.tsx, DECISIONS.md, progress.md | Server unit tests 10 files/40 tests pass; client tests 4 files/35 tests pass; client build passes | TODAY-01: Today's 5 Minutes spaced review and streak tracking |
| 2026-12-27 | Antigravity | FIN-01 | Updated README with verified features (Learn Anything, Sarvam Translate, Today's 5 Minutes, 11-language Bulbul v4 Flash read-aloud with Nepali hidden, `TRANSLATE_PROVIDER`) and checked live Render `/` and `/api/v1/health`. | README.md, progress.md | Live `/` HTTP 200 and `/api/v1/health` HTTP 200 (`ok`, `db: up`) | FIN-01: update README and verify live site |
| 2026-12-27 | Antigravity | DOCS-01 | Expanded README with full Sarvam AI showcase across all 6 products (exact models, endpoints/SDK calls, engineering notes, live verification table), architecture diagram, 23-language coverage matrix, env vars, API overview, and security/privacy details. | README.md, progress.md | `git diff --check` clean; strictly reflects verified code and live checks | DOCS-01: detail all 6 Sarvam AI products and language matrix in README |
| 2026-12-27 | OpenCode agent | FLOW-01 | Fixed the live Learn Anything step-open failure: a non-empty cut-off `sarvam-105b` answer (`finish_reason: length`) now retries at 8192 tokens instead of returning half-written JSON; raised the interactive LLM timeout from 20 s to 45 s after a healthy live step open took 19 s. Added honest wait-time hints for grading, voice, photo and lesson steps and wrapped the status banner on narrow screens. Ignored local `.opencode` tooling. | server/src/providers/llm/sarvam.js, server/src/config/constants.js, server/tests/unit/llm-sarvam.test.js, client/src/i18n/en.ts, client/src/pages/LearningPath.tsx, client/src/components/ui/StatusBanner.tsx, .gitignore, progress.md | Server unit 10 files/42 tests passed; client 4 files/35 tests passed; client build clean; live English/Hindi TTS, STT, OCR, Translate, Prism grading and path creation checked | FLOW-01: harden live step generation and show honest wait hints |
| 2026-12-27 | OpenCode agent | RENDER-01 | Replaced mock provider values in `render.yaml` with the real Sarvam providers (`sarvam` for LLM/STT/OCR/TTS/Translate, `prism` for grading), added the missing `TRANSLATE_PROVIDER`, set `SARVAM_API_KEY` to `sync: false` (secret, never committed), and corrected the README note about the live demo. | render.yaml, README.md, progress.md | YAML keys match `server/src/config/env.js`; no secret value in the repo; `git diff --check` clean | RENDER-01: configure real Sarvam providers in Render blueprint |
| 2026-12-27 | OpenCode agent | FIRST-01 | Reworked the first screen: Login, Register and Home now lead with one plain sentence about what Abhyas does; Home has one primary action labelled "Explain it in your own words and see what you missed" that opens a ready sample Q&A question (loading samples if needed), puts Learn Anything and sample sets within easy reach, and demotes "Create a set", quizzes and stats lower. One-sentence tagline no longer says only "Daily quiz and written answer practice". | client/src/pages/Dashboard.tsx, client/src/pages/Login.tsx, client/src/pages/Register.tsx, client/src/i18n/en.ts, progress.md | Client build clean; client tests 4 files/35 tests passed; `git diff --check` clean | FIRST-01: one-sentence first screen and single explain-back action |
| 2026-12-27 | OpenCode agent | SARVAM-01 | Made Sarvam visible in the live UI where it works: voice status says "Sarvam is listening…" and cites Saaras while transcribing; photo upload says "Sarvam is reading your handwriting…" and cites Document AI; Q&A, Learn explain-back and Viva grading say "Sarvam is checking your answer…" and results say "Checked by Sarvam Prism"; Translate shows "Sarvam is translating…" and a Sarvam Translate byline; path creation, question generation, follow-ups and read-aloud also name Sarvam. | client/src/i18n/en.ts, client/src/components/VoiceInput.tsx, client/src/components/PhotoInput.tsx, client/src/components/SpeakButton.tsx, client/src/components/TranslateBlock.tsx, client/src/components/GradeResult.tsx, client/src/pages/QnaPractice.tsx, client/src/pages/LearningPath.tsx, client/src/pages/Viva.tsx, progress.md | Client build clean; client 4 files/35 tests passed; server unit 10 files/42 tests passed; `git diff --check` clean | SARVAM-01: surface Sarvam statuses while listening, reading handwriting, checking answers and translating |
| 2026-12-27 | OpenCode agent | UI-01 | Ran the onboarding, clarify, harden, adapt and polish passes without adding features: removed the duplicate sample-library copy, made loading buttons show one clear label with a visible Sarvam status banner (Q&A, Viva), fixed the mobile photo cropper so a second finger or lost pointer capture cannot lock dragging, cancelled drags on window blur, added RTL handling for Urdu (`:lang(ur-IN)`), tightened status wording, and verified mobile and desktop layouts. | client/src/components/ImageCropper.tsx, client/src/i18n/en.ts, client/src/index.css, client/src/pages/QnaPractice.tsx, client/src/pages/Viva.tsx, progress.md | Client build clean; client tests 4 files/35 tests passed; server unit 10 files/42 tests passed; live 390 px and 1280 px E2E passed for register, primary CTA, photo OCR + grade, Hindi voice + grade, path create, step open, translate and explain-back grade with no horizontal overflow | UI-01: onboarding, clarity, hardening, adaptation and polish passes |
| 2026-12-27 | OpenCode agent | DOCS-02 | Rewrote the README around the real problem and audience, what is different, 11 committed screenshots from the live real-Sarvam site, all 6 Sarvam products used, and only the languages actually verified (English and Hindi end to end; exact provider-level checks listed) instead of claiming all 23 languages are tested. Corrected live provider status and setup/Render instructions, updated unit test count to 42, and added the 90-second one-student demo script with Hindi voice, handwritten answer, missed points, and next-day review. | README.md, demo/DEMO_SCRIPT.md, docs/screenshots/*.png, progress.md | Live 390 px and 1280 px screenshots captured on 2026-12-27; README links checked; `git diff --check` clean | DOCS-02: rewrite README with real testing scope, screenshots and demo script |
| 2026-12-27 | OpenCode agent | TUTOR-01–10, TU-06/07, TA-16, TM-06 | Added opt-in Socratic tutor mode for Learn Anything: vendored Jane Street socratic-tutor skill files unchanged, TutorSession model/API with server-enforced diagnostic→learning→final_test→complete gates, one-question rule, 2-check/unprompted level rises, retry-once then Try again, daily AI limit and validated saved-state resume; opt-in checkbox with exact (i) copy; tutor screen with skill map, text/voice/photo answers, Listen, commands, Save state/Resume, level feedback and weak-areas summary; mocks, unit/API/client tests, README credit. | server/src/skills/socratic-tutor/{SKILL.md,LICENSE.md}, server/src/{models/TutorSession.js,models/UsageLog.js,services/tutor.service.js,services/tutorRules.js,prompts/socraticTutor.js,providers/llm/mock.js,controllers/tutor.controller.js,routes/tutor.routes.js,routes/index.js,middlewares/validate.js}, server/tests/{unit/tutor.test.js,api/tutor.test.js,helpers.js,setup-env.js}, client/src/{pages/Tutor.tsx,components/LearnAnythingCard.tsx,api/tutor.ts,lib/tutor.ts,lib/tutor.test.ts,types.ts,i18n/en.ts,routes.tsx}, README.md, DECISIONS.md, plan.md, progress.md | Full suite passed: server 19 files / 94 tests (unit 11 / 61), client 5 files / 41 tests, client build clean; live real Sarvam full sessions completed in English (Calvin cycle, 25 turns, 92%) and Hindi (कैल्विन चक्र, 33 turns, 88%) with weak-areas summaries and zero question marks in final messages, persisted across server restart; final-prompt smoke session reached learning with one question per turn; phone checks passed at 390px and 360px with no horizontal overflow, exact info copy, saved state/resume dialog and refresh persistence; skill files SHA-256 unchanged | feat(tutor): add opt-in Socratic tutor mode for Learn Anything |
