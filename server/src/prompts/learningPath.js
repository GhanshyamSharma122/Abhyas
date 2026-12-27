import { languageName } from './common.js';

const LEVEL_LABELS = {
  new: 'New (complete beginner)',
  some: 'Some knowledge (intermediate basics)',
  advanced: 'Advanced (deep mastery)',
};

export function levelLabel(level) {
  return LEVEL_LABELS[level] ?? LEVEL_LABELS.new;
}

export function buildPathOutlinePrompt({ topic, level, language }) {
  return `Create a structured learning path of 5 to 7 steps in ${languageName(language)}.
Topic: ${topic}
Learner level: ${levelLabel(level)}

Requirements:
1. Output only a valid JSON object, with no prose or markdown.
2. Shape:
{
  "mode": "standard" or "listen_tap",
  "fastChanging": true or false,
  "steps": [
    { "title": "short step title", "goal": "one clear sentence describing what the learner can do after this step" }
  ]
}
3. Use "mode": "listen_tap" ONLY for alphabet, letters, phonics, early-reader, or basic script-reading goals. Otherwise use "standard".
4. Set "fastChanging": true for topics whose facts change quickly (current affairs, news, recent tech/AI versions, laws, tax/budget rates, prices, elections, stocks, crypto). Otherwise false.
5. Include between 5 and 7 ordered steps, progressing from foundations to application.`;
}

export function buildPathStepPrompt({ topic, level, language, stepTitle, stepGoal, mode }) {
  if (mode === 'listen_tap') {
    return `Create one listen-and-tap early-reader step in ${languageName(language)}.
Learning goal: ${topic}
Learner level: ${levelLabel(level)}
Step: ${stepTitle} — ${stepGoal}

Requirements:
1. Output only a valid JSON object, with no prose or markdown.
2. Shape:
{
  "lesson": "short warm explanation under 120 words introducing the letters or sounds",
  "example": "one simple spoken example showing the sound or letter in use",
  "mcqs": [
    {
      "question": "Listen and tap the matching letter or sound",
      "spokenText": "the exact letter, syllable, or short word to read aloud",
      "options": ["option 1", "option 2", "option 3", "option 4"],
      "correctIndex": 0,
      "explanation": "one short sentence"
    }
  ]
}
3. Exactly 3 listen-and-tap questions with 4 distinct options each. Spread correctIndex across 0-3.
4. No prose outside JSON, no trailing commas.`;
  }

  return `Create one bite-sized lesson step in ${languageName(language)}.
Learning goal: ${topic}
Learner level: ${levelLabel(level)}
Step: ${stepTitle} — ${stepGoal}

Requirements:
1. Output only a valid JSON object, with no prose or markdown.
2. Shape:
{
  "lesson": "clear, friendly lesson strictly UNDER 200 words (aim for 120-180 words)",
  "example": "one concrete, memorable example",
  "mcqs": [
    {
      "question": "clear question testing this step",
      "options": ["option 1", "option 2", "option 3", "option 4"],
      "correctIndex": 0,
      "explanation": "1 short sentence explaining why"
    }
  ],
  "explainPrompt": "one short prompt asking the learner to explain the core idea in their own words",
  "benchmarkAnswer": "complete 2-4 sentence model explanation",
  "keyPoints": [
    { "text": "one checkable statement", "weight": 2 }
  ]
}
3. Exactly 3 MCQs with 4 distinct options each. Spread correctIndex across 0-3.
4. Include 2-4 keyPoints with weight 1, 2, or 3.
5. Keep lesson strictly under 200 words. No trailing commas.`;
}
