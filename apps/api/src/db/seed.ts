// Ajoute un quiz de démonstration : pnpm db:seed
import type { QuizInput } from '@quizlive/shared';
import { db, pool } from './index';
import { createQuiz } from './quizzes';

const q = (
  text: string,
  answers: [string, string, string, string],
  correct: number,
  timeLimitS = 20,
) => ({
  text,
  timeLimitS,
  choices: answers.map((a, i) => ({ text: a, isCorrect: i === correct })),
});

const demo: QuizInput = {
  title: 'Le web, de HTML à HTTP',
  description: 'Un échauffement pour tester une partie.',
  questions: [
    q('Que signifie le « T » de HTTP ?', ['Transfer', 'Text', 'Transport', 'Tunnel'], 0),
    q(
      'Quelle API HTML5 permet de dessiner en JavaScript ?',
      ['<svg>', '<canvas>', '<draw>', '<paint>'],
      1,
    ),
    q('Quel code HTTP signifie « ressource introuvable » ?', ['200', '301', '404', '500'], 2, 15),
    q(
      'Quel protocole garde une connexion ouverte dans les deux sens ?',
      ['FTP', 'SMTP', 'DNS', 'WebSocket'],
      3,
    ),
    q(
      'En quelle année HTML5 est-il devenu une recommandation du W3C ?',
      ['2008', '2011', '2014', '2017'],
      2,
    ),
  ],
};

const id = await createQuiz(db, demo);
console.log(`Quiz de démo créé (id ${id})`);
await pool.end();
