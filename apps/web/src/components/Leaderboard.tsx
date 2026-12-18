import type { LeaderboardEntry } from '@quizlive/shared';

export function Leaderboard({
  entries,
  limit = 5,
  highlightId,
}: {
  entries: LeaderboardEntry[];
  limit?: number;
  highlightId?: string;
}) {
  return (
    <ol className="flex flex-col gap-2">
      {entries.slice(0, limit).map((p, i) => (
        <li
          key={p.id}
          className={`flex items-center gap-4 rounded-xl px-4 py-3 text-xl font-bold ${
            p.id === highlightId ? 'bg-white text-ink' : 'bg-stage-deep'
          }`}
        >
          <span className="tabular w-8 text-right opacity-60">{i + 1}</span>
          <span className="flex-1 truncate">{p.nickname}</span>
          {p.lastPoints > 0 && (
            <span className="tabular text-base font-semibold text-choice-c">+{p.lastPoints}</span>
          )}
          <span className="tabular w-20 text-right">{p.score}</span>
        </li>
      ))}
    </ol>
  );
}
