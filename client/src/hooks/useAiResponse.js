import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AI_RESPONSE_COOLDOWN_MS,
  AUTO_RESPONSE_DELAY_MS,
  MIN_TEAM_MESSAGES_BETWEEN_AI_RESPONSES
} from '../constants/meeting';
import { countTeamTurns, formatTranscript } from '../utils/transcript';

export function useAiResponse({
  attendeeCount,
  contextFile,
  isAiSpeaking,
  language,
  transcript,
  transcriptRef,
  voice,
  addAiEntry
}) {
  const [aiResponse, setAiResponse] = useState('');
  const [audioSrc, setAudioSrc] = useState('');
  const [aiResponses, setAiResponses] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [responseError, setResponseError] = useState('');
  const [audioError, setAudioError] = useState('');
  const [autoRespond] = useState(true);
  const responseTimerRef = useRef(null);
  const pendingResponseRef = useRef(false);
  const lastRespondedTeamCountRef = useRef(0);
  const aiCooldownUntilRef = useRef(0);
  const latestResponseHasAudioRef = useRef(false);
  // Snapshot of past replies kept in a ref so triggerAIResponse can read the
  // freshest list without aiResponses landing in its dependency array (which
  // would tear down the scheduled-response timer on every reply).
  const aiResponsesRef = useRef([]);
  aiResponsesRef.current = aiResponses;

  const clearScheduledResponse = useCallback(() => {
    if (responseTimerRef.current) {
      clearTimeout(responseTimerRef.current);
      responseTimerRef.current = null;
    }
  }, []);

  // Called when VAD detects a participant resuming speech. We drop the pending
  // timer but leave pendingResponseRef alone so the next transcribed turn (if
  // it actually completes) can re-schedule cleanly.
  const cancelPendingAutoResponse = useCallback(() => {
    if (responseTimerRef.current) {
      clearTimeout(responseTimerRef.current);
      responseTimerRef.current = null;
    }
  }, []);

  const triggerAIResponse = useCallback(async ({ force = false } = {}) => {
    const currentTranscript = transcriptRef.current;
    if (currentTranscript.length === 0) return;
    if (isLoading || isAiSpeaking) {
      pendingResponseRef.current = true;
      return;
    }

    const currentTeamTurnCount = countTeamTurns(currentTranscript);
    if (!force && currentTeamTurnCount <= lastRespondedTeamCountRef.current) {
      pendingResponseRef.current = false;
      return;
    }

    if (!force && Date.now() < aiCooldownUntilRef.current) {
      pendingResponseRef.current = true;
      return;
    }

    if (!force && currentTeamTurnCount - lastRespondedTeamCountRef.current < MIN_TEAM_MESSAGES_BETWEEN_AI_RESPONSES) {
      pendingResponseRef.current = true;
      return;
    }

    clearScheduledResponse();
    pendingResponseRef.current = false;
    setIsLoading(true);
    setResponseError('');
    setAudioError('');

    const formData = new FormData();
    formData.append('transcript', formatTranscript(currentTranscript));
    formData.append('voice', voice);
    formData.append('language', language);
    formData.append('attendeeCount', String(attendeeCount));

    // Send the last few LIFT contributions so the server can ask the model to
    // vary its structure and avoid repeating opening / closing phrases.
    const recentReplies = aiResponsesRef.current.slice(0, 3).map((entry) => entry.text);
    if (recentReplies.length > 0) {
      formData.append('pastAiResponses', JSON.stringify(recentReplies));
    }

    if (contextFile) {
      formData.append('contextFile', contextFile);
    }

    try {
      const response = await fetch('http://localhost:3001/api/respond', {
        method: 'POST',
        body: formData
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Failed to create AI response');
      }

      if (data.text) {
        const nextResponse = {
          id: `${Date.now()}-${currentTeamTurnCount}`,
          timestamp: new Date().toLocaleTimeString(),
          text: data.text,
          audio: data.audio || '',
          audioError: data.audioError || ''
        };

        lastRespondedTeamCountRef.current = currentTeamTurnCount;
        latestResponseHasAudioRef.current = Boolean(data.audio);
        if (!data.audio) {
          aiCooldownUntilRef.current = Date.now() + AI_RESPONSE_COOLDOWN_MS;
        }
        setAiResponse(data.text);
        setAudioSrc(data.audio);
        setAiResponses((previousResponses) => [nextResponse, ...previousResponses]);
        setAudioError(data.audioError || '');
        addAiEntry(data.text);
      }
    } catch (error) {
      console.error('Error getting AI response:', error);
      setResponseError(error.message);
    } finally {
      setIsLoading(false);
    }
  }, [
    addAiEntry,
    attendeeCount,
    clearScheduledResponse,
    contextFile,
    isAiSpeaking,
    isLoading,
    language,
    transcriptRef,
    voice
  ]);

  const scheduleAIResponse = useCallback(() => {
    clearScheduledResponse();

    if (!autoRespond) {
      return;
    }

    const currentTeamTurnCount = countTeamTurns(transcriptRef.current);
    if (currentTeamTurnCount === 0 || currentTeamTurnCount <= lastRespondedTeamCountRef.current) {
      pendingResponseRef.current = false;
      return;
    }

    pendingResponseRef.current = true;

    if (isLoading || isAiSpeaking) {
      return;
    }

    responseTimerRef.current = setTimeout(() => {
      triggerAIResponse();
    }, Math.max(AUTO_RESPONSE_DELAY_MS, aiCooldownUntilRef.current - Date.now(), 0));
  }, [autoRespond, clearScheduledResponse, isAiSpeaking, isLoading, transcriptRef, triggerAIResponse]);

  useEffect(() => {
    const currentTeamTurnCount = countTeamTurns(transcript);

    if (!autoRespond) {
      clearScheduledResponse();
      return;
    }

    if (currentTeamTurnCount > lastRespondedTeamCountRef.current) {
      scheduleAIResponse();
      return;
    }

    pendingResponseRef.current = false;
    clearScheduledResponse();
  }, [autoRespond, clearScheduledResponse, scheduleAIResponse, transcript]);

  useEffect(() => {
    if (!isLoading && !isAiSpeaking && pendingResponseRef.current) {
      scheduleAIResponse();
      return;
    }

    if (isLoading || isAiSpeaking) {
      clearScheduledResponse();
    }
  }, [clearScheduledResponse, isAiSpeaking, isLoading, scheduleAIResponse]);

  useEffect(() => (
    () => {
      clearScheduledResponse();
    }
  ), [clearScheduledResponse]);

  const clearAiPlayback = useCallback(() => {
    setAiResponse('');
    setAudioSrc('');
    setResponseError('');
    setAudioError('');
  }, []);

  const markAiPlaybackComplete = useCallback(() => {
    if (latestResponseHasAudioRef.current) {
      aiCooldownUntilRef.current = Date.now() + AI_RESPONSE_COOLDOWN_MS;
      latestResponseHasAudioRef.current = false;
    }
  }, []);

  const resetAiResponse = useCallback(() => {
    clearScheduledResponse();
    pendingResponseRef.current = false;
    lastRespondedTeamCountRef.current = 0;
    aiCooldownUntilRef.current = 0;
    latestResponseHasAudioRef.current = false;
    setAiResponse('');
    setAudioSrc('');
    setAiResponses([]);
    setResponseError('');
    setAudioError('');
    setIsLoading(false);
  }, [clearScheduledResponse]);

  return {
    aiResponse,
    aiResponses,
    audioSrc,
    isLoading,
    responseError,
    audioError,
    requestAiResponse: triggerAIResponse,
    cancelPendingAutoResponse,
    clearAiPlayback,
    markAiPlaybackComplete,
    resetAiResponse
  };
}
