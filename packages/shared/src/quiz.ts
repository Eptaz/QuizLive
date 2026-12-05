import { z } from 'zod';

/** Nombre de choix par question (QCM à 4 réponses, A à D). */
export const CHOICES_PER_QUESTION = 4;

export const ChoiceInputSchema = z.object({
  text: z.string().trim().min(1, 'Le choix ne peut pas être vide').max(120),
  isCorrect: z.boolean(),
});

export const QuestionInputSchema = z
  .object({
    text: z.string().trim().min(1, 'La question ne peut pas être vide').max(300),
    timeLimitS: z.number().int().min(5).max(120),
    choices: z.array(ChoiceInputSchema).length(CHOICES_PER_QUESTION),
  })
  .refine((q) => q.choices.filter((c) => c.isCorrect).length === 1, {
    message: 'Chaque question doit avoir exactement une bonne réponse',
    path: ['choices'],
  });

/** Ce que le front envoie pour créer ou remplacer un quiz. */
export const QuizInputSchema = z.object({
  title: z.string().trim().min(1, 'Donne un titre au quiz').max(120),
  description: z.string().trim().max(500).default(''),
  questions: z.array(QuestionInputSchema).min(1, 'Ajoute au moins une question').max(50),
});

export type ChoiceInput = z.infer<typeof ChoiceInputSchema>;
export type QuestionInput = z.infer<typeof QuestionInputSchema>;
/** Ce que le front envoie (description facultative). */
export type QuizInput = z.input<typeof QuizInputSchema>;
/** Ce qu'on obtient après validation (description remplie par défaut). */
export type QuizData = z.output<typeof QuizInputSchema>;

/** Résumé d'un quiz pour la liste. */
export interface QuizSummary {
  id: number;
  title: string;
  description: string;
  questionCount: number;
  createdAt: string;
}

/** Quiz complet, avec les bonnes réponses : réservé à l'éditeur et au serveur. */
export interface QuizDetail {
  id: number;
  title: string;
  description: string;
  questions: {
    id: number;
    text: string;
    timeLimitS: number;
    choices: { id: number; text: string; isCorrect: boolean }[];
  }[];
}
