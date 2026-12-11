import Fastify from 'fastify';
import { Server } from 'socket.io';
import { z } from 'zod';
import { config } from './config';
import { db, pool } from './db';
import { getQuiz, saveGameResults } from './db/quizzes';
import { registerGameSockets, type QuizServer } from './game/socket';
import { quizRoutes } from './routes/quizzes';

const app = Fastify({ logger: true });

// Une erreur de validation Zod devient une réponse 400 lisible par le front.
app.setErrorHandler((err, req, reply) => {
  if (err instanceof z.ZodError) {
    return reply
      .code(400)
      .send({ error: err.issues[0]?.message ?? 'Données invalides', issues: err.issues });
  }
  req.log.error(err);
  const status = (err as { statusCode?: number }).statusCode ?? 500;
  return reply
    .code(status)
    .send({ error: status === 500 ? 'Erreur interne du serveur' : String(err) });
});

app.get('/api/health', async () => ({ status: 'ok' }));
await app.register(quizRoutes);

// Socket.IO se greffe sur le même serveur HTTP que Fastify (même port).
// Il répond sur /socket.io/ : d'abord en HTTP, puis il passe la connexion en WebSocket.
const io: QuizServer = new Server(app.server);
registerGameSockets(io, {
  loadQuiz: (id) => getQuiz(db, id),
  saveResults: (game) =>
    saveGameResults(db, {
      quizId: game.quiz.id,
      code: game.code,
      startedAt: game.startedAt,
      leaderboard: game.leaderboard(),
    }),
  log: app.log,
});

await app.listen({ port: config.port, host: '0.0.0.0' });

// Arrêt propre (Ctrl+C, ou docker stop qui envoie SIGTERM).
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    app.log.info(`${signal} reçu, arrêt du serveur`);
    io.close();
    await app.close();
    await pool.end();
    process.exit(0);
  });
}
