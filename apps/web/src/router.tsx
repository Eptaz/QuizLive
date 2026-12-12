import { createBrowserRouter } from 'react-router';
import { Layout } from './components/Layout';
import { NotFoundPage } from './pages/NotFoundPage';

/**
 * Routes de l'application. C'est une SPA : le serveur renvoie toujours index.html,
 * et React Router choisit la page à afficher selon l'URL, sans recharger.
 */
export const router = createBrowserRouter([
  // Écrans de gestion : en-tête commun, fond clair
  {
    element: <Layout />,
    children: [{ path: '*', element: <NotFoundPage /> }],
  },
]);
