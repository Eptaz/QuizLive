import { useEffect, useRef } from 'react';

interface Props {
  /** Heure de fin, en ms (horloge locale). */
  endsAt: number;
  durationMs: number;
  size?: number;
  /** Appelé à chaque changement de seconde affichée. */
  onSecond?: (secondsLeft: number) => void;
}

const LINE = 0.09; // épaisseur de l'anneau, en proportion de la taille

/**
 * Compte à rebours dessiné dans un <canvas> (API HTML5).
 * requestAnimationFrame redessine l'anneau à chaque image (~60 fois par seconde).
 * L'arc représente le temps restant : angle = 2π × (restant / durée), en partant du haut (−π/2).
 */
export function Countdown({ endsAt, durationMs, size = 160, onSecond }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onSecondRef = useRef(onSecond);

  useEffect(() => {
    onSecondRef.current = onSecond;
  }, [onSecond]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    // Sur un écran « Retina », 1 pixel CSS = 2 pixels physiques ou plus :
    // on agrandit la zone de dessin pour rester net, puis on remet l'échelle.
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const lineWidth = size * LINE;
    const center = size / 2;
    const radius = center - lineWidth / 2 - 1;
    let lastSecond = -1;
    let frame = 0;

    const draw = () => {
      const remaining = Math.max(0, endsAt - Date.now());
      const seconds = Math.ceil(remaining / 1000);
      const urgent = seconds <= 5;

      ctx.clearRect(0, 0, size, size);
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'round';

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.beginPath();
      ctx.arc(center, center, radius, 0, Math.PI * 2);
      ctx.stroke();

      if (remaining > 0) {
        ctx.strokeStyle = urgent ? '#ff4d3d' : '#ffffff';
        ctx.beginPath();
        ctx.arc(
          center,
          center,
          radius,
          -Math.PI / 2,
          -Math.PI / 2 + Math.PI * 2 * (remaining / durationMs),
        );
        ctx.stroke();
      }

      ctx.fillStyle = '#ffffff';
      ctx.font = `800 ${size * 0.4}px 'Bricolage Grotesque Variable', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(seconds), center, center + size * 0.02);

      if (seconds !== lastSecond) {
        lastSecond = seconds;
        onSecondRef.current?.(seconds);
      }
      if (remaining > 0) frame = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(frame);
  }, [endsAt, durationMs, size]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      role="img"
      aria-label="Temps restant"
    />
  );
}
