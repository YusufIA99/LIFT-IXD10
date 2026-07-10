export const AUTO_RESPONSE_DELAY_MS = 15000;
export const AI_RESPONSE_COOLDOWN_MS = 30000;
export const MIN_TEAM_MESSAGES_BETWEEN_AI_RESPONSES = 1;

export const VOICE_OPTIONS = [
  { id: 'alloy', name: 'Alloy' },
  { id: 'echo', name: 'Echo' },
  { id: 'fable', name: 'Fable' },
  { id: 'onyx', name: 'Onyx' }
];

export const VOICES = VOICE_OPTIONS.map((option) => option.id);

export const LANGUAGE_OPTIONS = [
  { value: 'en', label: 'English' },
  { value: 'da', label: 'Danish' }
];
