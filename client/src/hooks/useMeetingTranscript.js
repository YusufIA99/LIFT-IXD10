import { useCallback, useRef, useState } from 'react';
import { getStableParticipantSpeaker } from '../utils/speakerMatching';

export function useMeetingTranscript(attendeeCount) {
  const [transcript, setTranscript] = useState([]);
  const transcriptRef = useRef([]);
  const teamTurnSequenceRef = useRef(0);
  const voiceProfilesRef = useRef(new Map());
  const nextSpeakerNumberRef = useRef(1);

  const syncTranscriptRef = useCallback((entries) => {
    transcriptRef.current = entries;
  }, []);

  const addToTranscript = useCallback((payload) => {
    const timestamp = new Date().toLocaleTimeString();
    const teamTurnId = `team-turn-${teamTurnSequenceRef.current + 1}`;
    teamTurnSequenceRef.current += 1;

    if (Array.isArray(payload) && payload.length > 0) {
      const chunkSpeakerMap = new Map();
      const usedSpeakers = new Set();
      const entries = payload.map((segment) => ({
        timestamp,
        speaker: getStableParticipantSpeaker(
          segment,
          chunkSpeakerMap,
          voiceProfilesRef.current,
          usedSpeakers,
          nextSpeakerNumberRef,
          attendeeCount
        ),
        text: segment.text,
        type: 'team',
        teamTurnId
      }));

      const nextEntries = [...transcriptRef.current, ...entries];
      transcriptRef.current = nextEntries;
      setTranscript(nextEntries);
      return;
    }

    if (typeof payload === 'string' && payload.trim()) {
      const entry = {
        timestamp,
        speaker: 'Participant',
        text: payload,
        type: 'team',
        teamTurnId
      };

      const nextEntries = [...transcriptRef.current, entry];
      transcriptRef.current = nextEntries;
      setTranscript(nextEntries);
    }
  }, [attendeeCount]);

  const addAiEntry = useCallback((text) => {
    const aiEntry = {
      timestamp: new Date().toLocaleTimeString(),
      speaker: 'AI',
      text,
      type: 'ai'
    };

    const nextEntries = [...transcriptRef.current, aiEntry];
    transcriptRef.current = nextEntries;
    setTranscript(nextEntries);
  }, []);

  const resetTranscript = useCallback(() => {
    teamTurnSequenceRef.current = 0;
    voiceProfilesRef.current = new Map();
    nextSpeakerNumberRef.current = 1;
    transcriptRef.current = [];
    setTranscript([]);
  }, []);

  return {
    transcript,
    transcriptRef,
    addToTranscript,
    addAiEntry,
    resetTranscript,
    syncTranscriptRef
  };
}
