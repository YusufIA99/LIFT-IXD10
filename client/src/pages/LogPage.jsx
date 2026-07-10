import ResetButton from '../components/ResetButton';
import TranscriptDisplay from '../components/TranscriptDisplay';

export default function LogPage({ language, transcript, onDownload, onReset }) {
  return (
    <main>
      <TranscriptDisplay language={language} transcript={transcript} onDownload={onDownload} />
      <ResetButton language={language} onReset={onReset} />
    </main>
  );
}
