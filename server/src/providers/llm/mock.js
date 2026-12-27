import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES = path.resolve(__dirname, '../../../fixtures');
const quiz = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'quiz.json'), 'utf8'));
const qna = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'qna.json'), 'utf8'));

const TUTOR_SKILLS_EN = ['Core ideas', 'Key vocabulary', 'Applied examples', 'Common mistakes'];
const TUTOR_SKILLS_HI = ['मुख्य विचार', 'मुख्य शब्द', 'उदाहरण', 'सामान्य गलतियाँ'];

function mockTutorReply(prompt) {
  const stateMatch = prompt.match(/<STATE>\s*([\s\S]*?)\s*<\/STATE>/);
  let state = {};
  try {
    state = stateMatch ? JSON.parse(stateMatch[1]) : {};
  } catch {
    state = {};
  }
  const topic = String(state.topic ?? 'this topic')
    .replace(/[?？؟]/g, '')
    .trim() || 'this topic';
  const hi = state.language === 'hi-IN';
  const isStart = prompt.includes('Start the tutoring session now');
  const commandMatch = prompt.match(/<COMMAND>([^<]+)<\/COMMAND>/);
  const answerMatch = prompt.match(/<ANSWER>\s*([\s\S]*?)\s*<\/ANSWER>/);
  const answer = answerMatch ? answerMatch[1] : '';
  const storedSkills = Array.isArray(state.skills) && state.skills.length
    ? state.skills
    : (hi ? TUTOR_SKILLS_HI : TUTOR_SKILLS_EN).map((name) => ({ name, level: 0 }));

  if (isStart) {
    const names = hi ? TUTOR_SKILLS_HI : TUTOR_SKILLS_EN;
    const message = hi
      ? `चलिए एक छोटे निदान से शुरू करें। ${topic} के बारे में आप पहले से क्या जानते हैं?`
      : `Let's start with a quick diagnostic. What is one thing you already know about ${topic}?`;
    return {
      message,
      phase: 'diagnostic',
      skills: names.map((name) => ({ name, level: 0 })),
      focus: names[0],
    };
  }

  if (commandMatch) {
    const command = commandMatch[1].trim();
    const focus = storedSkills.some((s) => s.name === state.focus) ? state.focus : storedSkills[0].name;
    const phase = state.phase === 'complete' ? 'learning' : state.phase || 'diagnostic';
    let message;
    if (command === 'harder') {
      message = hi
        ? `थोड़ा कठिन: ${topic} को किसी नई स्थिति में कैसे लागू करेंगे?`
        : `Here is a harder question: how would you apply ${topic} in an unfamiliar case?`;
    } else if (command === 'easier') {
      message = hi
        ? `आइए आसान करें: ${topic} का एक बुनियादी विचार क्या है?`
        : `Let's make it simpler: can you name one basic idea about ${topic}?`;
    } else {
      message = hi
        ? `संक्षेप में, ${topic} का मुख्य विचार एक स्पष्ट उदाहरण से जुड़ता है। अब आप इसे एक वाक्य में कैसे समझाएंगे?`
        : `In short, ${topic} works by connecting its core idea to a clear example. Now, how would you explain it in one sentence?`;
    }
    return {
      message,
      phase,
      skills: storedSkills.map((s) => ({ name: s.name, level: s.level })),
      focus,
    };
  }

  const wrong = /wrong|idk|don't know|पता नहीं|गलत/i.test(answer);
  const currentPhase = state.phase || 'diagnostic';
  const diagnosticNext = Number(state.diagnosticAnswers ?? 0) + (currentPhase === 'diagnostic' ? 1 : 0);
  const finalNext = Number(state.finalTestAnswers ?? 0) + (currentPhase === 'final_test' ? 1 : 0);
  const allAtTarget = storedSkills.every((s) => s.level >= 4);

  let phase = currentPhase;
  if (currentPhase === 'diagnostic') {
    phase = diagnosticNext >= 3 ? 'learning' : 'diagnostic';
  } else if (currentPhase === 'learning') {
    phase = allAtTarget ? 'final_test' : 'learning';
  } else if (currentPhase === 'final_test') {
    phase = finalNext >= 2 ? 'complete' : 'final_test';
  }

  const skills = storedSkills.map((s) => ({
    name: s.name,
    level: wrong ? Math.max(0, s.level - 1) : Math.min(4, s.level + 1),
  }));

  let message;
  if (phase === 'complete') {
    const weakest = storedSkills.reduce((a, b) => (a.level <= b.level ? a : b), storedSkills[0]);
    message = hi
      ? `बहुत बढ़िया, आपने अंतिम परीक्षा उत्तीर्ण कर ली। अभी मजबूत करने योग्य क्षेत्र: ${weakest.name}।`
      : `Well done, you passed the final test. Weak areas to review: ${weakest.name}.`;
  } else if (phase === 'diagnostic') {
    message = wrong
      ? hi
        ? `अभी सही नहीं। ${topic} के बारे में एक और बुनियादी बात क्या है?`
        : `Not quite yet. What is another basic idea about ${topic}?`
      : hi
        ? `धन्यवाद। ${topic} के बारे में और क्या जानते हैं?`
        : `Thanks. What else do you know about ${topic}?`;
  } else if (phase === 'learning') {
    message = wrong
      ? hi
        ? `ठीक नहीं। इस विचार को और स्पष्ट करने के लिए आप क्या कहेंगे?`
        : `Not quite. What would make that idea clearer?`
      : hi
        ? `अच्छा। ${topic} में यह क्यों सही है?`
        : `Good. Why is that true in ${topic}?`;
  } else {
    message = wrong
      ? hi
        ? `अंतिम परीक्षा: ${topic} में किस विचार को दोहराना चाहिए?`
        : `Final test: which idea in ${topic} needs another look?`
      : hi
        ? `अंतिम परीक्षा: ${topic} को एक शुरुआती विद्यार्थी को कैसे समझाएंगे?`
        : `Final test: how would you explain ${topic} to a beginner?`;
  }

  const focus = storedSkills.some((s) => s.name === state.focus) ? state.focus : storedSkills[0].name;
  return { message, phase, skills, focus };
}

