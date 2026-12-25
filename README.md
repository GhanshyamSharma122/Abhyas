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

## Production

```bash
docker compose up --build
```

Open http://localhost:8000.

## Environment

See `.env.example`. Required: `MONGO_URI`, `JWT_SECRET`. `SARVAM_API_KEY` is required only when a provider is set to `sarvam`.

## Sarvam products used

- LLM (`sarvam-105b`) for question generation and feedback
- Prism (`sarvam-prism`) for answer grading decisions
- Saaras (`saaras:v4`) for speech to text
- Document AI for photo and PDF OCR
- Bulbul (`bulbul:v4-flash`) for text to speech

## Limits

- Daily AI limit per user (`USER_DAILY_AI_LIMIT`, default 200)
- Upload sizes: PDF 10 MB, image 5 MB, audio 2 MB
