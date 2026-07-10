import { openai } from '../config/openai.js';

export async function createSpeechAudio(input, voice = 'alloy') {
  const mp3Response = await openai.audio.speech.create({
    model: 'tts-1',
    voice,
    input
  });

  const buffer = Buffer.from(await mp3Response.arrayBuffer());

  return {
    audio: `data:audio/mpeg;base64,${buffer.toString('base64')}`,
    sizeKb: (buffer.length / 1024).toFixed(2)
  };
}
