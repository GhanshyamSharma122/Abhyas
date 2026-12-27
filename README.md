# Abhyas (अभ्यास): answer in your own words, in your own language

Abhyas is a study practice app for Indian government exam aspirants and college students. Most practice apps only check multiple-choice answers. Abhyas also grades **written, spoken and handwritten answers** against key points, and shows what you covered and what you missed.

Built with six Sarvam AI products for the Sarvam Year-End Hackathon.

- **Live demo:** https://abhyas-ftm7.onrender.com/
- **Demo video:** `demo/abhyas-demo.mp4`

## Indian languages

Questions, answers and feedback can be in any of these, plus English. The menus and buttons are in English.

| Language | Script | Code |
|---|---|---|
| English (India) | English | `en-IN` |
| Hindi | हिंदी | `hi-IN` |
| Bengali | বাংলা | `bn-IN` |
| Gujarati | ગુજરાતી | `gu-IN` |
| Kannada | ಕನ್ನಡ | `kn-IN` |
| Malayalam | മലയാളം | `ml-IN` |
| Marathi | मराठी | `mr-IN` |
| Odia | ଓଡ଼ିଆ | `od-IN` |
| Punjabi | ਪੰਜਾਬੀ | `pa-IN` |
| Tamil | தமிழ் | `ta-IN` |
| Telugu | తెలుగు | `te-IN` |
| Assamese | অসমীয়া | `as-IN` |
| Urdu | اردو | `ur-IN` |
| Nepali | नेपाली | `ne-IN` |
| Konkani | कोंकणी | `kok-IN` |
| Kashmiri | कश्मीरी | `ks-IN` |
| Sindhi | सिन्धी | `sd-IN` |
| Sanskrit | संस्कृतम् | `sa-IN` |
| Santali | संताली | `sat-IN` |
| Manipuri | মৈতৈলোন্ | `mni-IN` |
| Bodo | बड़ो | `brx-IN` |
| Maithili | मैथिली | `mai-IN` |
| Dogri | डोगरी | `doi-IN` |

Choose the language when you create a set, or set your default in **Settings**.

The language list follows Sarvam's supported-language reference. Saaras speech-to-text and Sarvam Translate (`sarvam-translate:v1`) support all 23 listed languages (including Nepali). Bulbul v4 Flash (`bulbul:v4-flash`) read-aloud supports 11 languages: English, Hindi, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil and Telugu — the Listen button is automatically hidden for unsupported languages such as Nepali.

## What you can do

1. **Learn Anything:** enter a topic or goal, level (`New`, `Some knowledge`, `Advanced`) and language to create a saved 5 to 7 step learning path. Each step generates only when opened, with a short lesson (<200 words), one example, Listen button (where supported), 3 quick-check questions, and "Explain it back" by voice, text or photo graded with Prism (6/10 completes the step). Alphabet and early-reader goals switch to listen-and-tap questions only.
2. **Read in another language:** translate lessons and grading feedback inline using Sarvam Translate (`sarvam-translate:v1`, up to 2,000 characters per request).
3. **Today's 5 minutes:** a Home card showing up to 3 due mistakes or missed points (spaced review after 1, 3 and 7 days), your next learning-path step and your daily streak.
4. **Create** quizzes and Q&A sets from a topic, your notes, a PDF, JSON or by hand.
5. **Practise** quizzes with explanations, saved sessions and review.
6. **Answer** questions by typing, speaking or photographing your handwriting.
7. **Get a score** with covered points, missing points, feedback and a model answer.
8. **Listen** to feedback, or take a **viva** with a follow-up on what you missed.
9. **Revisit mistakes** and track weak subjects.

## Sarvam AI products used

| Product | Model | What it does here | Code |
|---|---|---|---|
| Chat LLM | `sarvam-105b` | Writes questions, learning paths, lessons, key points and feedback | `server/src/providers/llm/sarvam.js` |
| Prism | `sarvam-prism` | Decides which key points an answer or explanation covers | `server/src/providers/decision/prism.js` |
| Saaras | `saaras:v4` | Turns spoken answers into text | `server/src/providers/stt/sarvam.js` |
| Document AI | Parse | Reads handwriting photos and scanned PDFs | `server/src/providers/ocr/sarvam.js` |
| Bulbul | `bulbul:v4-flash` | Reads questions, lessons and feedback aloud (11 languages) | `server/src/providers/tts/sarvam.js` |
| Sarvam Translate | `sarvam-translate:v1` | Translates lessons and feedback across all 23 languages | `server/src/providers/translate/sarvam.js` |

## Try it in two minutes

1. Register a new account.
2. Open **Settings** and load the sample sets.
3. Play the Hindi sample quiz.
4. Open a sample Q&A set, answer one question and submit it.
5. Read the covered and missing points, then open the model answer.

## Quick start (Docker)

To try Abhyas without installing anything, open the [live demo](https://abhyas-ftm7.onrender.com/). It runs on a free server, so the first visit can take about a minute.

To run it yourself, you need Git and Docker with Compose.

```bash
git clone https://github.com/GhanshyamSharma122/Abhyas.git
cd Abhyas
cp .env.example .env
```

Open `.env` and set `JWT_SECRET` to a random string of at least 32 characters. Then run:

```bash
docker compose up --build
```

Open http://localhost:8000.

The app starts in **mock mode**: AI replies are fixed examples, so no API key is needed. To use real AI, follow the next section.

## Use real Sarvam AI

Set these in `.env`, then restart the app:

```dotenv
LLM_PROVIDER=sarvam
DECISION_PROVIDER=prism
STT_PROVIDER=sarvam
OCR_PROVIDER=sarvam
TTS_PROVIDER=sarvam
TRANSLATE_PROVIDER=sarvam
SARVAM_API_KEY=your-key
```

Never commit `.env` or an API key.

## Local development

You need Node.js 22 and Docker (for MongoDB).

```bash
cp .env.example .env        # then set JWT_SECRET
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d mongo
npm ci
npm run dev
```

Open http://localhost:5173.

## Tests

With MongoDB running:

```bash
npm test                    # server and client tests
npm run build -w client     # production build
```

## Tech stack

React, TypeScript, Vite and Tailwind CSS on the front end. Node.js, Express and MongoDB on the back end. Docker for deployment.

```text
Browser (React) → Express API → MongoDB
                       ↓
     Sarvam: 105B · Prism · Saaras · Document AI · Bulbul · Translate
```

Long tasks, such as question generation and photo reading, run as background jobs.

## Deploy

`render.yaml` deploys the Docker image to Render, with MongoDB Atlas as the database.

1. Create a free Atlas cluster and copy its connection string.
2. In Render, choose **New > Blueprint** and select this repository.
3. Set `MONGO_URI` to the connection string and `CORS_ORIGIN` to the service URL, without a trailing slash.
4. Check `/api/v1/health` for `"status":"ok"` and `"db":"up"`.

The blueprint uses mock providers. For real AI, change the provider variables and add `SARVAM_API_KEY` in Render's settings. A free Render service sleeps when idle, so the first visit can take about a minute.

## Limits

- 200 AI actions per user per day by default (`USER_DAILY_AI_LIMIT`)
- Uploads: PDF 10 MB, image 5 MB, audio 2 MB
- Voice input needs `localhost` or HTTPS

AI-generated questions and grades can be wrong. Verify important facts.
