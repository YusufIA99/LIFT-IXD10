export const PARTICIPANT_INSIGHTS_SYSTEM_PROMPT = 'You summarize participant contributions from meeting logs. Return valid JSON only. Write every bullet in English, even if the logs are in Danish. Base every bullet strictly on the provided logs, paraphrase instead of quoting, avoid mentioning participation levels, and keep each bullet short and specific.';

export function buildParticipantInsightsUserPrompt(participantSections) {
  return `Create 2 to 3 concise English bullet points for each participant based only on their meeting logs.\n\nReturn JSON with this shape:\n{"participants":[{"speaker":"Participant 1","bullets":["...","..."]}]}\n\nLogs:\n${participantSections}`;
}
