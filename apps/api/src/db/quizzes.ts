import { asc, count, desc, eq, inArray } from 'drizzle-orm';
import {
  QuizInputSchema,
  type LeaderboardEntry,
  type QuizData,
  type QuizDetail,
  type QuizInput,
  type QuizSummary,
} from '@quizlive/shared';
import type { Db } from './index';
import { choices, gamePlayers, games, questions, quizzes } from './schema';

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

export async function listQuizzes(db: Db): Promise<QuizSummary[]> {
  const rows = await db
    .select({
      id: quizzes.id,
      title: quizzes.title,
      description: quizzes.description,
      createdAt: quizzes.createdAt,
      questionCount: count(questions.id),
    })
    .from(quizzes)
    .leftJoin(questions, eq(questions.quizId, quizzes.id))
    .groupBy(quizzes.id)
    .orderBy(desc(quizzes.createdAt));

  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}

export async function getQuiz(db: Db, id: number): Promise<QuizDetail | null> {
  const [quiz] = await db.select().from(quizzes).where(eq(quizzes.id, id));
  if (!quiz) return null;

  const questionRows = await db
    .select()
    .from(questions)
    .where(eq(questions.quizId, id))
    .orderBy(asc(questions.position));

  const choiceRows = questionRows.length
    ? await db
        .select()
        .from(choices)
        .where(
          inArray(
            choices.questionId,
            questionRows.map((q) => q.id),
          ),
        )
        .orderBy(asc(choices.position))
    : [];

  return {
    id: quiz.id,
    title: quiz.title,
    description: quiz.description,
    questions: questionRows.map((q) => ({
      id: q.id,
      text: q.text,
      timeLimitS: q.timeLimitS,
      choices: choiceRows
        .filter((c) => c.questionId === q.id)
        .map((c) => ({ id: c.id, text: c.text, isCorrect: c.isCorrect })),
    })),
  };
}

async function insertQuestions(tx: Tx, quizId: number, data: QuizData) {
  for (const [position, q] of data.questions.entries()) {
    const [row] = await tx
      .insert(questions)
      .values({ quizId, position, text: q.text, timeLimitS: q.timeLimitS })
      .returning({ id: questions.id });
    await tx.insert(choices).values(
      q.choices.map((c, i) => ({
        questionId: row!.id,
        position: i,
        text: c.text,
        isCorrect: c.isCorrect,
      })),
    );
  }
}

/** Crée un quiz complet dans une transaction : tout est enregistré, ou rien. */
export async function createQuiz(db: Db, input: QuizInput): Promise<number> {
  const data = QuizInputSchema.parse(input);
  return db.transaction(async (tx) => {
    const [quiz] = await tx
      .insert(quizzes)
      .values({ title: data.title, description: data.description })
      .returning({ id: quizzes.id });
    await insertQuestions(tx, quiz!.id, data);
    return quiz!.id;
  });
}

/** Remplace le contenu d'un quiz. Renvoie false si le quiz n'existe pas. */
export async function replaceQuiz(db: Db, id: number, input: QuizInput): Promise<boolean> {
  const data = QuizInputSchema.parse(input);
  return db.transaction(async (tx) => {
    const updated = await tx
      .update(quizzes)
      .set({ title: data.title, description: data.description })
      .where(eq(quizzes.id, id))
      .returning({ id: quizzes.id });
    if (updated.length === 0) return false;
    // Les choix partent avec leurs questions grâce au ON DELETE CASCADE.
    await tx.delete(questions).where(eq(questions.quizId, id));
    await insertQuestions(tx, id, data);
    return true;
  });
}

export async function deleteQuiz(db: Db, id: number): Promise<boolean> {
  const deleted = await db.delete(quizzes).where(eq(quizzes.id, id)).returning({ id: quizzes.id });
  return deleted.length > 0;
}

export async function saveGameResults(
  db: Db,
  game: { quizId: number; code: string; startedAt: Date; leaderboard: LeaderboardEntry[] },
): Promise<void> {
  await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(games)
      .values({
        quizId: game.quizId,
        code: game.code,
        startedAt: game.startedAt,
        endedAt: new Date(),
      })
      .returning({ id: games.id });
    if (game.leaderboard.length === 0) return;
    await tx.insert(gamePlayers).values(
      game.leaderboard.map((p, i) => ({
        gameId: row!.id,
        nickname: p.nickname,
        finalScore: p.score,
        rank: i + 1,
      })),
    );
  });
}
