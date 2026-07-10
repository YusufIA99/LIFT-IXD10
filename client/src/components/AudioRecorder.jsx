import { useEffect, useMemo, useRef, useState } from 'react';

// Volume detection is RMS over the analyser's time-domain buffer, normalised
// around 128. The MIN_THRESHOLD is the floor — even in dead silence we don't
// go below this to avoid spurious "speech detected" from sensor noise. The
// runtime threshold is `max(MIN_THRESHOLD, noiseFloor * THRESHOLD_MULTIPLIER)`.
const MIN_VOLUME_THRESHOLD = 6;
const THRESHOLD_MULTIPLIER = 2.2;
// 20s of continuous silence ends a speech segment. Real conversations have
// long thinking pauses and the previous 12s window kept cutting people off
// mid-thought, which then triggered a (premature) auto-response.
const CONVERSATION_END_SILENCE_MS = 20000;
const MIN_CONVERSATION_AUDIO_MS = 3000;
const MIN_AUDIO_SIZE_BYTES = 2048;
const MIN_FINGERPRINT_SECONDS = 0.25;
const MAX_FINGERPRINT_SAMPLES = 48000;
const PARTICIPANT_COLORS = ['#E63946', '#F58220', '#F58220', '#F5C39A', '#8B5CF6', '#2F8F4F', '#1B6CD8', '#C4385A'];
// Calibrate the ambient noise floor for the first second of mic stream
// before we start trusting the threshold. Uses an EMA over quiet samples.
const NOISE_CALIBRATION_MS = 1000;
const NOISE_FLOOR_ALPHA = 0.08;

function getParticipantNumber(speaker = '') {
  const match = speaker.match(/(?:participant|p)\s*(\d+)/i);
  return match ? Number.parseInt(match[1], 10) : 1;
}

function buildSpeakingActivity(transcript = [], attendeeCount = 1) {
  const participants = Array.from({ length: attendeeCount }, (_, index) => ({
    number: index + 1,
    label: `P${index + 1}`,
    words: 0,
    percentage: 0,
    color: PARTICIPANT_COLORS[index % PARTICIPANT_COLORS.length],
    isRecent: false
  }));

  const teamEntries = transcript.filter((entry) => entry.type === 'team');

  teamEntries.forEach((entry) => {
    const participantNumber = Math.min(Math.max(getParticipantNumber(entry.speaker), 1), attendeeCount);
    const participant = participants[participantNumber - 1];
    participant.words += entry.text?.trim().split(/\s+/).filter(Boolean).length || 0;
  });

  const totalWords = participants.reduce((sum, participant) => sum + participant.words, 0);
  const mostRecentTeamEntry = teamEntries.at(-1);
  const recentParticipantNumber = mostRecentTeamEntry
    ? Math.min(Math.max(getParticipantNumber(mostRecentTeamEntry.speaker), 1), attendeeCount)
    : null;

  return participants.map((participant) => ({
    ...participant,
    percentage: totalWords > 0 ? (participant.words / totalWords) * 100 : 0,
    isRecent: participant.number === recentParticipantNumber
  }));
}

function calculateRms(samples) {
  if (samples.length === 0) return 0;

  let sum = 0;
  for (let index = 0; index < samples.length; index += 1) {
    sum += samples[index] * samples[index];
  }

  return Math.sqrt(sum / samples.length);
}

function calculateZeroCrossingRate(samples) {
  if (samples.length < 2) return 0;

  let crossings = 0;
  let previous = samples[0];

  for (let index = 1; index < samples.length; index += 1) {
    const current = samples[index];
    if ((previous < 0 && current >= 0) || (previous >= 0 && current < 0)) {
      crossings += 1;
    }
    previous = current;
  }

  return crossings / samples.length;
}

