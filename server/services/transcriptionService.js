import fs from 'fs/promises';
import { openai } from '../config/openai.js';
import { buildDiarizedSegments } from '../utils/transcript.js';

export async function transcribeAudioFile({ audioFile, languageConfig, attendeeCount }) {
  const transcription = await openai.audio.transcriptions.create({
    file: await fs.readFile(audioFile.path).then(buffer => (
      new File([buffer], audioFile.originalname)
    )),
    model: 'gpt-4o-transcribe-diarize',
    language: languageConfig.transcription,
    response_format: 'diarized_json',
    chunking_strategy: 'auto'
  });

  const segments = Array.isArray(transcription.segments)
    ? buildDiarizedSegments(transcription.segments, attendeeCount)
    : [];

  return {
    text: transcription.text,
    segments
  };
}
