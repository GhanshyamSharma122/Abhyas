# progress.md — Abhyas build progress

Rules: `plan.md` §26. Status: `[ ]` not started · `[~]` in progress or unchecked · `[x]` built and check passed.

**Prompt for a new agent:** "Read plan.md §0 and §26, then progress.md and DECISIONS.md. Check them against the code, then continue from Next step."

## Current state

- Branch: `main`
- Working on: nothing
- Last verified: no app code recorded yet
- Blockers: none recorded
- Next step: check the repository for existing work, then start SET-00 (plan.md §0.1)

## Units

### Project setup (§4–7)
- [ ] SET-00 Git repository initialised and pushed to GitHub (§0.1)
- [ ] SET-01 Root package.json and workspaces
- [ ] SET-02 server/package.json with pinned versions and scripts
- [ ] SET-03 client/package.json with pinned versions and scripts
- [ ] SET-04 package-lock.json committed
- [ ] SET-05 .nvmrc, .gitignore, .dockerignore
- [ ] SET-06 .env.example
- [ ] SET-07 Dockerfile
- [ ] SET-08 docker-compose.yml
- [ ] SET-09 docker-compose.dev.yml
- [ ] SET-10 vite.config.ts with /api proxy
- [ ] SET-11 tsconfig.json
- [ ] SET-12 README.md
- [ ] SET-13 DECISIONS.md

### Server core (§8, §21)
- [ ] CORE-01 config/env.js validation
- [ ] CORE-02 config/logger.js with redaction
- [ ] CORE-03 config/db.js
- [ ] CORE-04 config/constants.js
- [ ] CORE-05 app.js middleware order, helmet, CORS, static client
- [ ] CORE-06 index.js startup and shutdown
- [ ] CORE-07 utils/AppError.js and respond.js
- [ ] CORE-08 middlewares/error.js and error codes
- [ ] CORE-09 middlewares/auth.js
- [ ] CORE-10 middlewares/validate.js
- [ ] CORE-11 middlewares/origin.js
- [ ] CORE-12 middlewares/rateLimit.js
- [ ] CORE-13 middlewares/dailyLimit.js
- [ ] CORE-14 middlewares/upload.js
- [ ] CORE-15 routes/index.js
- [ ] CORE-16 utils/json.js
- [ ] CORE-17 utils/sentences.js
- [ ] CORE-18 utils/chunk.js
- [ ] CORE-19 utils/hash.js
- [ ] CORE-20 utils/retry.js

### Data models and validation (§9–10)
- [ ] DATA-01 User model
- [ ] DATA-02 Quiz model
- [ ] DATA-03 QnASet model
- [ ] DATA-04 QuizAttempt model
- [ ] DATA-05 QnAAttempt model
- [ ] DATA-06 Mistake model
- [ ] DATA-07 Job model
- [ ] DATA-08 UsageLog model
- [ ] DATA-09 Indexes, toJSON transform, cascade deletes
- [ ] DATA-10 Joi: auth and settings schemas
- [ ] DATA-11 Joi: mcq, qa, createSet, patchSet, addQs
- [ ] DATA-12 Joi: attempts, mistakePatch, speech, listQuery

