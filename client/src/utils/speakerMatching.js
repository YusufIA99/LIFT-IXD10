const VOICE_MATCH_THRESHOLD = 0.32;

export function normalizeParticipantSpeaker(speaker = 'Participant', attendeeCount = 1) {
  const match = speaker.match(/^Participant\s+(\d+)$/i);

  if (!match) {
    return speaker;
  }

  const participantNumber = Number.parseInt(match[1], 10);
  const cappedParticipantNumber = Math.min(participantNumber, attendeeCount);
  return `Participant ${cappedParticipantNumber}`;
}

function calculateFingerprintDistance(leftFingerprint, rightFingerprint) {
  if (!Array.isArray(leftFingerprint) || !Array.isArray(rightFingerprint)) {
    return Number.POSITIVE_INFINITY;
  }

  const length = Math.min(leftFingerprint.length, rightFingerprint.length);
  if (length === 0) {
    return Number.POSITIVE_INFINITY;
  }

  let sum = 0;
  for (let index = 0; index < length; index += 1) {
    const difference = leftFingerprint[index] - rightFingerprint[index];
    sum += difference * difference;
  }

  return Math.sqrt(sum / length);
}

function findMatchingVoiceProfile(fingerprint, voiceProfiles, usedSpeakers) {
  let bestMatch = null;

  voiceProfiles.forEach((profile, speaker) => {
    if (usedSpeakers.has(speaker)) {
      return;
    }

    const distance = calculateFingerprintDistance(fingerprint, profile.fingerprint);
    if (!bestMatch || distance < bestMatch.distance) {
      bestMatch = { speaker, distance };
    }
  });

  return bestMatch && bestMatch.distance <= VOICE_MATCH_THRESHOLD
    ? bestMatch.speaker
    : null;
}

function getNextParticipantSpeaker(voiceProfiles, nextSpeakerNumberRef, attendeeCount) {
  while (
    nextSpeakerNumberRef.current <= attendeeCount
    && voiceProfiles.has(`Participant ${nextSpeakerNumberRef.current}`)
  ) {
    nextSpeakerNumberRef.current += 1;
  }

  if (nextSpeakerNumberRef.current > attendeeCount) {
    return null;
  }

  const speaker = `Participant ${nextSpeakerNumberRef.current}`;
  nextSpeakerNumberRef.current += 1;
  return speaker;
}

function updateVoiceProfile(voiceProfiles, speaker, fingerprint) {
  if (!Array.isArray(fingerprint)) {
    return;
  }

  const existingProfile = voiceProfiles.get(speaker);
  if (!existingProfile) {
    voiceProfiles.set(speaker, { fingerprint, samples: 1 });
    return;
  }

  const nextSampleCount = existingProfile.samples + 1;
  const nextFingerprint = existingProfile.fingerprint.map((value, index) => (
    ((value * existingProfile.samples) + fingerprint[index]) / nextSampleCount
  ));

  voiceProfiles.set(speaker, {
    fingerprint: nextFingerprint,
    samples: nextSampleCount
  });
}

export function getStableParticipantSpeaker(segment, chunkSpeakerMap, voiceProfiles, usedSpeakers, nextSpeakerNumberRef, attendeeCount) {
  const rawSpeaker = segment.rawSpeaker || segment.speaker || 'Participant';

  if (chunkSpeakerMap.has(rawSpeaker)) {
    const speaker = chunkSpeakerMap.get(rawSpeaker);
    updateVoiceProfile(voiceProfiles, speaker, segment.voiceFingerprint);
    return speaker;
  }

  const matchedSpeaker = findMatchingVoiceProfile(segment.voiceFingerprint, voiceProfiles, usedSpeakers);
  const fallbackSpeaker = normalizeParticipantSpeaker(segment.speaker || 'Participant', attendeeCount);
  const speaker = matchedSpeaker
    || getNextParticipantSpeaker(voiceProfiles, nextSpeakerNumberRef, attendeeCount)
    || fallbackSpeaker;

  chunkSpeakerMap.set(rawSpeaker, speaker);
  usedSpeakers.add(speaker);
  updateVoiceProfile(voiceProfiles, speaker, segment.voiceFingerprint);

  return speaker;
}