function estimatePitch(samples, sampleRate) {
  if (samples.length < sampleRate * MIN_FINGERPRINT_SECONDS) {
    return { pitch: 0, clarity: 0 };
  }

  const minLag = Math.floor(sampleRate / 400);
  const maxLag = Math.floor(sampleRate / 80);
  let bestLag = 0;
  let bestCorrelation = 0;

  for (let lag = minLag; lag <= maxLag; lag += 1) {
    let correlation = 0;
    let energy = 0;

    for (let index = 0; index < samples.length - lag; index += 2) {
      correlation += samples[index] * samples[index + lag];
      energy += samples[index] * samples[index];
    }

    const normalizedCorrelation = energy > 0 ? correlation / energy : 0;
    if (normalizedCorrelation > bestCorrelation) {
      bestCorrelation = normalizedCorrelation;
      bestLag = lag;
    }
  }

  return {
    pitch: bestLag > 0 ? sampleRate / bestLag : 0,
    clarity: Math.max(0, Math.min(bestCorrelation, 1))
  };
}

function buildVoiceFingerprint(samples, sampleRate) {
  const rms = calculateRms(samples);
  if (rms < 0.005) {
    return null;
  }

  const zeroCrossingRate = calculateZeroCrossingRate(samples);
  const { pitch, clarity } = estimatePitch(samples, sampleRate);

  return [
    Math.min(rms * 20, 1),
    Math.min(zeroCrossingRate * 30, 1),
    Math.min(pitch / 350, 1),
    clarity
  ];
}

async function addVoiceFingerprints(blob, segments) {
  if (!Array.isArray(segments) || segments.length === 0) {
    return segments;
  }

  const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextCtor) {
    return segments;
  }

  let decodeContext;

  try {
    decodeContext = new AudioContextCtor();
    const audioBuffer = await decodeContext.decodeAudioData(await blob.arrayBuffer());
    const channelData = audioBuffer.getChannelData(0);
    const sampleRate = audioBuffer.sampleRate;

    return segments.map((segment) => {
      const startSample = Math.max(0, Math.floor((segment.start || 0) * sampleRate));
      const endSample = Math.min(
        channelData.length,
        Math.ceil((segment.end || audioBuffer.duration) * sampleRate)
      );
      const segmentLength = endSample - startSample;

      if (segmentLength < sampleRate * MIN_FINGERPRINT_SECONDS) {
        return segment;
      }

      const windowLength = Math.min(segmentLength, MAX_FINGERPRINT_SAMPLES);
      const windowStart = startSample + Math.floor((segmentLength - windowLength) / 2);
      const samples = channelData.subarray(windowStart, windowStart + windowLength);

      return {
        ...segment,
        voiceFingerprint: buildVoiceFingerprint(samples, sampleRate)
      };
    });
  } catch (error) {
    console.warn('Could not create voice fingerprints for this audio chunk:', error);
    return segments;
  } finally {
    decodeContext?.close?.().catch((error) => {
      console.warn('Error closing fingerprint audio context', error);
    });
  }
}

function MicIcon() {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 2a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z" />
      <path d="M19 10v1a7 7 0 0 1-14 0v-1" />
      <path d="M12 18v4" />
      <path d="M8 22h8" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

function PauseGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="6" y="5" width="4" height="14" rx="1" />
      <rect x="14" y="5" width="4" height="14" rx="1" />
    </svg>
  );
}

function PlayGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

function SpeakerIcon() {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5L6 9H2v6h4l5 4V5z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      <path d="M19 5a9 9 0 0 1 0 14" />
    </svg>
  );
}

function ActivityBadgeIcon({ stage }) {
  if (stage === 'initial') {
    return (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 12h.01" />
        <path d="M12 12h.01" />
        <path d="M18 12h.01" />
      </svg>
    );
  }

  if (stage === 'high') {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M13.2 2.4c.5 2.6-.2 4.3-1.5 5.7-.8.9-1.2 1.6-1.2 2.6 0 1 .7 1.8 1.8 1.8 1.5 0 2.5-1.3 2.5-3.2 2.4 1.7 3.8 3.8 3.8 6.4 0 3.8-2.9 6.3-6.6 6.3s-6.6-2.5-6.6-6.2c0-2.8 1.5-5 3.6-7.1 1.6-1.6 2.9-3.1 4.2-6.3Z" />
      </svg>
    );
  }

  if (stage === 'steady') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 13c2.2-4 4.3-4 6.5 0s4.3 4 6.5 0 3.9-4 5 0" />
      </svg>
    );
  }

  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 5.5h16v10.5H8.7L4 19.5z" />
      <path d="M8 10.5h.01" />
      <path d="M12 10.5h.01" />
      <path d="M16 10.5h.01" />
    </svg>
  );
}

