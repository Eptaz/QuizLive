import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { GAME_CODE_LENGTH } from '@quizlive/shared';
import { Logo } from '../components/Logo';
import { CHOICE_STYLES } from '../lib/choices';

export function HomePage() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [nickname, setNickname] = useState('');

  function join(e: FormEvent) {
    e.preventDefault();
    navigate('/play', { state: { code, nickname } });
  }

  return (
    <div className="on-stage flex min-h-dvh flex-col bg-stage text-white">
      <header className="flex items-center justify-between px-5 py-5 sm:px-10">
        <Logo onStage />
        <Link to="/quizzes" className="rounded-full px-4 py-2 font-semibold hover:bg-stage-deep">
          Mes quiz
        </Link>
      </header>

      <main className="flex flex-1 flex-col justify-center px-5 pb-16 sm:px-10">
        <div className="mx-auto w-full max-w-xl">
          <h1 className="text-5xl leading-[0.95] font-extrabold tracking-tight sm:text-7xl">
            Rejoins la partie.
          </h1>
          <p className="mt-4 max-w-md text-lg text-white/80">
            Entre le code affiché sur l'écran de l'animateur, choisis un pseudo, et réponds plus
            vite que les autres.
          </p>

          <form onSubmit={join} className="mt-10 flex flex-col gap-3">
            <label className="sr-only" htmlFor="code">
              Code de la partie
            </label>
            <input
              id="code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              maxLength={GAME_CODE_LENGTH}
              placeholder="Code"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              required
              className="tabular w-full rounded-2xl bg-white px-5 py-4 text-center text-4xl font-extrabold tracking-[0.3em] text-ink placeholder:tracking-normal placeholder:text-ink/30"
            />
            <label className="sr-only" htmlFor="nickname">
              Pseudo
            </label>
            <input
              id="nickname"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              maxLength={20}
              placeholder="Ton pseudo"
              required
              className="w-full rounded-2xl bg-white px-5 py-4 text-xl font-semibold text-ink placeholder:text-ink/40"
            />
            <button
              type="submit"
              className="rounded-2xl bg-choice-b px-5 py-4 text-xl font-extrabold text-ink hover:brightness-105 active:scale-[0.98]"
            >
              Rejoindre
            </button>
          </form>
        </div>
      </main>

      <footer className="grid grid-cols-4" aria-hidden>
        {CHOICE_STYLES.map((c) => (
          <div key={c.letter} className={`h-3 ${c.bg}`} />
        ))}
      </footer>
    </div>
  );
}
