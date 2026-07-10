import { openai } from '../config/openai.js';
import {
  PARTICIPANT_INSIGHTS_SYSTEM_PROMPT,
  buildParticipantInsightsUserPrompt
} from '../prompts/participantInsightsPrompt.js';
import { parseJsonResponse } from '../utils/json.js';
import { buildParticipantTranscriptMap } from '../utils/transcript.js';

export async function createParticipantInsights(transcriptEntries = []) {
  const participantMap = buildParticipantTranscriptMap(transcriptEntries);

  if (participantMap.size === 0) {
    return [];
  }

  const participantSections = Array.from(participantMap.entries())
    .map(([speaker, utterances]) => `${speaker}:\n${utterances.map((text, index) => `${index + 1}. ${text}`).join('\n')}`)
    .join('\n\n');

  const completion = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    temperature: 0.2,
    messages: [
      {
        role: 'system',
        content: PARTICIPANT_INSIGHTS_SYSTEM_PROMPT
      },
      {
        role: 'user',
        content: buildParticipantInsightsUserPrompt(participantSections)
      }
    ]
  });

  const content = completion.choices[0]?.message?.content ?? '{"participants":[]}';
  const parsed = parseJsonResponse(content);
  return Array.isArray(parsed?.participants) ? parsed.participants : [];
}
