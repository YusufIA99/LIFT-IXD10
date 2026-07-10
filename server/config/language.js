export const LANGUAGE_CONFIG = {
  en: {
    label: 'English',
    transcription: 'en',
    previewText: 'Hi, I am LIFT, your Listening and Inclusion Facilitation Tool. This is how I sound in English.'
  },
  da: {
    label: 'Danish',
    transcription: 'da',
    previewText: 'Hej, jeg er LIFT, jeres vaerktoj til lytning og inkluderende facilitering. Saadan lyder jeg paa dansk.'
  }
};

export function getLanguageConfig(language) {
  return LANGUAGE_CONFIG[language] ? LANGUAGE_CONFIG[language] : LANGUAGE_CONFIG.en;
}

export function getLanguageKey(language) {
  return LANGUAGE_CONFIG[language] ? language : 'en';
}
