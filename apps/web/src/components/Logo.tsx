import { Link } from 'react-router';
import { CHOICE_STYLES } from '../lib/choices';

export function Logo({ onStage = false }: { onStage?: boolean }) {
  return (
    <Link
      to="/"
      className={`inline-flex items-center gap-2.5 text-xl font-extrabold tracking-tight ${
        onStage ? 'text-white' : 'text-ink'
      }`}
    >
      <span className="grid grid-cols-2 gap-0.5" aria-hidden>
        {CHOICE_STYLES.map((c) => (
          <span key={c.letter} className={`size-2.5 rounded-full ${c.bg}`} />
        ))}
      </span>
      QuizLive
    </Link>
  );
}
