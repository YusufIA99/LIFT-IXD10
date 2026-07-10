import { SYSTEM_BEHAVIOR } from './systemBehavior.js';
import { estimateParticipationSummary, splitTranscriptSections } from '../utils/transcript.js';

// Heuristic for "did the model already invite missing voices last time?".
// Matches the kind of phrasing the model defaults to in both supported
// languages; we use it to rotate the inclusion call-out so it doesn't show
// up in every single reply.
const INCLUSION_PHRASES = [
  /haven['’]?t heard from/i,
  /hear from .*(yet|so far)/i,
  /missing perspective/i,
  /quieter (members|voices)/i,
  /invite .*(to share|to weigh in|to contribute)/i,
  /what do you think,?\s+[A-ZÆØÅ]/,
  /tredje deltager/i,
  /ikke hørt fra/i,
  /vi har ikke hørt/i,
  /manglende perspektiv/i,
  /invitere .*(til at|med)/i
];

function recentlyInvitedMissingVoices(pastResponses = []) {
  if (!pastResponses.length) return false;
  const lastReply = pastResponses[0] || '';
  return INCLUSION_PHRASES.some((pattern) => pattern.test(lastReply));
}

// Light-touch rotation: mention missing voices at most every 3rd AI turn,
// and never two turns in a row. With no prior turns we still allow it (the
// first call-out is fine), but suppress when we just made one.
function shouldMentionMissingVoices({ lowParticipation, pastResponses }) {
  if (!lowParticipation) return false;
  if (pastResponses.length === 0) return true;
  if (recentlyInvitedMissingVoices(pastResponses)) return false;
  // After we've had at least one prior turn that didn't mention it,
  // we're free to bring it back up if participation is still low.
  return true;
}

export function buildResponseMessages({
  transcript = '',
  attendeeCount,
  contextText = '',
  replyLanguage,
  pastAiResponses = []
}) {
  const { recentTranscript, earlierTranscript, hasEarlierContext } = splitTranscriptSections(transcript);
  const participation = estimateParticipationSummary(transcript, attendeeCount);
  const mentionMissingVoices = shouldMentionMissingVoices({
    lowParticipation: participation.lowParticipation,
    pastResponses: pastAiResponses
  });

  let userInput = `Most recent discussion (highest priority):\n${recentTranscript || transcript}\n\n`;

  if (contextText) {
    userInput += `Context file contents:\n${contextText}\n\n`;
  }

  if (hasEarlierContext) {
    userInput += `Earlier discussion for background only:\n${earlierTranscript}\n\n`;
  }

  userInput += 'Meeting setup:\n';
  userInput += `- Expected attendees: ${participation.attendeeCount}\n`;
  userInput += `- Recent contribution segments heard: ${participation.heardContributionCount}\n`;
  userInput += `- Distinct participants heard so far: ${participation.hasNamedParticipants ? participation.heardParticipants.join(', ') : 'not explicitly labeled'}\n`;
  userInput += `- Estimated perspectives heard so far: ${participation.estimatedPerspectiveCount}\n`;
  userInput += `- Participation may be low relative to attendees: ${participation.lowParticipation ? 'yes' : 'no'}\n\n`;

  if (pastAiResponses.length > 0) {
    userInput += 'Your previous contributions in this meeting (most recent first):\n';
    pastAiResponses.forEach((reply, index) => {
      userInput += `[${index + 1}] ${reply}\n\n`;
    });
    userInput += 'Variety rules for this turn:\n';
    userInput += '- Do NOT reuse the opening phrase, recap structure, or closing question from any prior turn.\n';
    userInput += '- Vary the type of contribution. Pick ONE of: (a) a short open question, (b) a fresh angle or counterpoint, (c) connecting two ideas already shared, (d) a brief reflection. Do not do all of them in the same reply.\n';
    userInput += '- Keep it short. One concise paragraph, not a multi-beat speech.\n\n';
  } else {
    userInput += 'Style for this turn:\n';
    userInput += '- Keep it short. One concise paragraph.\n';
    userInput += '- Pick ONE move: a short open question, a fresh angle, connecting two ideas, or a brief reflection.\n\n';
  }

  if (mentionMissingVoices) {
    if (participation.hasNamedParticipants) {
      userInput += `Participation note: only ${participation.estimatedPerspectiveCount} of ${participation.attendeeCount} participants have spoken recently. You MAY (but do not have to) gently and briefly invite broader input — phrase it differently than any prior turn and do not name a specific person unless it follows naturally.\n\n`;
    } else {
      userInput += 'Participation note: it sounds like fewer perspectives have been heard than there are attendees. You MAY briefly invite broader input — phrase it cautiously and differently than any prior turn.\n\n';
    }
  } else if (participation.lowParticipation) {
    userInput += 'Participation note: do NOT invite missing voices this turn — it was already mentioned recently. Focus on the substance of what was just said.\n\n';
  }

  userInput += 'Base your response primarily on the most recent discussion. Use earlier discussion only as background context.\n';
  userInput += 'If the topic has changed, respond to the new topic rather than returning to an older one.\n';
  userInput += 'Avoid formulaic openings like "It sounds like…", "Det lyder som om…", or starting with a recap of the room. Get to the point.\n\n';
  userInput += `Please contribute now. Reply entirely in ${replyLanguage}.`;

  return [
    { role: 'system', content: `${SYSTEM_BEHAVIOR}\n\nAlways reply entirely in ${replyLanguage}.` },
    { role: 'user', content: userInput }
  ];
}
