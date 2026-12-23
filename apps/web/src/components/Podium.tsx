import type { LeaderboardEntry } from '@quizlive/shared';
import { CHOICE_STYLES } from '../lib/choices';

// Ordre d'affichage classique : 2e à gauche, 1er au centre, 3e à droite.
const SLOTS = [
  { rank: 2, height: 'h-32', color: CHOICE_STYLES[2] },
  { rank: 1, height: 'h-48', color: CHOICE_STYLES[1] },
  { rank: 3, height: 'h-24', color: CHOICE_STYLES[0] },
] as const;

export function Podium({ leaderboard }: { leaderboard: LeaderboardEntry[] }) {
  return (
    <div className="flex items-end justify-center gap-3 sm:gap-6">
      {SLOTS.map(({ rank, height, color }) => {
        const player = leaderboard[rank - 1];
        if (!player) return <div key={rank} className="w-28 sm:w-44" />;
        return (
          <div key={rank} className="flex w-28 flex-col items-center gap-2 sm:w-44">
            <span className="w-full truncate text-center text-xl font-extrabold sm:text-3xl">
              {player.nickname}
            </span>
            <span className="tabular text-lg opacity-80">{player.score} pts</span>
            <div
              className={`grid w-full place-items-center rounded-t-2xl ${height} ${color.bg} ${color.text}`}
            >
              <span className="text-5xl font-extrabold">{rank}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
