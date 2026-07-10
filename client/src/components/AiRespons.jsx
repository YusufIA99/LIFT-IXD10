import { useEffect, useRef } from 'react';

function SparkleIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2l1.8 5.4L19 9l-5.2 1.6L12 16l-1.8-5.4L5 9l5.2-1.6z" />
    </svg>
  );
}

export default function AiRespons({
  response,
  responses = [],
  audioSrc,
  isLoading,
  error = '',
  audioError = '',
  language = 'en',
  onPlaybackStart,
  onPlaybackEnd,
  onPlaybackStop
}) {
  const audioRef = useRef(null);
  const copy = language === 'da'
    ? {
        title: 'Interventioner fra LIFT',
        loading: 'LIFT forbereder et svar...',
        empty: 'LIFT svarer under mødet.',
        newest: 'Nyeste',
        historyLabel: 'Historik over LIFT-interventioner'
      }
    : {
        title: 'Interventions from LIFT',
        loading: 'LIFT is preparing an answer...',
        empty: 'LIFT will respond during the meeting.',
        newest: 'Newest',
        historyLabel: 'LIFT intervention history'
      };

  useEffect(() => {
    if (audioSrc && audioRef.current) {
      audioRef.current.load();
      audioRef.current.play().catch((err) => {
        console.warn('Autoplay failed:', err);
      });
    }
  }, [audioSrc]);

  return (
    <div className="card response-card">
      <div className="card-title"><SparkleIcon /> {copy.title}</div>

      {isLoading ? (
        <div className="response-loading" data-label={copy.loading}>
          <span className="response-spinner" />
          <span>{copy.loading}</span>
        </div>
      ) : null}

      {!isLoading && error ? (
        <div className="response-error">{error}</div>
      ) : null}

      {!isLoading && !error && responses.length > 0 ? (
        <div className="response-list" aria-label={copy.historyLabel}>
          {responses.map((item, index) => (
            <div className="response-bubble" key={item.id}>
              <div className="who">
                <span><SparkleIcon /> LIFT</span>
                <time>{item.timestamp}</time>
              </div>
              <p>{item.text}</p>
              {item.audio ? (
                <audio
                  controls
                  src={item.audio}
                  onPlay={onPlaybackStart}
                  onEnded={onPlaybackStop}
                  onPause={onPlaybackStop}
                />
              ) : null}
              {item.audioError ? (
                <div className="response-error">{item.audioError}</div>
              ) : null}
              {index === 0 ? <span className="response-newest">{copy.newest}</span> : null}
            </div>
          ))}
        </div>
      ) : null}

      {!isLoading && !error && !response && responses.length === 0 ? (
        <div className="response-empty">{copy.empty}</div>
      ) : null}

      {audioError ? (
        <div className="response-error" style={{ marginTop: 12 }}>{audioError}</div>
      ) : null}

      {audioSrc ? (
        <audio
          ref={audioRef}
          src={audioSrc}
          onPlay={onPlaybackStart}
          onEnded={onPlaybackEnd}
          onPause={onPlaybackStop}
          style={{ display: 'none' }}
        />
      ) : null}
    </div>
  );
}
