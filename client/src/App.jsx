import { useEffect, useState } from 'react';
import Navigation from './components/navigation';
import { useAiResponse } from './hooks/useAiResponse';
import { useMeetingTranscript } from './hooks/useMeetingTranscript';
import { useVoicePreview } from './hooks/useVoicePreview';
import InsightsPage from './pages/InsightsPage';
import LogPage from './pages/LogPage';
import MeetingPage from './pages/MeetingPage';
import SetupPage from './pages/SetupPage';
import { downloadTranscriptFile } from './utils/transcript';

import './App.css';

function formatMeetingTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
  const seconds = (totalSeconds % 60).toString().padStart(2, '0');
  return `${minutes}:${seconds}`;
}

function App() {
  const [voice, setVoice] = useState('alloy');
  const [language, setLanguage] = useState('en');
  const [attendeeCount, setAttendeeCount] = useState(3);
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const [page, setPage] = useState(1);
  const [meetingStartedAt, setMeetingStartedAt] = useState(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const {
    transcript,
    transcriptRef,
    addToTranscript,
    addAiEntry,
    resetTranscript,
    syncTranscriptRef
  } = useMeetingTranscript(attendeeCount);

  const {
    previewAudioRef,
    previewAudioSrc,
    previewVoice,
    isPreviewLoading,
    playVoicePreview,
    clearPreview
  } = useVoicePreview(language, page);

  const {
    aiResponse,
    aiResponses,
    audioSrc,
    isLoading,
    responseError,
    audioError,
    requestAiResponse,
    cancelPendingAutoResponse,
    clearAiPlayback,
    markAiPlaybackComplete,
    resetAiResponse
  } = useAiResponse({
    attendeeCount,
    contextFile: null,
    isAiSpeaking,
    language,
    transcript,
    transcriptRef,
    voice,
    addAiEntry
  });

  useEffect(() => {
    syncTranscriptRef(transcript);
  }, [syncTranscriptRef, transcript]);

  useEffect(() => {
    if (page !== 2 || !meetingStartedAt) {
      return undefined;
    }

    const updateElapsed = () => {
      setElapsedSeconds(Math.floor((Date.now() - meetingStartedAt) / 1000));
    };

    updateElapsed();
    const intervalId = window.setInterval(updateElapsed, 1000);

    return () => window.clearInterval(intervalId);
  }, [meetingStartedAt, page]);

  const handleReset = () => {
    resetAiResponse();
    resetTranscript();
    clearPreview();
    setAttendeeCount(3);
    setIsAiSpeaking(false);
    setMeetingStartedAt(null);
    setElapsedSeconds(0);
  };

  const handleNavigate = (nextPage) => {
    if (nextPage === 2 && page !== 2) {
      setMeetingStartedAt(Date.now());
      setElapsedSeconds(0);
    }

    if (nextPage !== 2) {
      clearAiPlayback();
      setIsAiSpeaking(false);
    }

    setPage(nextPage);
  };

  const handleDownloadTranscript = () => {
    downloadTranscriptFile(transcript);
  };

  const sessionLabel = page === 2 ? formatMeetingTime(elapsedSeconds) : null;

  return (
    <div className="app">
      <Navigation
        currentPage={page}
        language={language}
        onNavigate={handleNavigate}
        sessionLabel={sessionLabel}
      />

      {page === 1 ? (
        <SetupPage
          attendeeCount={attendeeCount}
          isPreviewLoading={isPreviewLoading}
          language={language}
          previewAudioRef={previewAudioRef}
          previewAudioSrc={previewAudioSrc}
          previewVoice={previewVoice}
          voice={voice}
          onAttendeeCountChange={setAttendeeCount}
          onLanguageChange={setLanguage}
          onPlayVoicePreview={playVoicePreview}
          onReset={handleReset}
          onStartMeeting={() => handleNavigate(2)}
          onVoiceChange={setVoice}
        />
      ) : null}

      {page === 2 ? (
        <MeetingPage
          attendeeCount={attendeeCount}
          aiResponse={aiResponse}
          aiResponses={aiResponses}
          transcript={transcript}
          audioSrc={audioSrc}
          isAiSpeaking={isAiSpeaking}
          isLoading={isLoading}
          responseError={responseError}
          audioError={audioError}
          language={language}
          onPlaybackEnd={() => {
            markAiPlaybackComplete();
            setIsAiSpeaking(false);
          }}
          onPlaybackStart={() => setIsAiSpeaking(true)}
          onPlaybackStop={() => setIsAiSpeaking(false)}
          onPauseForResponse={() => requestAiResponse({ force: true })}
          onSpeechStart={cancelPendingAutoResponse}
          onReset={handleReset}
          onTranscription={addToTranscript}
        />
      ) : null}

      {page === 3 ? (
        <LogPage
          language={language}
          transcript={transcript}
          onDownload={handleDownloadTranscript}
          onReset={handleReset}
        />
      ) : null}

      {page === 4 ? (
        <InsightsPage language={language} transcript={transcript} onReset={handleReset} />
      ) : null}
    </div>
  );
}

export default App;
