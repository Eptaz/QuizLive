import type { Server } from 'socket.io';
import { z } from 'zod';
import {
  HostCreateSchema,
  PlayerAnswerSchema,
  PlayerJoinSchema,
  type Ack,
  type ClientToServerEvents,
  type QuizDetail,
  type ServerToClientEvents,
} from '@quizlive/shared';
import { GameError, type Game } from './Game';
import { GameManager } from './GameManager';

export type QuizServer = Server<ClientToServerEvents, ServerToClientEvents>;

interface Deps {
  loadQuiz: (id: number) => Promise<QuizDetail | null>;
  saveResults: (game: Game) => Promise<void>;
  log: { error: (obj: unknown, msg?: string) => void };
}

/** Chaque partie a sa « room » Socket.IO : un message envoyé à la room part à tous ses membres. */
const room = (code: string) => `game:${code}`;

export function registerGameSockets(io: QuizServer, deps: Deps) {
  const manager = new GameManager();

  /**
   * Exécute un handler et répond au client via l'ack :
   * { ok: true, ...données } en cas de succès, { ok: false, error } sinon.
   */
  async function handle<T extends object>(ack: (res: Ack<T>) => void, fn: () => T | Promise<T>) {
    if (typeof ack !== 'function') return; // client mal formé
    try {
      ack({ ok: true, ...(await fn()) });
    } catch (err) {
      if (err instanceof GameError) return ack({ ok: false, error: err.message });
      if (err instanceof z.ZodError)
        return ack({ ok: false, error: err.issues[0]?.message ?? 'Données invalides' });
      deps.log.error(err, 'Erreur dans un handler Socket.IO');
      ack({ ok: false, error: 'Erreur interne du serveur' });
    }
  }

  io.on('connection', (socket) => {
    const hostedGame = () => {
      const game = manager.findByHost(socket.id);
      if (!game) throw new GameError("Tu n'animes aucune partie");
      return game;
    };

    socket.on('host:create', (payload, ack) =>
      handle(ack, async () => {
        const { quizId } = HostCreateSchema.parse(payload);
        if (manager.findByHost(socket.id)) throw new GameError('Tu animes déjà une partie');
        const quiz = await deps.loadQuiz(quizId);
        if (!quiz) throw new GameError('Quiz introuvable');
        if (quiz.questions.length === 0) throw new GameError('Ce quiz ne contient aucune question');

        const game = manager.create(
          quiz,
          socket.id,
          (code) =>
            (event, ...args) =>
              io.to(room(code)).emit(event, ...args),
          (g) => {
            deps.saveResults(g).catch((err) => deps.log.error(err, 'Sauvegarde des résultats'));
          },
        );
        await socket.join(room(game.code));
        return { code: game.code, quizTitle: quiz.title };
      }),
    );

    socket.on('host:start', (ack) => handle(ack, () => (hostedGame().start(), {})));
    socket.on('host:next', (ack) => handle(ack, () => (hostedGame().next(), {})));

    socket.on('player:join', (payload, ack) =>
      handle(ack, async () => {
        const { code, nickname } = PlayerJoinSchema.parse(payload);
        const game = manager.get(code);
        if (!game) throw new GameError('Aucune partie avec ce code');
        if (manager.findByPlayer(socket.id)) throw new GameError('Tu es déjà dans une partie');
        // On rejoint la room avant addPlayer pour recevoir le premier lobby:update.
        await socket.join(room(code));
        try {
          game.addPlayer(socket.id, nickname);
        } catch (err) {
          await socket.leave(room(code));
          throw err;
        }
        return { quizTitle: game.quiz.title };
      }),
    );

    socket.on('player:answer', (payload, ack) =>
      handle(ack, () => {
        const { choiceId } = PlayerAnswerSchema.parse(payload);
        const game = manager.findByPlayer(socket.id);
        if (!game) throw new GameError("Tu n'es dans aucune partie");
        game.answer(socket.id, choiceId);
        return {};
      }),
    );

    socket.on('disconnect', () => {
      const hosted = manager.findByHost(socket.id);
      if (hosted) {
        io.to(room(hosted.code)).emit('game:closed', { reason: "L'animateur a quitté la partie" });
        io.in(room(hosted.code)).socketsLeave(room(hosted.code));
        manager.remove(hosted.code);
        return;
      }
      manager.findByPlayer(socket.id)?.removePlayer(socket.id);
    });
  });
}
