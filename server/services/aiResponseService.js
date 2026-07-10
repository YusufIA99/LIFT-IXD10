import { openai } from '../config/openai.js';
import { buildResponseMessages } from '../prompts/responsePrompt.js';
import { createSpeechAudio } from './speechService.js';

export async function createAiResponse({
  transcript,
  attendeeCount,
  contextText,
  replyLanguage,
  voice,
  pastAiResponses = []
}) {
  const messages = buildResponseMessages({
    transcript,
    attendeeCount,
    contextText,
    replyLanguage,
    pastAiResponses
  });

  console.log('Sending request to OpenAI...');
  console.log('Total prompt length:', messages.map((message) => message.content).join('\n').length);

  const completion = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    // Bumped from 0.7 to give the model more room to vary phrasing — combined
    // with the past-reply guardrails in the prompt, this cuts down on the
    // formulaic "opener -> recap -> invite missing voice -> closing question"
    // pattern showing up in every turn.
    temperature: 0.95,
    presence_penalty: 0.4,
    frequency_penalty: 0.4,
    messages
  });

  const reply = completion.choices[0].message.content.trim();
  console.log('AI response received');
  console.log('Response length:', reply.length);
  console.log('Response preview:', `${reply.substring(0, 100)}...`);

  let audio = '';
  let audioError = '';

  try {
    console.log('Generating text-to-speech...');
    const speech = await createSpeechAudio(reply, voice);
    audio = speech.audio;
    console.log('TTS generated successfully');
    console.log('Audio size:', speech.sizeKb, 'KB');
  } catch (error) {
    audioError = error?.message || 'Failed to generate speech audio';
    console.error('TTS generation failed:', error);
  }

  return {
    text: reply,
    audio,
    audioError
  };
}