### API endpoints under /api/v1 (§11)
- [ ] API-01 POST /auth/register
- [ ] API-02 POST /auth/login
- [ ] API-03 POST /auth/logout
- [ ] API-04 GET /auth/me
- [ ] API-05 PATCH /auth/me
- [ ] API-06 GET /quizzes
- [ ] API-07 POST /quizzes
- [ ] API-08 GET /quizzes/:id
- [ ] API-09 PATCH /quizzes/:id
- [ ] API-10 DELETE /quizzes/:id
- [ ] API-11 POST /quizzes/:id/questions
- [ ] API-12 GET /quizzes/:id/attempts
- [ ] API-13 POST /quizzes/:id/attempts
- [ ] API-14 GET /qna-sets
- [ ] API-15 POST /qna-sets
- [ ] API-16 GET /qna-sets/:id
- [ ] API-17 PATCH /qna-sets/:id
- [ ] API-18 DELETE /qna-sets/:id
- [ ] API-19 POST /qna-sets/:id/questions
- [ ] API-20 GET /qna-sets/:id/attempts
- [ ] API-21 POST /qna-sets/:id/attempts
- [ ] API-22 POST /qna-sets/:id/follow-up (P1)
- [ ] API-23 POST /qna-sets/:id/follow-up/grade (P1)
- [ ] API-24 GET /mistakes
- [ ] API-25 PATCH /mistakes/:id
- [ ] API-26 DELETE /mistakes/:id
- [ ] API-27 POST /transcriptions
- [ ] API-28 POST /ocr-jobs
- [ ] API-29 GET /ocr-jobs/:id
- [ ] API-30 POST /speech (P1)
- [ ] API-31 GET /generation-jobs/:id
- [ ] API-32 GET /stats
- [ ] API-33 GET /health
- [ ] API-34 POST /samples

### Services, jobs, providers (§12–17)
- [ ] LOGIC-01 services/auth
- [ ] LOGIC-02 services/quiz
- [ ] LOGIC-03 services/qnaSet
- [ ] LOGIC-04 services/generation (batching, parsing, dedup)
- [ ] LOGIC-05 services/grading
- [ ] LOGIC-06 services/mistake
- [ ] LOGIC-07 services/stats
- [ ] LOGIC-08 services/usage and daily limit
- [ ] LOGIC-09 services/pdf with OCR fallback
- [ ] LOGIC-10 services/tts with cache (P1)
- [ ] LOGIC-11 services/sample
- [ ] LOGIC-12 Prompts: quiz, qna, keyPoints, feedback, followUp, decisionFallback
- [ ] LOGIC-13 providers/index.js
- [ ] LOGIC-14 LLM providers: mock, sarvam
- [ ] LOGIC-15 Decision providers: mock, llm, prism
- [ ] LOGIC-16 STT providers: mock, sarvam
- [ ] LOGIC-17 OCR providers: mock, sarvam
- [ ] LOGIC-18 TTS providers: mock, sarvam
- [ ] LOGIC-19 jobs: OCR and generation loops
- [ ] LOGIC-20 jobs: startup recovery, attempt limit, no duplicates
- [ ] LOGIC-21 jobs: temp file cleanup
- [ ] LOGIC-22 jobs: generate_quiz, generate_qna and ocr handlers
- [ ] LOGIC-23 Media checks: size, magic bytes, temp deletion
- [ ] LOGIC-24 Fixtures: quiz, qna, transcript, ocr, silence.wav
- [ ] LOGIC-25 Fixture: sample-sets.json

### Frontend foundation (§18, §20)
- [ ] FE-01 main.tsx, App.tsx, routes.tsx
- [ ] FE-02 index.css tokens, light and dark
- [ ] FE-03 i18n/en.ts
- [ ] FE-04 types.ts
- [ ] FE-05 api/http.ts and ApiError
- [ ] FE-06 api modules: auth, quizzes, qnaSets, mistakes, media, jobs, stats, samples
- [ ] FE-07 lib/shuffle
- [ ] FE-08 lib/storage (saved sessions)
- [ ] FE-09 lib/wav
- [ ] FE-10 lib/format
- [ ] FE-11 hooks/useAuth
- [ ] FE-12 hooks/useJob
- [ ] FE-13 hooks/useRecorder
- [ ] FE-14 hooks/useAudio

