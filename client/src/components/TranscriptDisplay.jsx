import { useMemo, useState } from 'react';

const SPEAKER_COLORS = ['#E63946', '#F58220', '#8B5CF6', '#2F8F4F', '#1B6CD8', '#C4385A', '#D87F00', '#5B5BD6'];

function colorForSpeaker(name, registry) {
  if (!registry.has(name)) {
    registry.set(name, SPEAKER_COLORS[registry.size % SPEAKER_COLORS.length]);
  }
  return registry.get(name);
}

function DownloadIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="M7 10l5 5 5-5" />
      <path d="M12 15V3" />
    </svg>
  );
}

function SparkleIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2l1.8 5.4L19 9l-5.2 1.6L12 16l-1.8-5.4L5 9l5.2-1.6z" />
    </svg>
  );
}

function formatSessionDate() {
  return new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function TranscriptDisplay({ language = 'en', transcript = [], onDownload }) {
  const [filter, setFilter] = useState('all');
  const copy = language === 'da'
    ? {
        session: 'Session',
        title: 'Samtalelog',
        export: 'Eksporter .txt',
        all: 'Alle',
        empty: 'Ingen samtale endnu. Start et møde for at optage samtalen.',
        participant: 'Deltager'
      }
    : {
        session: 'Session',
        title: 'Conversation transcript',
        export: 'Export .txt',
        all: 'All',
        empty: 'No transcript yet. Start a meeting to capture the conversation.',
        participant: 'Participant'
      };

  const speakerColors = useMemo(() => {
    const registry = new Map();
    transcript.forEach((entry) => {
      if (entry.type === 'team') {
        colorForSpeaker(entry.speaker || copy.participant, registry);
      }
    });
    return registry;
  }, [copy.participant, transcript]);

  const teamSpeakers = useMemo(() => {
    const set = new Set();
    transcript.forEach((entry) => {
      if (entry.type === 'team') {
        set.add(entry.speaker || copy.participant);
      }
    });
    return Array.from(set);
  }, [copy.participant, transcript]);

  const aiCount = transcript.filter((entry) => entry.type === 'ai').length;
  const filteredEntries = useMemo(() => {
    if (filter === 'all') return transcript;
    if (filter === 'ai') return transcript.filter((entry) => entry.type === 'ai');
    return transcript.filter((entry) => entry.type === 'team' && (entry.speaker || '').toLowerCase() === filter);
  }, [filter, transcript]);
  const hasTranscript = transcript.length > 0;

  return (
    <div className="card log-card">
      <div className="log-header">
        <div>
          <div className="card-title" style={{ marginBottom: 4 }}>{copy.session} · {formatSessionDate()}</div>
          <h2>{copy.title}</h2>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-orange" onClick={onDownload} disabled={!hasTranscript}>
            <DownloadIcon /> {copy.export}
          </button>
        </div>
      </div>

      {hasTranscript ? (
        <div className="log-tags">
          <button type="button" className={`log-tag ${filter === 'all' ? 'active' : ''}`} onClick={() => setFilter('all')}>
            {copy.all} · {transcript.length}
          </button>
          {aiCount > 0 ? (
            <button type="button" className={`log-tag ${filter === 'ai' ? 'active' : ''}`} onClick={() => setFilter('ai')}>
              LIFT · {aiCount}
            </button>
          ) : null}
          {teamSpeakers.map((speaker) => {
            const key = speaker.toLowerCase();
            return (
              <button key={speaker} type="button" className={`log-tag ${filter === key ? 'active' : ''}`} onClick={() => setFilter(key)}>
                {speaker}
              </button>
            );
          })}
        </div>
      ) : null}

      {!hasTranscript ? (
        <div className="log-empty">{copy.empty}</div>
      ) : (
        <div className="log-list">
          {filteredEntries.map((entry, index) => {
            const isAi = entry.type === 'ai';
            const speaker = entry.speaker || copy.participant;
            const avatarBg = isAi
              ? 'linear-gradient(135deg, var(--orange), var(--red))'
              : speakerColors.get(speaker) || 'var(--ink-3)';

            return (
              <div key={index} className={`entry ${isAi ? 'ai' : 'team'}`}>
                <span className="avatar" style={{ background: avatarBg }}>
                  {isAi ? <SparkleIcon /> : speaker[0]?.toUpperCase()}
                </span>
                <div className="body">
                  <div className="meta">
                    <span className="speaker">{isAi ? 'LIFT' : speaker}</span>
                    <span className="timestamp">{entry.timestamp}</span>
                  </div>
                  <div className="text">{entry.text}</div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
