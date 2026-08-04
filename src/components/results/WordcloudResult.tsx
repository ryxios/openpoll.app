import { useEffect, useMemo, useState } from 'react';
import cloud from 'd3-cloud';
import type { WordcloudDatum } from '@/lib/wordcloud';

const WIDTH = 900;
const HEIGHT = 520;
const MIN_SIZE = 20;
const MAX_SIZE = 90;

interface LayoutWord extends WordcloudDatum {
  text: string;
  size: number;
  x?: number;
  y?: number;
  rotate?: number;
}

export function getWordcloudFontSize(count: number, maxCount: number): number {
  if (maxCount <= 1) return MAX_SIZE;
  return (
    MIN_SIZE +
    (Math.log(Math.max(count, 1)) / Math.log(maxCount)) * (MAX_SIZE - MIN_SIZE)
  );
}

function seededRandom(seedValue: string) {
  let seed = [...seedValue].reduce(
    (value, character) => (value * 31 + character.charCodeAt(0)) >>> 0,
    2166136261
  );
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function WordcloudResult({
  pollId,
  words
}: {
  pollId: string;
  words: WordcloudDatum[];
}) {
  const [placedWords, setPlacedWords] = useState<LayoutWord[]>([]);
  const layoutWords = useMemo(() => {
    const maxCount = words[0]?.count ?? 0;
    return words.map((word) => ({
      ...word,
      text: word.word,
      size: getWordcloudFontSize(word.count, maxCount)
    }));
  }, [words]);

  useEffect(() => {
    if (!layoutWords.length) {
      setPlacedWords([]);
      return;
    }
    const layout = cloud<LayoutWord>()
      .size([WIDTH, HEIGHT])
      .words(layoutWords.map((word) => ({ ...word })))
      .padding(5)
      .rotate(0)
      .font('Roboto, ui-sans-serif, system-ui, sans-serif')
      .fontWeight((word) => (word.count === words[0]?.count ? 800 : 600))
      .fontSize((word) => word.size)
      .spiral('archimedean')
      .random(seededRandom(pollId))
      .on('end', (placed) => setPlacedWords(placed));
    layout.start();
    return () => {
      layout.stop();
    };
  }, [layoutWords, pollId, words]);

  return (
    <svg
      className="openpoll-wordcloud-svg"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label="Wordcloud der Poll-Ergebnisse"
      preserveAspectRatio="xMidYMid meet"
    >
      <g transform={`translate(${WIDTH / 2} ${HEIGHT / 2})`}>
        {placedWords.map((word, index) => (
          <text
            className="openpoll-wordcloud-term"
            data-weight={
              index < Math.max(1, Math.ceil(placedWords.length / 4))
                ? 'high'
                : 'normal'
            }
            key={word.normalized}
            textAnchor="middle"
            transform={`translate(${word.x ?? 0} ${word.y ?? 0}) rotate(${word.rotate ?? 0})`}
            style={{ fontSize: `${word.size}px` }}
          >
            {word.text}
          </text>
        ))}
      </g>
    </svg>
  );
}
