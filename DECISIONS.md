# Decisions

Choices made where `plan.md` left room, with reasons (plan.md §0 rules 4–5, §26).

| Date | Area | Decision | Reason |
|---|---|---|---|
| 2026-12-25 | Tooling | Host has Node v24.12.0; code targets Node 22 as pinned (`engines`/Docker). npm 11.21.3 used for install. | Only Node 24 is installed on this machine; Docker image and engines pin Node 22. |
| 2026-12-25 | Health | `GET /api/v1/health` returns the normal JSON envelope (`data: {status, db}`); 503 uses the error envelope. | §8.2 says every JSON success uses the envelope. |
| 2026-12-25 | Validation | `:id` route params are not Joi-validated; services return 404 `NOT_FOUND` for malformed ObjectIds. | §8.3 says an invalid ObjectId is 404, not 422. |
| 2026-12-25 | Tests | Rate limiters are bypassed when `NODE_ENV=test`; `LOG_LEVEL` is forced to silent in tests. | API tests make many auth requests from one IP; limits are checked manually. |
| 2026-12-25 | Rate limit | AI limiter is mounted on create-set, add-questions, attempts, transcripts, OCR, speech, follow-ups; keyed by user id (after auth). | §21: AI routes 20 requests / min / user. |
| 2026-12-25 | Models | Shared schema helpers live in `server/src/models/shared.js`; prompt shared helpers live in `server/src/prompts/common.js`; provider error helpers in `server/src/providers/errors.js`. | §3 layer rules; small shared helpers avoid duplication. |
| 2026-12-25 | Jobs | Generation payload carries `kind`, `append`, `setId`, source fields, `avoid` and optional `tempFile`. `append` jobs fail with `NOT_FOUND` if the set was deleted while queued. | Prevents a queued append job from recreating a deleted set. |
| 2026-12-25 | Seeding | Sample quiz options are stored exactly as the fixture lists them (not shuffled). Live generated quiz options are shuffled. | §25.3 says use the fixture exactly. |
| 2026-12-25 | Speech | TTS speaker is chosen by language (`hi-IN` → `SARVAM_TTS_SPEAKER_HI`, else `SARVAM_TTS_SPEAKER_EN`). | §14.5 and §7 speaker variables. |
| 2026-12-25 | Tests / MongoDB | API tests connect to a MongoDB container started with Docker (`docker run -d --name abhyas-mongo -p 127.0.0.1:27017:27017 mongo:latest`). Each test file uses its own `abhyas_test_<pid>_<n>` database and drops it afterwards. `mongodb-memory-server` was removed from `server/package.json`. | The in-memory server wanted to download a ~590 MB mongod binary on this machine; the user asked to use Docker for MongoDB and delete local downloads. Same API tests, real MongoDB 8.2. |
| 2026-12-25 | API shape | Question and key-point subdocuments in API responses use `id` (not `_id`) and include timestamps. Mistakes and attempts also expose `id`. | §9: shared `toJSON` transform renames `_id` to `id` in subdocuments; all schemas use timestamps. |
