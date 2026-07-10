import { LANGUAGE_OPTIONS, VOICE_OPTIONS } from '../constants/meeting';

function MinusIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M5 12h14" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="6" y="5" width="4" height="14" rx="1" />
      <rect x="14" y="5" width="4" height="14" rx="1" />
    </svg>
  );
}

function UsersIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function GlobeIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20" />
    </svg>
  );
}

function ResetIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
    </svg>
  );
}

const COPY = {
  en: {
    meeting: 'Meeting',
    roomTitle: 'Who is in the room?',
    peopleAttending: 'People attending',
    decreaseAttendees: 'Decrease attendees',
    increaseAttendees: 'Increase attendees',
    spokenLanguage: 'Spoken language',
    voice: 'Voice',
    voiceTitle: 'Pick how LIFT sounds',
    voiceSubhead: 'Tap any voice to preview a teaser before the meeting starts.',
    preview: 'Preview',
    reset: 'Reset',
    startMeeting: 'Start meeting'
  },
  da: {
    meeting: 'Møde',
    roomTitle: 'Hvem er med?',
    peopleAttending: 'Deltagere',
    decreaseAttendees: 'Færre deltagere',
    increaseAttendees: 'Flere deltagere',
    spokenLanguage: 'Sprog',
    voice: 'Stemme',
    voiceTitle: 'Vælg hvordan LIFT lyder',
    voiceSubhead: 'Tryk på en stemme for at høre en kort prøve inden mødet starter.',
    preview: 'Forhåndslyt',
    reset: 'Nulstil',
    startMeeting: 'Start møde'
  }
};

export default function SetupPage({
  attendeeCount,
  isPreviewLoading,
  language,
  previewAudioRef,
  previewAudioSrc,
  previewVoice,
  voice,
  onAttendeeCountChange,
  onLanguageChange,
  onPlayVoicePreview,
  onReset,
  onStartMeeting,
  onVoiceChange
}) {
  const copy = COPY[language] || COPY.en;
  const isPreviewingVoice = (id) => isPreviewLoading && previewVoice === id;

  const handlePreviewClick = (event, id) => {
    event.stopPropagation();
    onPlayVoicePreview(id);
  };

  return (
    <main>
      <div className="card">
        <div className="card-title">
          <span className="num">1</span> {copy.meeting}
        </div>
        <h2>{copy.roomTitle}</h2>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, marginTop: 8 }}>
          <div className="field">
            <span className="field-label"><UsersIcon /> {copy.peopleAttending}</span>
            <div className="stepper">
              <button type="button" onClick={() => onAttendeeCountChange(Math.max(1, attendeeCount - 1))} aria-label={copy.decreaseAttendees}>
                <MinusIcon />
              </button>
              <span className="value">{attendeeCount}</span>
              <button type="button" onClick={() => onAttendeeCountChange(Math.min(20, attendeeCount + 1))} aria-label={copy.increaseAttendees}>
                <PlusIcon />
              </button>
            </div>
          </div>

          <div className="field">
            <span className="field-label"><GlobeIcon /> {copy.spokenLanguage}</span>
            <select className="select" value={language} onChange={(event) => onLanguageChange(event.target.value)}>
              {LANGUAGE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-title">
          <span className="num">2</span> {copy.voice}
        </div>
        <h2>{copy.voiceTitle}</h2>
        <p className="subhead">{copy.voiceSubhead}</p>

        <div className="voice-grid">
          {VOICE_OPTIONS.map((option) => {
            const isActive = voice === option.id;
            const isPlaying = isPreviewingVoice(option.id);

            return (
              <button type="button" key={option.id} className={`voice-chip ${isActive ? 'active' : ''}`} onClick={() => onVoiceChange(option.id)}>
                <span className="swatch">
                  <button type="button" onClick={(event) => handlePreviewClick(event, option.id)} disabled={isPlaying} aria-label={`${copy.preview} ${option.name}`}>
                    {isPlaying ? <PauseIcon /> : <PlayIcon />}
                  </button>
                </span>
                <span className="meta">
                  <span className="name">{option.name}</span>
                </span>
              </button>
            );
          })}
        </div>

        <audio ref={previewAudioRef} style={{ display: 'none' }}>
          {previewAudioSrc ? <source src={previewAudioSrc} type="audio/mpeg" /> : null}
        </audio>
      </div>

      <div className="footer-actions">
        <div className="left">
          <button type="button" className="btn btn-quiet" onClick={onReset}>
            <ResetIcon /> {copy.reset}
          </button>
        </div>
        <div className="right">
          <button type="button" className="btn btn-primary" onClick={onStartMeeting}>
            {copy.startMeeting} <span style={{ fontSize: 18, lineHeight: 1 }}>→</span>
          </button>
        </div>
      </div>
    </main>
  );
}
