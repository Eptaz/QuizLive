import { useEffect, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import type {
  LeaderboardEntry,
  PlayerInfo,
  PublicQuestion,
  QuestionResult,
} from '@quizlive/shared';
import { ChoiceTile } from '../components/ChoiceTile';
import { Countdown } from '../components/Countdown';
import { Stage } from '../components/Layout';
import { Leaderboard } from '../components/Leaderboard';
import { Podium } from '../components/Podium';
import { unwrap, useSocket } from '../lib/socket';
import { sounds, unlockAudio } from '../lib/sound';

/**
 * Étapes de l'écran hôte. « board » (classement) est une étape locale :
 * l'hôte l'affiche entre deux questions sans rien demander au serveur.
 */
type Step = 'connecting' | 'lobby' | 'question' | 'result' | 'board' | 'ended' | 'closed';

/** Question reçue + heure de fin calculée avec l'horloge locale. */
type LiveQuestion = PublicQuestion & { localEndsAt: number };

export function HostPage() {
  const { quizId } = useParams();
  const socket = useSocket();

  const [step, setStep] = useState<Step>('connecting');
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [quizTitle, setQuizTitle] = useState('');
  const [players, setPlayers] = useState<PlayerInfo[]>([]);
  const [question, setQuestion] = useState<LiveQuestion | null>(null);
  const [answered, setAnswered] = useState(0);
  const [result, setResult] = useState<QuestionResult | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);

  useEffect(() => {
    socket.on('lobby:update', ({ players }) => setPlayers(players));
    socket.on('question:show', (q) => {
      // On ne se fie pas à l'horloge du serveur (elle peut être décalée de celle du PC) :
      // fin locale = maintenant + durée. Le serveur reste juge du temps réel.
      setQuestion({ ...q, localEndsAt: Date.now() + q.timeLimitMs });
      setAnswered(0);
      setResult(null);
      setStep('question');
    });
    socket.on('answers:count', ({ answered }) => setAnswered(answered));
    socket.on('question:result', (r) => {
      setResult(r);
      setLeaderboard(r.leaderboard);
      setStep('result');
    });
    socket.on('game:end', ({ leaderboard }) => {
      setLeaderboard(leaderboard);
      setStep('ended');
      sounds.fanfare();
    });
    socket.on('disconnect', () => setStep((s) => (s === 'ended' ? s : 'closed')));

    const create = async () => {
      try {
        const res = unwrap(await socket.emitWithAck('host:create', { quizId: Number(quizId) }));
        setCode(res.code);
        setQuizTitle(res.quizTitle);
        setStep('lobby');
      } catch (err) {
        setError((err as Error).message);
      }
    };
    if (socket.connected) void create();
    else socket.once('connect', create);

    // Ce composant est le seul à écouter ce socket : on peut tout retirer en partant.
    return () => {
      socket.removeAllListeners();
    };
  }, [socket, quizId]);

  async function send(event: 'host:start' | 'host:next') {
    unlockAudio(); // un clic est nécessaire pour autoriser le son
    try {
      unwrap(await socket.emitWithAck(event));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (error && step === 'connecting') {
    return (
      <Stage>
        <Centered>
          <p className="text-3xl font-bold">{error}</p>
          <BackLink />
        </Centered>
      </Stage>
    );
  }

  return (
    <Stage>
      {step === 'connecting' && (
        <Centered>
          <p className="text-2xl font-semibold">Création de la partie…</p>
        </Centered>
      )}

      {step === 'closed' && (
        <Centered>
          <p className="text-3xl font-bold">La connexion au serveur a été perdue.</p>
          <p className="text-white/70">La partie est terminée pour tous les joueurs.</p>
          <BackLink />
        </Centered>
      )}

      {step === 'lobby' && (
        <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center gap-10 text-center">
          <div>
            <p className="text-xl text-white/80">
              Va sur <strong className="text-white">{window.location.host}</strong> et entre le code
            </p>
            <div className="mt-5 flex justify-center gap-2 sm:gap-3" aria-label={`Code ${code}`}>
              {code.split('').map((char, i) => (
                <span
                  key={i}
                  className="animate-tile grid h-20 w-14 place-items-center rounded-2xl bg-white text-5xl font-extrabold text-ink shadow-[0_6px_0_var(--color-stage-deep)] sm:h-28 sm:w-20 sm:text-7xl"
                  style={{ animationDelay: `${i * 70}ms` }}
                >
                  {char}
                </span>
              ))}
            </div>
            <p className="mt-6 text-white/70">{quizTitle}</p>
          </div>

          <div className="w-full">
            <p className="text-lg font-semibold">
              {players.length === 0
                ? 'En attente des joueurs…'
                : `${players.length} joueur${players.length > 1 ? 's' : ''} dans la partie`}
            </p>
            <ul className="mt-4 flex flex-wrap justify-center gap-2">
              {players.map((p) => (
                <li key={p.id} className="rounded-full bg-stage-deep px-4 py-2 text-lg font-bold">
                  {p.nickname}
                </li>
              ))}
            </ul>
          </div>

          <button
            type="button"
            onClick={() => send('host:start')}
            disabled={players.length === 0}
            className="rounded-2xl bg-choice-b px-10 py-4 text-2xl font-extrabold text-ink hover:brightness-105 disabled:opacity-40"
          >
            Lancer la partie
          </button>
          {error && <p className="font-semibold text-choice-b">{error}</p>}
        </div>
      )}

      {(step === 'question' || step === 'result') && question && (
        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6">
          <div className="flex items-center justify-between text-lg font-semibold text-white/80">
            <span>
              Question {question.index + 1} sur {question.total}
            </span>
            {step === 'question' && (
              <span className="tabular">
                {answered} / {players.length} réponse{answered > 1 ? 's' : ''}
              </span>
            )}
          </div>

          <div className="flex flex-1 items-center gap-8">
            <h1 className="flex-1 text-4xl leading-tight font-extrabold sm:text-6xl">
              {question.text}
            </h1>
            {step === 'question' && (
              <Countdown
                endsAt={question.localEndsAt}
                durationMs={question.timeLimitMs}
                size={180}
                onSecond={(s) => s > 0 && s <= 5 && sounds.tick()}
              />
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {question.choices.map((c, i) => (
              <ChoiceTile
                key={c.id}
                index={i}
                text={c.text}
                size="lg"
                reveal={
                  result ? (c.id === result.correctChoiceId ? 'correct' : 'wrong') : undefined
                }
                count={result ? (result.distribution[c.id] ?? 0) : undefined}
              />
            ))}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                step === 'result' && question.index + 1 < question.total
                  ? setStep('board')
                  : send('host:next')
              }
              className={`rounded-2xl px-8 py-4 text-xl font-extrabold ${
                step === 'result'
                  ? 'bg-choice-b text-ink hover:brightness-105'
                  : 'bg-stage-deep text-white hover:bg-white/10'
              }`}
            >
              {step === 'question'
                ? 'Arrêter le chrono'
                : question.index + 1 < question.total
                  ? 'Voir le classement'
                  : 'Voir le podium'}
            </button>
          </div>
        </div>
      )}

      {step === 'board' && question && (
        <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-8">
          <h1 className="text-5xl font-extrabold">Classement</h1>
          <div className="w-full">
            <Leaderboard entries={leaderboard} />
          </div>
          <button
            type="button"
            onClick={() => send('host:next')}
            className="rounded-2xl bg-choice-b px-10 py-4 text-2xl font-extrabold text-ink hover:brightness-105"
          >
            Question suivante
          </button>
        </div>
      )}

      {step === 'ended' && (
        <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center gap-12">
          <h1 className="text-5xl font-extrabold">Podium</h1>
          <Podium leaderboard={leaderboard} />
          {leaderboard.length > 3 && (
            <div className="w-full max-w-xl">
              <Leaderboard entries={leaderboard.slice(3)} limit={7} />
            </div>
          )}
          <BackLink />
        </div>
      )}
    </Stage>
  );
}

function Centered({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      {children}
    </div>
  );
}

function BackLink() {
  return (
    <Link
      to="/quizzes"
      className="rounded-full bg-white px-6 py-3 font-bold text-ink hover:bg-chalk"
    >
      Retour à mes quiz
    </Link>
  );
}
