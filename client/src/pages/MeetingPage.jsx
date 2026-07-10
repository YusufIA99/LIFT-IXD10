import AiRespons from '../components/AiRespons';
import AudioRecorder from '../components/AudioRecorder';
import ResetButton from '../components/ResetButton';

export default function MeetingPage({
  attendeeCount,
  audioSrc,
  aiResponse,
  aiResponses,
  transcript,
  isAiSpeaking,
  isLoading,
  language,
  responseError,
  audioError,
  onPlaybackEnd,
  onPlaybackStart,
  onPlaybackStop,
  onPauseForResponse,
  onSpeechStart,
  onReset,
  onTranscription
}) {
  return (
    <main>
      <div className="meet-grid">
        <AudioRecorder
          onTranscription={onTranscription}
          isSuspended={isAiSpeaking}
          isAiResponseLoading={isLoading}
          language={language}
          attendeeCount={attendeeCount}
          transcript={transcript}
          onPauseForResponse={onPauseForResponse}
          onSpeechStart={onSpeechStart}
        />

        <AiRespons
          response={aiResponse}
          responses={aiResponses}
          audioSrc={audioSrc}
          isLoading={isLoading}
          language={language}
          error={responseError}
          audioError={audioError}
          onPlaybackStart={onPlaybackStart}
          onPlaybackEnd={onPlaybackEnd}
          onPlaybackStop={onPlaybackStop}
        />
      </div>

      <ResetButton language={language} onReset={onReset} />
    </main>
  );
}
