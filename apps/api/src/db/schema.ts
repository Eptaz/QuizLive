import { boolean, integer, pgTable, text, timestamp, varchar } from 'drizzle-orm/pg-core';

const id = () => integer('id').primaryKey().generatedAlwaysAsIdentity();
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

/** Créateurs de quiz. Les joueurs n'ont pas de compte. */
export const users = pgTable('users', {
  id: id(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  createdAt: createdAt(),
});

/** Sessions de connexion (l'id est stocké dans un cookie httpOnly). */
export const sessions = pgTable('sessions', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
});

export const quizzes = pgTable('quizzes', {
  id: id(),
  // Nullable tant que l'authentification n'est pas en place.
  ownerId: integer('owner_id').references(() => users.id, { onDelete: 'set null' }),
  title: varchar('title', { length: 120 }).notNull(),
  description: text('description').notNull().default(''),
  createdAt: createdAt(),
});

export const questions = pgTable('questions', {
  id: id(),
  quizId: integer('quiz_id')
    .notNull()
    .references(() => quizzes.id, { onDelete: 'cascade' }),
  position: integer('position').notNull(),
  text: text('text').notNull(),
  timeLimitS: integer('time_limit_s').notNull(),
});

export const choices = pgTable('choices', {
  id: id(),
  questionId: integer('question_id')
    .notNull()
    .references(() => questions.id, { onDelete: 'cascade' }),
  position: integer('position').notNull(),
  text: varchar('text', { length: 120 }).notNull(),
  isCorrect: boolean('is_correct').notNull(),
});

/** Parties terminées (l'état d'une partie en cours reste en mémoire). */
export const games = pgTable('games', {
  id: id(),
  quizId: integer('quiz_id').references(() => quizzes.id, { onDelete: 'set null' }),
  code: varchar('code', { length: 6 }).notNull(),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
  endedAt: timestamp('ended_at', { withTimezone: true }).notNull(),
});

export const gamePlayers = pgTable('game_players', {
  id: id(),
  gameId: integer('game_id')
    .notNull()
    .references(() => games.id, { onDelete: 'cascade' }),
  nickname: varchar('nickname', { length: 20 }).notNull(),
  finalScore: integer('final_score').notNull(),
  rank: integer('rank').notNull(),
});
