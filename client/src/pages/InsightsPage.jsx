import ParticipantAnalytics from '../components/ParticipantAnalytics';
import ResetButton from '../components/ResetButton';

export default function InsightsPage({ language, transcript, onReset }) {
  return (
    <main>
      <ParticipantAnalytics language={language} transcript={transcript} />
      <ResetButton language={language} onReset={onReset} />
    </main>
  );
}
