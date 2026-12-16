/**
 * Style des 4 réponses. Les noms de classes sont écrits en entier :
 * Tailwind lit le code source pour savoir quelles classes générer,
 * il ne trouverait pas une classe construite dynamiquement (`bg-choice-${x}`).
 */
export const CHOICE_STYLES = [
  { letter: 'A', bg: 'bg-choice-a', text: 'text-white', ring: 'ring-choice-a' },
  { letter: 'B', bg: 'bg-choice-b', text: 'text-ink', ring: 'ring-choice-b' },
  { letter: 'C', bg: 'bg-choice-c', text: 'text-ink', ring: 'ring-choice-c' },
  { letter: 'D', bg: 'bg-choice-d', text: 'text-ink', ring: 'ring-choice-d' },
] as const;

export function choiceStyle(index: number) {
  return CHOICE_STYLES[index % CHOICE_STYLES.length]!;
}