function ThinkingDots() {
  return (
    <span className="thinking-dots" aria-label="Thinking">
      <span /><span /><span />
    </span>
  );
}

export default function AudioRecorder({
  onTranscription,
  onPauseForResponse,
  onSpeechStart,
  isSuspended = false,
  isAiResponseLoading = false,
  language = 'en',
  attendeeCount = 3,
  transcript = []
}) {
  const [isListening, setIsListening] = useState(false);
  const [isRecordingConversation, setIsRecordingConversation] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const sourceRef = useRef(null);
  const animationFrameRef = useRef(null);
  const chunksRef = useRef([]);
  const silenceStartedAtRef = useRef(null);
  const recordingStartedAtRef = useRef(null);
  const isSpeechDetectedRef = useRef(false);
  const isMountedRef = useRef(true);
  const isSuspendedRef = useRef(isSuspended);
  const cleanupAfterStopRef = useRef(false);
  const requestResponseAfterStopRef = useRef(false);
  const onSpeechStartRef = useRef(onSpeechStart);
  const noiseFloorRef = useRef(0);
  const calibrationStartedAtRef = useRef(null);

  // Keep the ref pointing at the latest callback so the long-lived monitor
  // loop doesn't fire against a stale closure.
  onSpeechStartRef.current = onSpeechStart;
  const copy = language === 'da'
    ? {
        liveCapture: 'Live optagelse',
        listeningHeadline: 'LIFT lytter',
        preparingHeadline: 'LIFT forbereder et svar',
        speakingHeadline: 'LIFT taler',
        pausedHeadline: 'Sat på pause',
        listeningSubhead: 'Tal naturligt. Tryk på cirklen for at få LIFT til at svare nu.',
        pausedSubhead: 'Optagelsen er sat på pause. Tryk på cirklen for at fortsætte.',
        pause: 'Pause',
        resume: 'Fortsæt',
        listening: 'Lytter',
        thinking: 'Forbereder',
        speaking: 'Taler',
        paused: 'Pause',
        orbListeningLabel: 'Få LIFT til at svare',
        orbResumeLabel: 'Fortsæt lytning',
        reviewingTranscript: 'Gennemgår samtalen',
        spottingSilences: 'Finder tavshed',
        draftingResponse: 'Forbereder svar',
        stepListening: 'Lytter til rummet',
        stepPreparing: 'Forbereder et svar',
        stepSpeaking: 'Svarer tilbage',
        room: 'Deltagere',
        stageInitial: 'Klar til at starte',
        stageHigh: 'Har fyldt meget',
        stageSteady: 'Er aktivt med',
        stageQuiet: 'Mangler mere plads'
      }
    : {
        liveCapture: 'Live capture',
        listeningHeadline: 'LIFT is listening',
        preparingHeadline: 'LIFT is preparing a response',
        speakingHeadline: 'LIFT is speaking',
        pausedHeadline: 'Paused',
        listeningSubhead: 'Speak naturally. Tap the orb to nudge LIFT to speak now.',
        pausedSubhead: 'Capture is paused. Tap the orb to resume.',
        pause: 'Pause',
        resume: 'Resume',
        listening: 'Listening',
        thinking: 'Thinking',
        speaking: 'Speaking',
        paused: 'Paused',
        orbListeningLabel: 'Nudge LIFT to respond',
        orbResumeLabel: 'Resume listening',
        reviewingTranscript: 'Reviewing transcript',
        spottingSilences: 'Spotting silences',
        draftingResponse: 'Drafting response',
        stepListening: 'Listening to the room',
        stepPreparing: 'Preparing a response',
        stepSpeaking: 'Speaking back',
        room: 'Participants',
        stageInitial: 'Ready to start',
        stageHigh: 'Has spoken a lot',
        stageSteady: 'Actively contributing',
        stageQuiet: 'Could use more space'
      };

  const speakingActivity = useMemo(
    () => buildSpeakingActivity(transcript, attendeeCount),
    [attendeeCount, transcript]
  );
  const hasSpeakingActivity = speakingActivity.some((participant) => participant.words > 0);

  const stopMonitoring = () => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
  };

  const cleanupAudioResources = () => {
    stopMonitoring();

    if (sourceRef.current) {
      try {
        sourceRef.current.disconnect();
      } catch (error) {
        console.warn('Error disconnecting audio source', error);
      }
      sourceRef.current = null;
    }

    if (audioContextRef.current) {
      audioContextRef.current.close().catch((error) => {
        console.warn('Error closing audio context', error);
      });
      audioContextRef.current = null;
    }

    analyserRef.current = null;
  };

  const cleanupStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    mediaRecorderRef.current = null;
    chunksRef.current = [];
    silenceStartedAtRef.current = null;
    recordingStartedAtRef.current = null;
    isSpeechDetectedRef.current = false;
    setIsListening(false);
    setIsRecordingConversation(false);
    cleanupAudioResources();
  };

  const transcribeAudio = async (blob) => {
    if (blob.size < MIN_AUDIO_SIZE_BYTES) {
      return false;
    }

    setIsProcessing(true);
    const formData = new FormData();
    formData.append('audio', blob, 'recording.webm');
    formData.append('language', language);
    formData.append('attendeeCount', String(attendeeCount));

    try {
      const response = await fetch('http://localhost:3001/api/transcribe', {
        method: 'POST',
        body: formData
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Failed to transcribe audio');
      }

      const text = data.text?.trim();
      const segments = Array.isArray(data.segments)
        ? data.segments.filter((segment) => segment?.text?.trim())
        : [];

      if (segments.length > 0) {
        const segmentsWithFingerprints = await addVoiceFingerprints(blob, segments);
        onTranscription?.(segmentsWithFingerprints);
        return true;
      } else if (text) {
        onTranscription?.(text);
        return true;
      }

      return false;
    } catch (error) {
      console.error('Transcription error:', error);
      alert(error.message || 'Failed to transcribe audio');
      return false;
    } finally {
      if (isMountedRef.current) {
        setIsProcessing(false);
      }
    }
  };

  const finishSpeechSegment = () => {
    const recorder = mediaRecorderRef.current;

    if (!recorder || recorder.state !== 'recording') {
      return;
    }

    recorder.stop();
    setIsRecordingConversation(false);
    isSpeechDetectedRef.current = false;
    silenceStartedAtRef.current = null;
    recordingStartedAtRef.current = null;
  };

  const monitorVolume = () => {
    const analyser = analyserRef.current;
    const recorder = mediaRecorderRef.current;

    if (!analyser || !recorder || isSuspendedRef.current) {
      return;
    }

    const dataArray = new Uint8Array(analyser.fftSize);
    calibrationStartedAtRef.current = Date.now();
    noiseFloorRef.current = 0;

    const tick = () => {
      if (!analyserRef.current || !mediaRecorderRef.current || isSuspendedRef.current) {
        return;
      }

      analyser.getByteTimeDomainData(dataArray);

      let sum = 0;
      for (let i = 0; i < dataArray.length; i += 1) {
        const normalized = dataArray[i] - 128;
        sum += normalized * normalized;
      }

      const volume = Math.sqrt(sum / dataArray.length);
      const now = Date.now();
      const calibrating =
        calibrationStartedAtRef.current !== null
        && now - calibrationStartedAtRef.current < NOISE_CALIBRATION_MS;
      // Track the ambient noise floor any time we're not in active speech.
      // EMA gives us a smooth estimate without being hijacked by a single loud
      // sample, and we always raise it instantly if a quiet sample is higher
      // than current — so a noisier room doesn't keep firing false starts.
      if (!isSpeechDetectedRef.current) {
        noiseFloorRef.current = noiseFloorRef.current === 0
          ? volume
          : noiseFloorRef.current * (1 - NOISE_FLOOR_ALPHA) + volume * NOISE_FLOOR_ALPHA;
      }
      const threshold = Math.max(MIN_VOLUME_THRESHOLD, noiseFloorRef.current * THRESHOLD_MULTIPLIER);

      if (calibrating) {
        // Don't start a recording while we're still figuring out the noise floor.
        animationFrameRef.current = requestAnimationFrame(tick);
        return;
      }

      if (volume > threshold) {
        silenceStartedAtRef.current = null;

        if (!isSpeechDetectedRef.current && mediaRecorderRef.current?.state === 'inactive') {
          chunksRef.current = [];
          mediaRecorderRef.current.start();
          isSpeechDetectedRef.current = true;
          recordingStartedAtRef.current = now;
          setIsRecordingConversation(true);
          // Tell the parent so it can cancel any auto-response timer that
          // was scheduled after the *previous* segment closed — the same
          // speaker may have just resumed mid-thought.
          onSpeechStartRef.current?.();
        }
      } else if (isSpeechDetectedRef.current) {
        if (!silenceStartedAtRef.current) {
          silenceStartedAtRef.current = now;
        } else if (
          now - silenceStartedAtRef.current >= CONVERSATION_END_SILENCE_MS
          && now - recordingStartedAtRef.current >= MIN_CONVERSATION_AUDIO_MS
        ) {
          finishSpeechSegment();
        }
      }

      animationFrameRef.current = requestAnimationFrame(tick);
    };

    animationFrameRef.current = requestAnimationFrame(tick);
  };

  const initializeRecorder = async () => {
    if (streamRef.current || isSuspendedRef.current) {
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });

      if (isSuspendedRef.current || !isMountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      const audioContext = new AudioContextCtor();
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 2048;

      const source = audioContext.createMediaStreamSource(stream);
      source.connect(analyser);

      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        chunksRef.current = [];
        let didTranscribe = false;

        if (!isSuspendedRef.current) {
          didTranscribe = await transcribeAudio(blob);
        }

        if (requestResponseAfterStopRef.current && didTranscribe) {
          onPauseForResponse?.();
        }

        requestResponseAfterStopRef.current = false;

        if (cleanupAfterStopRef.current) {
          cleanupAfterStopRef.current = false;
          cleanupStream();
        }
      };

      streamRef.current = stream;
      mediaRecorderRef.current = recorder;
      audioContextRef.current = audioContext;
      analyserRef.current = analyser;
      sourceRef.current = source;
      setIsListening(true);
      monitorVolume();
    } catch (error) {
      console.error('Error starting recording:', error);
      alert('Could not access microphone');
    }
  };

  const stopListening = ({ discardPendingAudio = false, requestResponse = false } = {}) => {
    stopMonitoring();

    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state === 'recording') {
      if (discardPendingAudio) {
        recorder.onstop = null;
        recorder.stop();
        cleanupStream();
        return;
      }

      requestResponseAfterStopRef.current = requestResponse;
      cleanupAfterStopRef.current = true;
      recorder.stop();
      setIsRecordingConversation(false);
      return;
    }

    cleanupStream();

    if (requestResponse) {
      onPauseForResponse?.();
    }
  };

  const toggleListening = async () => {
    if (isListening || streamRef.current) {
      stopListening({ requestResponse: true });
      return;
    }

    await initializeRecorder();
  };

  useEffect(() => {
    isMountedRef.current = true;
    initializeRecorder();

    return () => {
      isMountedRef.current = false;
      stopListening({ discardPendingAudio: true });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    isSuspendedRef.current = isSuspended;

    if (isSuspended) {
      stopListening({ discardPendingAudio: true });
      return;
    }

    initializeRecorder();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSuspended]);

  const isPreparing = isProcessing || isAiResponseLoading;
  const micState = isSuspended
    ? 'speaking'
    : isPreparing
      ? 'preparing'
      : isListening
        ? 'listening'
        : 'idle';

  const isActive = micState !== 'idle';
  const stepIndex = micState === 'listening' ? 1 : micState === 'preparing' ? 2 : micState === 'speaking' ? 3 : 0;

  const headline = micState === 'listening'
    ? copy.listeningHeadline
    : micState === 'preparing'
      ? copy.preparingHeadline
      : micState === 'speaking'
        ? copy.speakingHeadline
        : copy.pausedHeadline;

  // Only show the subhead when it carries an explicit instruction. Listening
  // ("tap the orb to nudge LIFT") and paused ("tap the orb to resume") tell
  // the user what to do; preparing / speaking just describe state and add
  // visual noise, so we omit them.
  const subhead = micState === 'listening'
    ? copy.listeningSubhead
    : micState === 'idle'
      ? copy.pausedSubhead
      : '';

  const orbLabel = micState === 'listening'
    ? copy.listening
    : micState === 'preparing'
      ? copy.thinking
      : micState === 'speaking'
        ? copy.speaking
        : copy.paused;

  const isOrbDisabled = micState === 'preparing' || micState === 'speaking';

  return (
    <div className="card listening-card">
      <div className="meeting-header">
        <div>
          <div className="card-title">
            <span className="num" style={{ background: isActive ? 'var(--red)' : 'var(--ink-4)' }}>•</span> {copy.liveCapture}
          </div>
          <div className="card-title" style={{ display: 'none' }}>
            <span className="num" style={{ background: isActive ? 'var(--red)' : 'var(--ink-4)' }}>•</span> Live capture
          </div>
          <h2>{headline}</h2>
          {subhead ? (
            <p className="subhead" style={{ marginBottom: 0 }}>{subhead}</p>
          ) : null}
        </div>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={toggleListening}
          disabled={isPreparing}
        >
          {isListening || isRecordingConversation ? (
            <>
              <PauseGlyph /> {copy.pause}
            </>
          ) : (
            <>
              <PlayGlyph /> {copy.resume}
            </>
          )}
        </button>
      </div>

      <div className="listening-mic-wrap">
        <div className={`mic-orb mic-${micState}`}>
          <button
            type="button"
            className="mic-button"
            onClick={toggleListening}
            disabled={isOrbDisabled}
            aria-label={micState === 'listening' ? copy.orbListeningLabel : copy.orbResumeLabel}
          >
            {micState === 'idle' && <PlayIcon />}
            {micState === 'listening' && <MicIcon />}
            {micState === 'preparing' && <ThinkingDots />}
            {micState === 'speaking' && <SpeakerIcon />}
          </button>
        </div>
      </div>

      {micState === 'listening' && (
        <div className="waveform" aria-hidden="true">
          {[14, 22, 10, 28, 18, 24, 12, 30, 16, 22, 14, 26, 12, 20, 16].map((h, i) => (
            <span key={i} className="bar" style={{ animationDelay: `${i * 60}ms`, height: h }} />
          ))}
        </div>
      )}

      {micState === 'preparing' && (
        <div className="prepare-strip" aria-hidden="true">
          <span className="prepare-pill">{copy.reviewingTranscript}</span>
          <span className="prepare-pill">{copy.spottingSilences}</span>
          <span className="prepare-pill">{copy.draftingResponse}</span>
        </div>
      )}

      <div className="mic-status">
        <div className="label" style={{ color: isActive ? 'var(--red)' : 'var(--ink-4)' }}>
          {orbLabel}
        </div>
      </div>

      <div className="steps-row">
        <div className={`step-pill ${isActive && stepIndex === 1 ? 'active' : ''}`}>
          <span className="step-num">1</span> {copy.stepListening}
        </div>
        <div className={`step-pill ${isActive && stepIndex === 2 ? 'active' : ''}`}>
          <span className="step-num">2</span> {copy.stepPreparing}
        </div>
        <div className={`step-pill ${isActive && stepIndex === 3 ? 'active' : ''}`}>
          <span className="step-num">3</span> {copy.stepSpeaking}
        </div>
      </div>

      <div className="room-activity" aria-label={`${copy.room} speaking activity`}>
        <div className="room-activity-title">{copy.room}</div>
        <div className="room-participants">
          {speakingActivity.map((participant) => {
            const activityClass = !hasSpeakingActivity
              ? 'initial'
              : participant.percentage >= 40
              ? 'high'
              : participant.percentage >= 20
                ? 'steady'
                : 'quiet';
            const stageLabel = activityClass === 'initial'
              ? copy.stageInitial
              : activityClass === 'high'
              ? copy.stageHigh
              : activityClass === 'steady'
                ? copy.stageSteady
                : copy.stageQuiet;

            return (
              <div
                key={participant.label}
                className={`room-participant ${activityClass} ${participant.isRecent ? 'recent' : ''}`}
                style={{
                  '--participant-color': participant.color,
                  '--activity-deg': `${participant.percentage * 3.6}deg`
                }}
              >
                <button
                  type="button"
                  className="participant-orb"
                  aria-label={`${participant.label}: ${stageLabel}`}
                  title={`${participant.label}: ${stageLabel}`}
                >
                  <span className="participant-fill" />
                  <span className="participant-number">{participant.label}</span>
                  <span className="participant-stage" aria-hidden="true">
                    <ActivityBadgeIcon stage={activityClass} />
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
