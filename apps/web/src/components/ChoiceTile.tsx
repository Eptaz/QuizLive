import { choiceStyle } from '../lib/choices';

interface Props {
  index: number;
  text: string;
  /** Après la question : met en avant la bonne réponse et estompe les autres. */
  reveal?: 'correct' | 'wrong';
  /** Nombre de joueurs ayant choisi cette réponse (affiché après la question). */
  count?: number;
  onClick?: () => void;
  disabled?: boolean;
  size?: 'md' | 'lg';
}

/** Une réponse A, B, C ou D : simple affichage côté hôte, bouton côté joueur. */
export function ChoiceTile({ index, text, reveal, count, onClick, disabled, size = 'md' }: Props) {
  const style = choiceStyle(index);
  const className = [
    'flex w-full items-center gap-4 rounded-2xl p-4 text-left font-bold transition',
    style.bg,
    style.text,
    size === 'lg' ? 'min-h-28 text-2xl sm:min-h-36 sm:text-4xl' : 'min-h-20 text-xl',
    reveal === 'wrong' ? 'opacity-35' : '',
    reveal === 'correct' ? 'ring-4 ring-white ring-offset-4 ring-offset-stage' : '',
    onClick ? 'active:scale-[0.97] disabled:cursor-not-allowed' : '',
  ].join(' ');

  const content = (
    <>
      <span
        className="grid size-11 shrink-0 place-items-center rounded-xl bg-black/15 text-2xl font-extrabold"
        aria-hidden
      >
        {style.letter}
      </span>
      <span className="flex-1 leading-tight">{text}</span>
      {count !== undefined && <span className="tabular text-3xl font-extrabold">{count}</span>}
    </>
  );

  return onClick ? (
    <button type="button" className={className} onClick={onClick} disabled={disabled}>
      {content}
    </button>
  ) : (
    <div className={className}>{content}</div>
  );
}
