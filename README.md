# Abhyas

A study web app for Indian government exam aspirants and college students, in Hindi and English.

## Setup

```bash
cp .env.example .env          # set JWT_SECRET (32+ characters)
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d mongo
npm ci
npm run dev                   # server :8000, client :5173 (Windows: run each -w script in its own terminal)
```

Open http://localhost:5173. Mock providers are the default, so no Sarvam key is needed to try the app.

## Tests

API tests use a disposable MongoDB in Docker and mock providers:

```bash
docker run -d --name abhyas-mongo -p 127.0.0.1:27017:27017 mongo:latest
npm test
```

Each test file creates its own database (`abhyas_test_*`) and drops it when done. Set `TEST_MONGO_URI` to use a different MongoDB.

## Live demo with Docker

```bash
docker compose -f docker-compose.yml -f docker-compose.mock.yml up --build -d
```

Open http://localhost:8000.

Check the service before sharing the link:

```bash
curl http://localhost:8000/api/v1/health
```

The response must contain `"status":"ok"` and `"db":"up"`. This compose override keeps every provider on `mock` and clears `SARVAM_API_KEY`, so it is safe for a host that has no Sarvam key. Put HTTPS in front of port 8000 with the deployment provider's managed certificate before sharing the link publicly. Do not enable `COOKIE_SECURE=true` until the public URL uses HTTPS.

To stop the demo without removing persistent data:

```bash
docker compose -f docker-compose.yml -f docker-compose.mock.yml down
```

Use `docker compose down -v` only when you intentionally want to delete the MongoDB and app volumes.

## Environment

See `.env.example`. Required: `MONGO_URI`, `JWT_SECRET`. `SARVAM_API_KEY` is required only when a provider is set to `sarvam`. Never commit `.env` or place a Sarvam key on a host without explicit approval.

## Sarvam products used

- LLM (`sarvam-105b`) for question generation and feedback
- Prism (`sarvam-prism`) for answer grading decisions
- Saaras (`saaras:v4`) for speech to text
- Document AI for photo and PDF OCR
- Bulbul (`bulbul:v4-flash`) for text to speech

## Limits

- Daily AI limit per user (`USER_DAILY_AI_LIMIT`, default 200)
- Upload sizes: PDF 10 MB, image 5 MB, audio 2 MB

## Demo checklist

1. Start the mock compose stack.
2. Open the health URL and confirm the database is up.
3. Register a fresh account.
4. Load sample sets from Settings.
5. Play the English and Hindi sample quizzes.
6. Practise a Q&A answer with typed input.
7. Open Mistakes and confirm the practice session resumes after a refresh.
8. Test the mobile layout from a phone or browser device emulator.

Sarvam language coverage changes by product. The official documentation currently lists Saaras v4 and Sarvam Vision with 23 languages, Bulbul v4 Flash with 11 languages, and Sarvam 105B with 10 Indian languages plus English. Verify the current provider docs before expanding the UI language list.
