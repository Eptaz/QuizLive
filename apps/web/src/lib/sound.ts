/**
 * Effets sonores générés avec la Web Audio API (HTML5) : pas de fichier à charger.
 * Un oscillateur produit une onde à une fréquence donnée (en hertz),
 * et un « gain » (volume) qui décroît rapidement donne un son court.
 *
 * Les navigateurs bloquent le son tant que l'utilisateur n'a pas cliqué :
 * on appelle unlockAudio() dans un gestionnaire de clic.
 */
let ctx: AudioContext | null = null;

export function unlockAudio() {
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
}

function beep(frequency: number, durationS: number, type: OscillatorType = 'sine', delayS = 0) {
  if (!ctx || ctx.state !== 'running') return;
  const start = ctx.currentTime + delayS;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0.2, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + durationS);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + durationS);
}

export const sounds = {
  /** Petit tic des 5 dernières secondes. */
  tick: () => beep(880, 0.08, 'square'),
  /** Deux notes montantes (do puis sol). */
  correct: () => {
    beep(523, 0.15);
    beep(784, 0.25, 'sine', 0.12);
  },
  wrong: () => beep(160, 0.35, 'sawtooth'),
  /** Arpège do-mi-sol-do pour le podium. */
  fanfare: () => [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.3, 'triangle', i * 0.14)),
};