### Components
- [ ] UI-01 Button
- [ ] UI-02 Input
- [ ] UI-03 Textarea
- [ ] UI-04 Select
- [ ] UI-05 Card
- [ ] UI-06 Badge
- [ ] UI-07 Tabs
- [ ] UI-08 Modal
- [ ] UI-09 ConfirmDialog
- [ ] UI-10 Toast
- [ ] UI-11 Progress
- [ ] UI-12 Spinner
- [ ] UI-13 EmptyState
- [ ] UI-14 ErrorState
- [ ] UI-15 AppShell
- [ ] UI-16 Top navigation bar (640px and wider)
- [ ] UI-17 Bottom tab bar (below 640px): Home, Create, Mistakes, Settings
- [ ] UI-18 ProtectedRoute
- [ ] UI-19 SetCard
- [ ] UI-20 CreateSetForm
- [ ] UI-21 QuestionEditor
- [ ] UI-22 JobProgress
- [ ] UI-23 VoiceInput: Speak, Stop, timer, Retry
- [ ] UI-24 PhotoInput
- [ ] UI-25 ImageCropper: Use selected area, Use full image, Cancel
- [ ] UI-26 GradeResult
- [ ] UI-27 SpeakButton (P1)

### Screens and their buttons (§19, §25)
- [ ] PAGE-01 Register: fields, Sign up, login link
- [ ] PAGE-02 Login: fields, Log in, register link
- [ ] PAGE-03 Dashboard: greeting and four stat cards
- [ ] PAGE-04 Dashboard: New quiz, New Q&A set, Practise mistakes
- [ ] PAGE-05 Dashboard: tabs, search, subject groups, empty state
- [ ] PAGE-06 Dashboard: weak subjects and recent activity (P1)
- [ ] PAGE-07 Dashboard: Try sample sets
- [ ] PAGE-08 New set: common fields, Topic and Text tabs, Create
- [ ] PAGE-09 New set: PDF, JSON and Manual tabs
- [ ] PAGE-10 Quiz detail: Start quiz, Show answers
- [ ] PAGE-11 Quiz detail: Edit, Add harder questions, Delete
- [ ] PAGE-12 Quiz play: Previous, Check answer, Next, Pause, Finish
- [ ] PAGE-13 Quiz results: score, review, Retry
- [ ] PAGE-14 Q&A detail: list, Practise, Viva, Edit, Add more, Delete, History
- [ ] PAGE-15 Q&A practice: answer box, Speak, Photo, Submit answer
- [ ] PAGE-16 Q&A practice: result, Try again, Next, average
- [ ] PAGE-17 Q&A practice: Show model answer
- [ ] PAGE-18 Q&A practice: Listen to feedback (P1)
- [ ] PAGE-19 Viva mode (P1)
- [ ] PAGE-20 Mistakes: cards, Remove, Start practising, resume
- [ ] PAGE-21 Settings: form, Save, Log out, privacy text
- [ ] PAGE-22 Settings: Load sample sets
- [ ] PAGE-23 Not found page
- [ ] PAGE-24 Loading, error and 401 handling on all data screens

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
- [ ] TU-01 Batching table
- [ ] TU-02 Grading vectors
- [ ] TU-03 JSON repair and think-block removal
- [ ] TU-04 Hindi sentence split
- [ ] TU-05 Question hash equality

### API tests (§22.2)
- [ ] TA-01 1 register, duplicate, wrong password
- [ ] TA-02 2 no cookie
- [ ] TA-03 3 other user gets 404
- [ ] TA-04 4 unknown body key
- [ ] TA-05 5 topic quiz job
- [ ] TA-06 6 mistakes lifecycle
- [ ] TA-07 7 empty answer
- [ ] TA-08 8 cascade delete
- [ ] TA-09 9 wrong type and oversize
- [ ] TA-10 10 error shape
- [ ] TA-11 11 job recovery, no duplicates
- [ ] TA-12 12 temp cleanup
- [ ] TA-13 13 samples load and reload
- [ ] TA-14 14 simultaneous sample loads
- [ ] TA-15 15 edited sample kept, key hidden

### Manual checks
- [ ] TM-01 Fresh clone with mocks (§22.3)
- [ ] TM-02 Phone, Hindi and English, real providers
- [ ] TM-03 Data survives compose down and up
- [ ] TM-04 Try-it checks (§25.4)
- [ ] TM-05 Demo walkthrough (§22.4)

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
