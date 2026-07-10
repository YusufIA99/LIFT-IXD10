function ResetIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
    </svg>
  );
}

export default function ResetButton({ language = 'en', onReset }) {
  const label = language === 'da' ? 'Nulstil' : 'Reset';

  return (
    <div className="footer-actions">
      <div className="left">
        <button type="button" className="btn btn-quiet" onClick={onReset}>
          <ResetIcon /> {label}
        </button>
      </div>
    </div>
  );
}
