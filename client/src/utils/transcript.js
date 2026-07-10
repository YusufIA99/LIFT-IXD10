export function countTeamTurns(entries) {
  return new Set(
    entries
      .filter((entry) => entry.type === 'team')
      .map((entry) => entry.teamTurnId || `${entry.timestamp}-${entry.speaker}-${entry.text}`)
  ).size;
}

export function formatTranscript(entries, separator = '\n') {
  return entries
    .map(entry => `[${entry.timestamp}] ${entry.speaker}: ${entry.text}`)
    .join(separator);
}

export function downloadTranscriptFile(entries) {
  const text = formatTranscript(entries, '\n\n');
  const blob = new Blob([text], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');

  anchor.href = url;
  anchor.download = `transcript_${Date.now()}.txt`;
  anchor.click();
  URL.revokeObjectURL(url);
}
