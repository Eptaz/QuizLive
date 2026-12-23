import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useLocation, useSearchParams } from 'react-router';
import { GAME_CODE_LENGTH, type LeaderboardEntry, type PublicQuestion } from '@quizlive/shared';
import { ChoiceTile } from '../components/ChoiceTile';
import { Countdown } from '../components/Countdown';
import { Stage } from '../components/Layout';
import { choiceStyle } from '../lib/choices';
import { unwrap, useSocket } from '../lib/socket';
import { sounds, unlockAudio } from '../lib/sound';

type Step = 'join' | 'lobby' | 'question' | 'answered' | 'result' | 'ended' | 'closed';

interface MyResult {
  correct: boolean;
  points: number;
  score: number;
  rank: number;
  total: number;
}

/** Écran du joueur, pensé pour un téléphone. */
export function PlayPage() {
  const socket = useSocket();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const fromHome = location.state as { code?: string; nickname?: string } | null;

  const [step, setStep] = useState<Step>('join');
  const [code, setCode] = useState(fromHome?.code ?? searchParams.get('code') ?? '');
  const [nickname, setNickname] = useState(fromHome?.nickname ?? '');
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [quizTitle, setQuizTitle] = useState('');
  const [playerCount, setPlayerCount] = useState(0);
  const [question, setQuestion] = useState<(PublicQuestion & { localEndsAt: number }) | null>(null);
  const [myChoice, setMyChoice] = useState<number | null>(null);
  const [myResult, setMyResult] = useState<MyResult | null>(null);
  const [closedReason, setClosedReason] = useState('');

  // Valeur lue dans les écouteurs Socket.IO : un ref évite de réinscrire les écouteurs
  // à chaque changement (un écouteur garde sinon l'ancienne valeur de l'état).
  const myChoiceRef = useRef<number | null>(null);

  useEffect(() => {
    const resultFor = (leaderboard: LeaderboardEntry[]) => {
      const rank = leaderboard.findIndex((p) => p.id === socket.id);
      const me = leaderboard[rank];
      return me
        ? { points: me.lastPoints, score: me.score, rank: rank + 1, total: leaderboard.length }
        : null;
    };

    socket.on('lobby:update', ({ players }) => setPlayerCount(players.length));
    socket.on('question:show', (q) => {
      setQuestion({ ...q, localEndsAt: Date.now() + q.timeLimitMs });
      myChoiceRef.current = null;
      setMyChoice(null);
      setMyResult(null);
      setStep('question');
    });
    socket.on('question:result', ({ correctChoiceId, leaderboard }) => {
      const mine = resultFor(leaderboard);
      if (!mine) return;
      const correct = myChoiceRef.current === correctChoiceId;
      setMyResult({ ...mine, correct });
      setStep('result');
      if (correct) sounds.correct();
      else sounds.wrong();
    });
    socket.on('game:end', ({ leaderboard }) => {
      const mine = resultFor(leaderboard);
      if (mine) setMyResult({ ...mine, correct: false });
      setStep('ended');
    });
    socket.on('game:closed', ({ reason }) => {
      setClosedReason(reason);
      setStep('closed');
    });
    socket.on('disconnect', () => {
      setClosedReason('La connexion au serveur a été perdue.');
      setStep((s) => (s === 'join' || s === 'ended' ? s : 'closed'));
    });

    return () => {
      socket.removeAllListeners();
    };
  }, [socket]);

  async function join(e?: FormEvent) {
    e?.preventDefault();
    unlockAudio();
    setJoining(true);
    setError(null);
    try {
      if (!socket.connected) socket.connect();
      const res = unwrap(await socket.timeout(5000).emitWithAck('player:join', { code, nickname }));
      setQuizTitle(res.quizTitle);
      setStep('lobby');
    } catch (err) {
      const message = (err as Error).message;
      setError(message === 'operation has timed out' ? 'Le serveur ne répond pas' : message);
    } finally {
      setJoining(false);
    }
  }

  // Arrivée depuis l'accueil avec code et pseudo déjà saisis : on rejoint directement.
  // Le setTimeout annulé au nettoyage garantit un seul envoi, même quand StrictMode
  // exécute l'effet deux fois en développement.
  useEffect(() => {
    if (!fromHome?.code || !fromHome.nickname) return;
    const timer = setTimeout(() => void join(), 0);
    return () => clearTimeout(timer);
    // Ne doit s'exécuter qu'à l'arrivée sur la page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function answer(choiceId: number) {
    if (myChoiceRef.current !== null) return;
    myChoiceRef.current = choiceId;
    setMyChoice(choiceId);
    setStep('answered');
    try {
      unwrap(await socket.emitWithAck('player:answer', { choiceId }));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  function playAgain() {
    // Nouvelle connexion = nouvel identifiant de joueur côté serveur.
    socket.disconnect();
    socket.connect();
    setStep('join');
    setCode('');
    setMyResult(null);
    setError(null);
  }

  return (
    <Stage>
      {step === 'join' && (
        <form
          onSubmit={join}
          className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-3"
        >
          <h1 className="mb-4 text-4xl font-extrabold">Rejoindre une partie</h1>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            maxLength={GAME_CODE_LENGTH}
            placeholder="Code"
            aria-label="Code de la partie"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            required
            className="tabular rounded-2xl bg-white px-5 py-4 text-center text-4xl font-extrabold tracking-[0.3em] text-ink placeholder:tracking-normal placeholder:text-ink/30"
          />
          <input
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            maxLength={20}
            placeholder="Ton pseudo"
            aria-label="Pseudo"
            required
            className="rounded-2xl bg-white px-5 py-4 text-xl font-semibold text-ink placeholder:text-ink/40"
          />
          <button
            type="submit"
            disabled={joining}
            className="rounded-2xl bg-choice-b px-5 py-4 text-xl font-extrabold text-ink disabled:opacity-50"
          >
            {joining ? 'Connexion…' : 'Rejoindre'}
          </button>
          {error && (
            <p role="alert" className="rounded-xl bg-white/10 p-3 text-center font-semibold">
              {error}
            </p>
          )}
        </form>
      )}

      {step === 'lobby' && (
        <Message title={`C'est bon, ${nickname} !`}>
          <p>Tu es dans la partie « {quizTitle} ».</p>
          <p className="mt-1 text-white/70">
            {playerCount} joueur{playerCount > 1 ? 's' : ''} connecté{playerCount > 1 ? 's' : ''}.
            Regarde l'écran de l'animateur, ça va commencer.
          </p>
        </Message>
      )}

      {step === 'question' && question && (
        <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4">
          <div className="flex items-center justify-between gap-4">
            <p className="text-lg leading-snug font-bold">{question.text}</p>
            <Countdown endsAt={question.localEndsAt} durationMs={question.timeLimitMs} size={64} />
          </div>
          <div className="grid flex-1 grid-cols-1 gap-3 min-[420px]:grid-cols-2">
            {question.choices.map((c, i) => (
              <ChoiceTile
                key={c.id}
                index={i}
                text={c.text}
                size="lg"
                onClick={() => answer(c.id)}
              />
            ))}
          </div>
        </div>
      )}

      {step === 'answered' && question && (
        <Message title="Réponse envoyée">
          {myChoice !== null && (
            <p className="text-white/80">
              Tu as choisi la réponse{' '}
              <strong className="text-white">
                {choiceStyle(question.choices.findIndex((c) => c.id === myChoice)).letter}
              </strong>
              . On attend les autres…
            </p>
          )}
          {error && <p className="mt-3 font-semibold text-choice-b">{error}</p>}
        </Message>
      )}

      {step === 'result' && myResult && (
        <div
          className={`-mx-5 -mb-8 flex flex-1 flex-col items-center justify-center gap-3 px-5 text-center sm:-mx-8 ${
            myResult.correct ? 'bg-choice-c text-ink' : 'bg-choice-a text-white'
          }`}
        >
          <p className="text-6xl font-extrabold">{myResult.correct ? 'Bien joué' : 'Raté'}</p>
          <p className="tabular text-3xl font-bold">
            {myResult.correct
              ? `+${myResult.points} points`
              : myChoice === null
                ? "Tu n'as pas répondu à temps"
                : '0 point'}
          </p>
          <p className="tabular mt-6 text-xl">
            {myResult.rank}
            <sup>{myResult.rank === 1 ? 'er' : 'e'}</sup> sur {myResult.total} — {myResult.score}{' '}
            pts
          </p>
        </div>
      )}

      {step === 'ended' && (
        <Message title="Partie terminée">
          {myResult && (
            <p className="tabular text-2xl">
              Tu finis {myResult.rank}
              <sup>{myResult.rank === 1 ? 'er' : 'e'}</sup> sur {myResult.total} avec{' '}
              {myResult.score} points.
            </p>
          )}
          <PlayAgain onClick={playAgain} />
        </Message>
      )}

      {step === 'closed' && (
        <Message title="Partie interrompue">
          <p className="text-white/80">{closedReason}</p>
          <PlayAgain onClick={playAgain} />
        </Message>
      )}
    </Stage>
  );
}

function Message({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center text-center text-lg">
      <h1 className="mb-4 text-4xl font-extrabold">{title}</h1>
      {children}
    </div>
  );
}

function PlayAgain({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mx-auto mt-8 rounded-2xl bg-white px-8 py-4 text-xl font-extrabold text-ink"
    >
      Rejoindre une autre partie
    </button>
  );
}