export function createMockLlm() {
  return {
    async generate({ prompt }) {
      const text = String(prompt ?? '');
      const usage = { prompt_tokens: 0, completion_tokens: 0 };
      if (text.includes('<STATE>') && text.includes('</STATE>')) {
        return { text: JSON.stringify(mockTutorReply(text)), usage };
      }
      if (text.includes('structured learning path of 5 to 7 steps')) {
        const topicMatch = text.match(/^Topic:\s*(.+)$/m);
        const topicLine = topicMatch ? topicMatch[1] : '';
        const isListenTap = /alphabet|letter|phonics|early.?reader|varnamala|akshara|वर्णमाला|अक्षर/i.test(topicLine);
        const fastChanging = /news|current affairs|latest|2025|2026|2027|stock|crypto|election|tax|budget|price|rate|version/i.test(topicLine);
        const steps = [
          { title: 'Core foundations', goal: 'Understand the essential building blocks of this topic.' },
          { title: 'Key patterns', goal: 'Recognise the most common rules and patterns.' },
          { title: 'Worked examples', goal: 'See how the idea applies in everyday situations.' },
          { title: 'Common mistakes', goal: 'Spot and avoid frequent errors.' },
          { title: 'Put it together', goal: 'Apply everything confidently on your own.' },
        ];
        return {
          text: JSON.stringify({
            mode: isListenTap ? 'listen_tap' : 'standard',
            fastChanging,
            steps,
          }),
          usage,
        };
      }
      if (text.includes('listen-and-tap early-reader step')) {
        return {
          text: JSON.stringify({
            lesson: 'Listen carefully to each sound and tap the matching letter below.',
            example: 'Sound "A" matches the letter A as in apple.',
            mcqs: [
              { question: 'Listen and tap the sound you hear.', spokenText: 'A', options: ['A', 'B', 'C', 'D'], correctIndex: 0, explanation: 'The spoken sound is A.' },
              { question: 'Listen and tap the sound you hear.', spokenText: 'B', options: ['A', 'B', 'C', 'D'], correctIndex: 1, explanation: 'The spoken sound is B.' },
              { question: 'Listen and tap the sound you hear.', spokenText: 'C', options: ['A', 'B', 'C', 'D'], correctIndex: 2, explanation: 'The spoken sound is C.' },
            ],
          }),
          usage,
        };
      }
      if (text.includes('bite-sized lesson step')) {
        return {
          text: JSON.stringify({
            lesson: 'This mock lesson introduces the core concept simply. Every idea rests on a clear foundation: first notice what problem it solves, then connect the main parts together. Practise recalling the key idea in your own words instead of just re-reading.',
            example: 'Think of a recipe: ingredients are your inputs, steps are the rule, and the finished dish is the result.',
            mcqs: [
              { question: 'What is the best first step when learning a new concept?', options: ['Notice the problem it solves', 'Skip to advanced exceptions', 'Memorise without meaning', 'Ignore examples'], correctIndex: 0, explanation: 'Understanding the problem gives context to the rule.' },
              { question: 'Which habit improves recall most?', options: ['Re-reading passively', 'Explaining in your own words', 'Skipping practice', 'Highlighting every line'], correctIndex: 1, explanation: 'Active recall strengthens memory.' },
              { question: 'In the recipe example, what are the steps?', options: ['The rule', 'The final dish', 'The kitchen', 'The timer'], correctIndex: 0, explanation: 'Steps define how inputs become the result.' },
            ],
            explainPrompt: 'In your own words, explain the core idea of this step and give one simple example.',
            benchmarkAnswer: 'To master a concept, first understand the problem it solves, then connect its main parts with an example, and practise active recall by explaining it in your own words.',
            keyPoints: [
              { text: 'Understand the problem the concept solves', weight: 2 },
              { text: 'Explain it in your own words using active recall', weight: 2 },
              { text: 'Include a simple example', weight: 1 },
            ],
          }),
          usage,
        };
      }
      if (text.includes('independent checkable statements')) {
        return { text: JSON.stringify([{ text: 'Mock point', weight: 1 }]), usage };
      }
      if (text.includes('encouraging, specific feedback')) {
        return { text: 'Good attempt. Review the missed points.', usage };
      }
      if (text.includes('viva examiner')) {
        return { text: 'Can you explain that point further?', usage };
      }
      if (text.includes('multiple-choice questions')) {
        const m = text.match(/create exactly (\d+) multiple-choice/);
        const count = m ? Number(m[1]) : 10;
        return { text: JSON.stringify(quiz.slice(0, count)), usage };
      }
      if (text.includes('open-ended short-answer questions')) {
        const m = text.match(/create exactly (\d+) open-ended/);
        const count = m ? Number(m[1]) : 5;
        return { text: JSON.stringify(qna.slice(0, count)), usage };
      }
      return { text: JSON.stringify(quiz.slice(0, 10)), usage };
    },
  };
}
