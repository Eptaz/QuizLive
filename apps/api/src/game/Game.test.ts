import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { QuizDetail } from '@quizlive/shared';
import { Game, GameError, type GameEmitter } from './Game';

const quiz: QuizDetail = {
  id: 1,
  title: 'Test',
  description: '',
  questions: [
    {
      id: 10,
      text: 'Q1',
      timeLimitS: 20,
      choices: [
        { id: 100, text: 'A', isCorrect: true },
        { id: 101, text: 'B', isCorrect: false },
        { id: 102, text: 'C', isCorrect: false },
        { id: 103, text: 'D', isCorrect: false },
      ],
    },
    {
      id: 11,
      text: 'Q2',
      timeLimitS: 10,
      choices: [
        { id: 110, text: 'A', isCorrect: false },
        { id: 111, text: 'B', isCorrect: true },
        { id: 112, text: 'C', isCorrect: false },
        { id: 113, text: 'D', isCorrect: false },
      ],
    },
  ],
};

describe('Game', () => {
  let emit: Mock<(event: string, payload: unknown) => void>;
  let onEnded: Mock<() => void>;
  let game: Game;

  beforeEach(() => {
    // Les « faux timers » contrôlent Date.now() et setTimeout : on avance le temps à la main.
    vi.useFakeTimers();
    emit = vi.fn();
    onEnded = vi.fn();
    game = new Game('ABC234', 'host', quiz, emit as unknown as GameEmitter, onEnded);
  });

  afterEach(() => {
    game.dispose();
    vi.useRealTimers();
  });

  // Dernier contenu envoyé pour un événement donné (typé « any » pour simplifier les tests).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const lastEvent = (name: string): any => emit.mock.calls.filter(([e]) => e === name).at(-1)?.[1];

  it('refuse un pseudo déjà pris, sans tenir compte des majuscules', () => {
    game.addPlayer('p1', 'Jojo');
    expect(() => game.addPlayer('p2', 'JOJO')).toThrow(GameError);
  });

  it('ne démarre pas sans joueur', () => {
    expect(() => game.start()).toThrow('Il faut au moins un joueur');
  });

  it("n'envoie jamais la bonne réponse avec la question", () => {
    game.addPlayer('p1', 'Jojo');
    game.start();
    const question = lastEvent('question:show');
    expect(question.choices[0]).not.toHaveProperty('isCorrect');
  });

  it('donne plus de points à qui répond vite', () => {
    game.addPlayer('fast', 'Rapide');
    game.addPlayer('slow', 'Lent');
    game.start();

    game.answer('fast', 100); // t = 0 s
    vi.advanceTimersByTime(10_000);
    game.answer('slow', 100); // t = 10 s sur 20 s

    const result = lastEvent('question:result');
    expect(result.correctChoiceId).toBe(100);
    expect(result.leaderboard.map((p: { score: number }) => p.score)).toEqual([1000, 750]);
  });

  it('termine la question quand le chrono est écoulé', () => {
    game.addPlayer('p1', 'Jojo');
    game.start();
    vi.advanceTimersByTime(21_000);
    expect(game.phase).toBe('result');
    expect(() => game.answer('p1', 100)).toThrow('Trop tard');
  });

  it('enchaîne les questions puis termine la partie', () => {
    game.addPlayer('p1', 'Jojo');
    game.start();
    game.answer('p1', 101); // mauvaise réponse
    game.next();
    expect(lastEvent('question:show').index).toBe(1);
    game.answer('p1', 111);
    game.next();
    expect(game.phase).toBe('ended');
    expect(onEnded).toHaveBeenCalledOnce();
    expect(lastEvent('game:end').leaderboard[0].score).toBe(1000);
  });
});
