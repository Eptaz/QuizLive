import { z } from 'zod';

/** Code de partie : 6 caractères sans les lettres ambiguës (0/O, 1/I/L). */
export const GAME_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const GAME_CODE_LENGTH = 6;

export const MAX_POINTS = 1000;

/**
 * Points gagnés pour une bonne réponse.
 *
 * Formule : points = 1000 × (1 − (t / T) / 2)
 *   t = temps mis pour répondre, T = temps limite de la question.
 * Répondre tout de suite (t = 0) rapporte 1000 points,
 * répondre à la dernière seconde (t = T) en rapporte 500.
 * Une mauvaise réponse rapporte 0.
 */
export function computePoints(elapsedMs: number, timeLimitMs: number): number {
  const ratio = Math.min(Math.max(elapsedMs / timeLimitMs, 0), 1);
  return Math.round(MAX_POINTS * (1 - ratio / 2));
}

/* ---------- Schémas des messages envoyés par les clients ---------- */

export const HostCreateSchema = z.object({ quizId: z.number().int().positive() });

export const PlayerJoinSchema = z.object({
  code: z.string().trim().toUpperCase().length(GAME_CODE_LENGTH, 'Le code fait 6 caractères'),
  nickname: z.string().trim().min(1, 'Choisis un pseudo').max(20, '20 caractères maximum'),
});

export const PlayerAnswerSchema = z.object({ choiceId: z.number().int() });

export type HostCreatePayload = z.infer<typeof HostCreateSchema>;
export type PlayerJoinPayload = z.input<typeof PlayerJoinSchema>;
export type PlayerAnswerPayload = z.infer<typeof PlayerAnswerSchema>;

/* ---------- Données envoyées par le serveur ---------- */

export type GamePhase = 'lobby' | 'question' | 'result' | 'ended';

export interface PlayerInfo {
  id: string;
  nickname: string;
}

export interface LeaderboardEntry {
  id: string;
  nickname: string;
  score: number;
  /** Points gagnés à la dernière question. */
  lastPoints: number;
}

/** Une question telle que les joueurs la voient : sans la bonne réponse. */
export interface PublicQuestion {
  index: number;
  total: number;
  text: string;
  choices: { id: number; text: string }[];
  timeLimitMs: number;
  /** Heure de fin (timestamp en ms) fixée par le serveur. */
  endsAt: number;
}

export interface QuestionResult {
  correctChoiceId: number;
  leaderboard: LeaderboardEntry[];
  /** Combien de joueurs ont choisi chaque réponse (clé = id du choix). */
  distribution: Record<number, number>;
}

/** Réponse standard des « acknowledgements » Socket.IO. */
export type Ack<T = object> = ({ ok: true } & T) | { ok: false; error: string };

/* ---------- Contrat des événements Socket.IO ---------- */

export interface ClientToServerEvents {
  'host:create': (
    payload: HostCreatePayload,
    ack: (res: Ack<{ code: string; quizTitle: string }>) => void,
  ) => void;
  'host:start': (ack: (res: Ack) => void) => void;
  'host:next': (ack: (res: Ack) => void) => void;
  'player:join': (
    payload: PlayerJoinPayload,
    ack: (res: Ack<{ quizTitle: string }>) => void,
  ) => void;
  'player:answer': (payload: PlayerAnswerPayload, ack: (res: Ack) => void) => void;
}

export interface ServerToClientEvents {
  'lobby:update': (payload: { players: PlayerInfo[] }) => void;
  'question:show': (payload: PublicQuestion) => void;
  'answers:count': (payload: { answered: number; total: number }) => void;
  'question:result': (payload: QuestionResult) => void;
  'game:end': (payload: { leaderboard: LeaderboardEntry[] }) => void;
  'game:closed': (payload: { reason: string }) => void;
}
