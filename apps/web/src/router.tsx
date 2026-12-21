import { createBrowserRouter } from 'react-router';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { HostPage } from './pages/HostPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PlayPage } from './pages/PlayPage';
import { QuizEditorPage } from './pages/QuizEditorPage';
import { QuizListPage } from './pages/QuizListPage';

/**
 * Routes de l'application. C'est une SPA : le serveur renvoie toujours index.html,
 * et React Router choisit la page à afficher selon l'URL, sans recharger.
 */
export const router = createBrowserRouter([
  // Écrans de jeu : plein écran, fond « scène »
  { path: '/', element: <HomePage /> },
  { path: '/play', element: <PlayPage /> },
  { path: '/host/:quizId', element: <HostPage /> },

  // Écrans de gestion : en-tête commun, fond clair
  {
    element: <Layout />,
    children: [
      { path: '/quizzes', element: <QuizListPage /> },
      { path: '/quizzes/new', element: <QuizEditorPage /> },
      { path: '/quizzes/:id/edit', element: <QuizEditorPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
