import { useEffect, useMemo, useState } from 'react';

const PARTICIPANT_COLORS = ['#E63946', '#F58220', '#8B5CF6', '#2F8F4F', '#1B6CD8', '#C4385A', '#D87F00', '#5B5BD6'];

function countSentences(text = '') {
  const matches = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g);
  return matches ? matches.filter((segment) => segment.trim().length > 0).length : 0;
}

function buildParticipantStats(transcript = []) {
  const participantEntries = transcript.filter((entry) => entry.type === 'team');
  const totals = participantEntries.reduce((accumulator, entry) => {
    const speaker = entry.speaker || 'Participant';
    const wordCount = entry.text.trim().split(/\s+/).filter(Boolean).length;
    const sentenceCount = countSentences(entry.text);

    if (!accumulator.has(speaker)) {
      accumulator.set(speaker, { speaker, words: 0, sentences: 0 });
    }

    const current = accumulator.get(speaker);
    current.words += wordCount;
    current.sentences += sentenceCount;

    return accumulator;
  }, new Map());

  const stats = Array.from(totals.values()).sort((left, right) => right.words - left.words);
  const totalWords = stats.reduce((sum, item) => sum + item.words, 0);

  return stats.map((item, index) => ({
    ...item,
    percentage: totalWords > 0 ? (item.words / totalWords) * 100 : 0,
    color: PARTICIPANT_COLORS[index % PARTICIPANT_COLORS.length]
  }));
}

function describeArcSlice(center, radius, startAngle, endAngle) {
  const startRadians = (Math.PI / 180) * startAngle;
  const endRadians = (Math.PI / 180) * endAngle;
  const startX = center + radius * Math.cos(startRadians);
  const startY = center + radius * Math.sin(startRadians);
  const endX = center + radius * Math.cos(endRadians);
  const endY = center + radius * Math.sin(endRadians);
  const largeArcFlag = endAngle - startAngle > 180 ? 1 : 0;

  return [
    `M ${center} ${center}`,
    `L ${startX} ${startY}`,
    `A ${radius} ${radius} 0 ${largeArcFlag} 1 ${endX} ${endY}`,
    'Z'
  ].join(' ');
}

function Donut({ label = 'SPEAKERS', stats, size = 240 }) {
  const center = size / 2;
  const radius = size / 2 - 10;
  const slices = stats.reduce((accumulator, item) => {
    const sliceAngle = (item.percentage / 100) * 360;
    const startAngle = accumulator.currentAngle;
    const endAngle = startAngle + sliceAngle;

    return {
      currentAngle: endAngle,
      items: [
        ...accumulator.items,
        { item, path: describeArcSlice(center, radius, startAngle, endAngle) }
      ]
    };
  }, { currentAngle: -90, items: [] }).items;

  return (
    <svg viewBox={`0 0 ${size} ${size}`} aria-label="Participant speaking share">
      {slices.map(({ item, path }) => (
        <path
          key={item.speaker}
          d={path}
          fill={item.color}
          stroke="#ffffff"
          strokeWidth="3"
        />
      ))}
      <circle cx={center} cy={center} r={radius * 0.55} fill="#ffffff" />
      <text
        x={center}
        y={center - 6}
        textAnchor="middle"
        style={{ fontSize: 30, fontWeight: 800, fill: 'var(--ink)', letterSpacing: '-0.02em' }}
      >
        {stats.length}
      </text>
      <text
        x={center}
        y={center + 18}
        textAnchor="middle"
        style={{ fontSize: 11, fontWeight: 700, fill: 'var(--ink-3)', letterSpacing: '0.12em' }}
      >
        {label}
      </text>
    </svg>
  );
}

export default function ParticipantAnalytics({ language = 'en', transcript = [] }) {
  const stats = useMemo(() => buildParticipantStats(transcript), [transcript]);
  const totalSentences = stats.reduce((sum, item) => sum + item.sentences, 0);
  const totalWords = stats.reduce((sum, item) => sum + item.words, 0);
  const [insightMap, setInsightMap] = useState({});
  const copy = language === 'da'
    ? {
        title: 'Indsigter',
        heading: 'Deltagernes talefordeling',
        empty: 'Der er ikke optaget deltager-tale endnu.',
        speakers: 'TALERE',
        words: 'ord',
        sentences: 'sætninger'
      }
    : {
        title: 'Insights',
        heading: 'Participant speaking share',
        empty: 'No participant speech has been captured yet.',
        speakers: 'SPEAKERS',
        words: 'words',
        sentences: 'sentences'
      };

  useEffect(() => {
    const participantEntries = transcript.filter((entry) => entry.type === 'team');

    if (participantEntries.length === 0) {
      return undefined;
    }

    const abortController = new AbortController();

    fetch('http://localhost:3001/api/participant-insights', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transcript: participantEntries }),
      signal: abortController.signal
    })
      .then((response) => response.json())
      .then((data) => {
        const nextInsightMap = Array.isArray(data?.participants)
          ? data.participants.reduce((accumulator, participant) => {
              if (participant?.speaker && Array.isArray(participant?.bullets)) {
                accumulator[participant.speaker] = participant.bullets.filter(Boolean);
              }
              return accumulator;
            }, {})
          : {};

        setInsightMap(nextInsightMap);
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          console.error('Error loading participant insights:', error);
          setInsightMap({});
        }
      });

    return () => abortController.abort();
  }, [transcript]);

  return (
    <div className="card">
      <div className="card-title">{copy.title}</div>
      <h2>{copy.heading}</h2>

      {stats.length === 0 ? (
        <p className="empty">{copy.empty}</p>
      ) : (
        <div className="insights-grid" style={{ marginTop: 8 }}>
          <div className="card donut-card">
            <Donut label={copy.speakers} stats={stats} />

            <div className="legend">
              {stats.map((item) => (
                <span key={item.speaker} className="legend-pill">
                  <span className="dot" style={{ background: item.color }} />
                  {item.speaker} · {item.percentage.toFixed(0)}%
                </span>
              ))}
            </div>

            <div className="donut-totals">
              <span>{totalWords} {copy.words}</span>
              <span>·</span>
              <span>{totalSentences} {copy.sentences}</span>
            </div>
          </div>

          <div className="participant-list">
            {stats.map((item) => {
              const focusPoints = insightMap[item.speaker] || [];

              return (
                <div key={item.speaker} className="participant-card">
                  <div className="row">
                    <span className="who">
                      <span className="dot" style={{ background: item.color }} />
                      {item.speaker}
                    </span>
                    <span className="pct">
                      {item.percentage.toFixed(1)}
                      <span className="pct-unit">%</span>
                    </span>
                  </div>

                  <div className="bar">
                    <div
                      className="fill"
                      style={{ width: `${item.percentage}%`, background: item.color }}
                    />
                  </div>

                  <div className="meta-row">
                    <span><strong>{item.words}</strong>{copy.words}</span>
                    <span><strong>{item.sentences}</strong>{copy.sentences}</span>
                  </div>

                  {focusPoints.length > 0 ? (
                    <ul className="focus">
                      {focusPoints.map((point) => (
                        <li key={`${item.speaker}-${point}`}>{point}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
