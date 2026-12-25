export function createMockDecision() {
  return {
    async decide({ state, questions }) {
      const answers = {};
      const student = String(state?.student_answer ?? '').toLowerCase();
      for (const [id, q] of Object.entries(questions)) {
        if (id === 'contradiction') continue;
        const instructions = String(q?.instructions ?? '');
        const match = /this point: ([\s\S]*?)\? Accept/.exec(instructions);
        const pointText = match ? match[1] : instructions;
        const words = pointText
          .split(/\s+/)
          .map((w) => w.replace(/[^\p{L}\p{N}]/gu, ''))
          .filter((w) => [...w].length >= 4)
          .map((w) => w.toLowerCase());
        let probability = 0.1;
        if (words.length > 0) {
          const hits = words.filter((w) => student.includes(w)).length;
          probability = hits >= words.length / 2 ? 0.9 : 0.1;
        }
        answers[id] = probability;
      }
      answers.contradiction = student.includes('wrongwrong') ? 0.9 : 0.05;
      return { answers };
    },
  };
}
