import liftLogo from '../assets/lift-logo.png';

const STEP_LABELS = {
  en: {
    1: 'Setup',
    2: 'Meeting',
    3: 'Log',
    4: 'Insights'
  },
  da: {
    1: 'Opsætning',
    2: 'Møde',
    3: 'Log',
    4: 'Indsigter'
  }
};

const STEPS = [1, 2, 3, 4];

function CheckIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}

export default function Navigation({ currentPage = 1, language = 'en', onNavigate, sessionLabel }) {
  const labels = STEP_LABELS[language] || STEP_LABELS.en;
  const tagline = 'Listening & Inclusion Facilitation Tool';

  return (
    <nav className="top-nav" aria-label="LIFT navigation">
      <div className="brand">
        <div className="brand-mark">
          <img src={liftLogo} alt="LIFT" />
        </div>
        <div className="brand-text">
          <span className="tag">{tagline}</span>
        </div>
      </div>

      <div className="nav-steps" role="tablist">
        {STEPS.map((stepId) => {
          const isActive = currentPage === stepId;
          const isDone = currentPage > stepId;
          const className = `nav-step ${isActive ? 'active' : ''} ${isDone ? 'done' : ''}`.trim();

          return (
            <button
              key={stepId}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={className}
              onClick={() => onNavigate(stepId)}
            >
              <span className="dot">{isDone ? <CheckIcon /> : stepId}</span>
              <span>{labels[stepId]}</span>
            </button>
          );
        })}
      </div>

      <div className="nav-right">
        {sessionLabel ? (
          <span className="session-pill">
            {sessionLabel}
          </span>
        ) : null}
      </div>
    </nav>
  );
}
