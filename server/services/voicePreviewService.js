import { createSpeechAudio } from './speechService.js';

export async function createVoicePreview({ voice, previewText }) {
  const { audio } = await createSpeechAudio(previewText, voice);

  return {
    text: previewText,
    audio
  };
}
