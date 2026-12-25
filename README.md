# Abhyas

Abhyas is a study application for Indian government exam aspirants and college students. It supports quiz practice, Q&A practice, mistakes, voice input, photo input, model answers, feedback audio, and viva mode.

The main branch supports English, Hindi, Bengali, Marathi, Tamil and Telugu content. The user interface remains English.

## Features

- Create quiz and Q&A sets from a topic, text, PDF, JSON, or manual questions.
- Play quizzes with shuffled questions, answer checks, explanations, saved sessions, results, and review.
- Practice Q&A answers with typed, voice, or photo input.
- Review covered points, missing points, feedback, model answers, and feedback audio.
- Practice mistakes with a resumable session.
- Use viva mode with one follow-up question for a missing point.
- Load English and Hindi sample sets without an AI request.
- View dashboard statistics, weak subjects, and recent activity.

## Requirements

- Node.js 22.
- npm 11 for lockfile work.
- Docker Desktop with Compose.
- A MongoDB service for local tests or local development.

## Local development

1. Copy `.env.example` to `.env`.
2. Set `JWT_SECRET` to a random value with at least 32 characters.
3. Start MongoDB.

   ```bash
   docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d mongo
   ```

4. Install the dependencies.

   ```bash
   npm ci
   ```

5. Start the server and the client.

   ```bash
   npm run dev
   ```

6. Open `http://localhost:5173`.

The default providers use fixed mock responses. You can use the application without a Sarvam key.

## Tests

The server tests use a disposable MongoDB database for each test file. Start MongoDB before you run the suite.

```bash
npm test
```

The suite currently covers 10 server test files with 50 tests and 4 client test files with 34 tests.

Run the PDF upload test alone.

```bash
cd server
npx vitest run tests/api/pdf.test.js
```

Build the client.

```bash
npm run build -w client
```

Build the Docker image.

```bash
docker compose build
```

## Live demo with Docker

```bash
docker compose -f docker-compose.yml -f docker-compose.mock.yml up --build -d
```

Open `http://localhost:8000`.

Check the service before sharing the link:

```bash
curl http://localhost:8000/api/v1/health
```

The response must contain `"status":"ok"` and `"db":"up"`. The compose override keeps every provider on `mock` and clears `SARVAM_API_KEY`, so it is safe for a host that has no Sarvam key.

Put HTTPS in front of port 8000 before you share the application on the public internet. Set `COOKIE_SECURE=true` only after the public URL uses HTTPS.

## Free public demo with Render and Atlas

Use Render Free for the Docker web service and MongoDB Atlas M0 for MongoDB. Render Free includes a public `onrender.com` URL and managed TLS. Render stops a free service after 15 minutes without traffic, so the first request after an idle period can take about one minute. Atlas M0 is free for small proof-of-concept applications.

Create the database first.

1. Create a MongoDB Atlas project.
2. Create an M0 free cluster.
3. Create a database user with a strong password.
4. Add the required network access rule.
5. Copy the Atlas connection string.

Create the web service next.

1. Open Render and select **New > Blueprint**.
2. Connect the GitHub repository `GhanshyamSharma122/Abhyas`.
3. Select the `main` branch.
4. Let Render read `render.yaml`.
5. Set `MONGO_URI` to the Atlas connection string.
6. Set `CORS_ORIGIN` to the HTTPS URL that Render gives the service, without a trailing slash.
7. Deploy the service.
8. Open `https://YOUR-SERVICE.onrender.com/api/v1/health`.
9. Confirm that the response contains `"status":"ok"` and `"db":"up"`.
10. Open the service root URL and register a fresh account.

The Render blueprint uses mock providers and an empty Sarvam key. This configuration does not spend Sarvam credits and does not place a key on the host. Ask for approval before changing the provider variables or adding `SARVAM_API_KEY` in Render.

Use these official guides:

- Render free services: <https://render.com/docs/free>
- Render Docker services: <https://render.com/docs/docker>
- Render environment variables: <https://render.com/docs/configure-environment-variables>
- Render health checks: <https://render.com/docs/health-checks>
- Atlas free cluster: <https://www.mongodb.com/docs/atlas/tutorial/deploy-free-tier-cluster/>

To stop the demo without removing persistent data:

```bash
docker compose -f docker-compose.yml -f docker-compose.mock.yml down
```

Warning: Do not run `docker compose down -v` against a demo that contains data. That command deletes the MongoDB and application volumes.

## Sarvam providers

Set the provider variables in `.env` when you want live Sarvam calls during local work.

```dotenv
LLM_PROVIDER=sarvam
DECISION_PROVIDER=prism
STT_PROVIDER=sarvam
OCR_PROVIDER=sarvam
TTS_PROVIDER=sarvam
SARVAM_API_KEY=your-key
```

Never commit `.env` or an API key. Ask for approval before you place a key on a deployment host.

## Sarvam products used

- LLM (`sarvam-105b`) for question generation and feedback
- Prism (`sarvam-prism`) for answer grading decisions
- Saaras (`saaras:v4`) for speech to text
- Document AI for photo and PDF OCR
- Bulbul (`bulbul:v4-flash`) for text to speech

Sarvam coverage changes by product. The current official documentation lists 23 languages for Saaras v4 and Sarvam Vision, 11 languages for Bulbul v4 Flash, and 10 Indian languages plus English for Sarvam 105B. Review the official language table before you add another language.

- Supported languages: <https://docs.sarvam.ai/api/getting-started/supported-languages>
- Model coverage: <https://docs.sarvam.ai/api/getting-started/models>

## Environment

The required variables are `MONGO_URI` and `JWT_SECRET`.

The provider variables select `mock`, `sarvam`, or `prism` where the application supports that value. `SARVAM_API_KEY` is required when a Sarvam provider runs.

## Limits

- Daily AI limit per user (`USER_DAILY_AI_LIMIT`, default 200)
- Upload sizes: PDF 10 MB, image 5 MB, audio 2 MB

## Demo checklist

1. Start the mock compose stack.
2. Open the health URL.
3. Confirm that the database is up.
4. Register a fresh account.
5. Load the sample sets from Settings.
6. Play the English sample quiz.
7. Play the Hindi sample quiz.
8. Practice a Q&A answer with typed input.
9. Open the model answer after grading.
10. Open Mistakes and start a practice session.
11. Refresh the page during the practice session.
12. Open the Viva screen from a Q&A set.

Test the mobile layout with a phone or a browser device emulator. Test voice input over HTTPS because browsers restrict microphone access on insecure public origins.

## Troubleshooting

If the client build fails inside Alpine, use the repository Dockerfile. The Dockerfile installs the Rollup, Lightning CSS, and Tailwind musl binaries that cross-platform `npm ci` can omit.

If the health endpoint returns a database error, inspect the service state.

```bash
docker compose ps
docker compose logs app
docker compose logs mongo
```

If a browser redirects to login after a 401 response, sign in again. The client clears cached protected data and preserves the original path.

If a live Sarvam request fails, check the key, the provider setting, the account balance, and the current Sarvam API status. The mock providers remain available for local development and demos.

## Public release

The public-release BYOK design remains documentation-only on this branch. Do not deploy it until Sarvam confirms that the encrypted per-user key design complies with its terms. The public release must not use an owner API key.
