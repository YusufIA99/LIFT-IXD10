export function estimateParticipationSummary(transcript = '', attendeeCount = 0) {
  const teamTurns = transcript
    .split('\n')
    .map(line => line.trim())
    .filter(line => /Participant \d+:|Team:/.test(line));

  const recentTeamTurns = teamTurns.slice(-10);
  const heardContributionCount = recentTeamTurns.length;
  const heardParticipants = Array.from(new Set(
    recentTeamTurns
      .map((line) => {
        const match = line.match(/\] ([^:]+):/);
        return match ? match[1].trim() : 'Team';
      })
      .filter((speaker) => speaker !== 'AI')
  ));
  const hasNamedParticipants = heardParticipants.some((speaker) => /^Participant \d+$/.test(speaker));
  const estimatedPerspectiveCount = hasNamedParticipants
    ? heardParticipants.length
    : Math.min(Math.max(heardContributionCount, 1), Math.max(attendeeCount, 1));

  return {
    attendeeCount,
    heardContributionCount,
    heardParticipants,
    hasNamedParticipants,
    estimatedPerspectiveCount,
    lowParticipation: attendeeCount > 1 && estimatedPerspectiveCount < attendeeCount
  };
}

export function splitTranscriptSections(transcript = '', recentLineCount = 18) {
  const lines = transcript
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const recentLines = lines.slice(-recentLineCount);
  const earlierLines = lines.slice(0, Math.max(0, lines.length - recentLineCount));

  return {
    recentTranscript: recentLines.join('\n'),
    earlierTranscript: earlierLines.join('\n'),
    hasEarlierContext: earlierLines.length > 0
  };
}

export function buildParticipantTranscriptMap(transcriptEntries = []) {
  return transcriptEntries
    .filter((entry) => entry?.type === 'team' && entry?.speaker && entry?.text)
    .reduce((accumulator, entry) => {
      if (!accumulator.has(entry.speaker)) {
        accumulator.set(entry.speaker, []);
      }

      accumulator.get(entry.speaker).push(entry.text.trim());
      return accumulator;
    }, new Map());
}

export function buildDiarizedSegments(transcriptionSegments = [], attendeeCount = 1) {
  const speakerLabelMap = new Map();
  let nextParticipantNumber = 1;

  return transcriptionSegments
    .filter(segment => segment?.text?.trim())
    .map((segment) => {
      const rawSpeaker = segment.speaker || 'A';

      if (!speakerLabelMap.has(rawSpeaker)) {
        const participantNumber = Math.min(nextParticipantNumber, attendeeCount);
        speakerLabelMap.set(rawSpeaker, `Participant ${participantNumber}`);
        nextParticipantNumber += 1;
      }

      return {
        speaker: speakerLabelMap.get(rawSpeaker),
        rawSpeaker,
        start: segment.start,
        end: segment.end,
        text: segment.text.trim()
      };
    });
}
