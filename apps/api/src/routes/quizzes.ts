import type { FastifyInstance } from 'fastify';
import { QuizInputSchema } from '@quizlive/shared';
import { db } from '../db';
import { createQuiz, deleteQuiz, getQuiz, listQuizzes, replaceQuiz } from '../db/quizzes';

type WithId = { Params: { id: string } };

function parseId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// TODO(auth) : réserver la lecture complète, la modification et la suppression
// au propriétaire du quiz quand les comptes seront en place.
export async function quizRoutes(app: FastifyInstance) {
  app.get('/api/quizzes', async () => listQuizzes(db));

  app.get<WithId>('/api/quizzes/:id', async (req, reply) => {
    const id = parseId(req.params.id);
    const quiz = id && (await getQuiz(db, id));
    if (!quiz) return reply.code(404).send({ error: 'Quiz introuvable' });
    return quiz;
  });

  app.post('/api/quizzes', async (req, reply) => {
    const input = QuizInputSchema.parse(req.body);
    const id = await createQuiz(db, input);
    return reply.code(201).send({ id });
  });

  app.put<WithId>('/api/quizzes/:id', async (req, reply) => {
    const id = parseId(req.params.id);
    const input = QuizInputSchema.parse(req.body);
    if (!id || !(await replaceQuiz(db, id, input))) {
      return reply.code(404).send({ error: 'Quiz introuvable' });
    }
    return { id };
  });

  app.delete<WithId>('/api/quizzes/:id', async (req, reply) => {
    const id = parseId(req.params.id);
    if (!id || !(await deleteQuiz(db, id))) {
      return reply.code(404).send({ error: 'Quiz introuvable' });
    }
    return reply.code(204).send();
  });
}
