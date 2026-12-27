export function createMockTranslate() {
  return {
    async translate({ text, targetLanguage }) {
      return { text: `[${targetLanguage}] ${text}` };
    },
  };
}
