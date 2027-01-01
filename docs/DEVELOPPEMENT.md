# Guide de développement

## Organisation du dépôt

```
quizlive/
├── apps/
│   ├── web/                    # Front-end React (Vite)
│   │   └── src/
│   │       ├── main.tsx        # Point d'entrée : React Query + routeur
│   │       ├── router.tsx      # Liste des pages et de leurs URL
│   │       ├── index.css       # Tailwind + couleurs et police du projet
│   │       ├── lib/            # api.ts (REST), socket.ts (temps réel), sound.ts, choices.ts
│   │       ├── components/     # Countdown (canvas), ChoiceTile, Leaderboard, Podium, Layout…
│   │       └── pages/          # Une page par écran
│   └── api/                    # Back-end Node (Fastify + Socket.IO)
│       ├── drizzle/            # Migrations SQL générées (versionnées)
│       └── src/
│           ├── index.ts        # Démarrage du serveur
│           ├── config.ts       # Lecture du .env
│           ├── db/             # Schéma Drizzle, requêtes, seed
│           ├── routes/         # Routes REST
│           └── game/           # Moteur de partie (Game.ts) + branchement Socket.IO
├── packages/
│   └── shared/                 # Contrat front/back : schémas Zod, types, événements
└── .github/workflows/ci.yml    # Intégration continue
```

## Les pages

| URL                                 | Page                                                | Pour qui  |
| ----------------------------------- | --------------------------------------------------- | --------- |
| `/`                                 | Accueil : saisir le code et un pseudo               | Joueur    |
| `/play`                             | Écran de jeu sur téléphone                          | Joueur    |
| `/quizzes`                          | Liste des quiz                                      | Animateur |
| `/quizzes/new`, `/quizzes/:id/edit` | Éditeur                                             | Animateur |
| `/host/:quizId`                     | Écran projeté : code, questions, classement, podium | Animateur |

## Comment le front parle au back

En développement, le navigateur ne parle qu'à Vite (port 5173). Vite relaie (`proxy` dans `vite.config.ts`) :

- `/api/...` vers l'API Node (port 3000) : requêtes REST classiques (liste, création, modification de quiz) ;
- `/socket.io/...` vers l'API aussi : connexion temps réel pour les parties.

Le navigateur croit donc tout recevoir de la même origine, ce qui évite les problèmes de CORS. En production, un reverse proxy (Nginx, Caddy, Traefik…) jouera exactement ce rôle.

## Le contrat partagé

Tout ce qui circule entre front et back est décrit dans `packages/shared` :

- `quiz.ts` : le format d'un quiz et ses règles de validation (Zod). Le front valide le formulaire avec ces schémas, et l'API revalide ce qu'elle reçoit avec les mêmes.
- `game.ts` : la liste des événements Socket.IO, avec le contenu de chacun, et la formule de score.

Si l'un de vous modifie ce package, le compilateur signale immédiatement tous les endroits à adapter, côté front comme côté back. **Toute modification du contrat se fait dans une PR relue par l'autre.**

## Déroulé d'une partie

```
Animateur                     Serveur                          Joueurs
   │ host:create {quizId} ──────>│                                 │
   │<──────── ack {code} ────────│                                 │
   │                             │<──── player:join {code, pseudo} │
   │<─────────────── lobby:update {players} ──────────────────────>│
   │ host:start ────────────────>│                                 │
   │<──── question:show {texte, choix SANS la bonne réponse} ─────>│
   │                             │<──────── player:answer {choix}  │
   │<─────────────── answers:count {answered, total} ─────────────>│
   │                 (fin du chrono ou tout le monde a répondu)    │
   │<──── question:result {bonne réponse, classement} ────────────>│
   │ host:next ─────────────────>│   … question suivante …         │
   │<──────────────── game:end {classement final} ────────────────>│
```

Le serveur est seul juge : il garde la bonne réponse, mesure le temps de réponse et calcule les points. La formule est dans `computePoints` (`packages/shared/src/game.ts`) :

> points = 1000 × (1 − (t / T) / 2), avec t le temps de réponse et T le temps limite.
> Réponse immédiate : 1000 points. Réponse à la dernière seconde : 500 points.

## Commandes utiles

Toutes se lancent depuis la racine du dépôt.

| Commande                      | Effet                                                                      |
| ----------------------------- | -------------------------------------------------------------------------- |
| `pnpm dev`                    | Lance l'API et le front en parallèle, avec rechargement automatique        |
| `pnpm lint`                   | Vérifie le code avec ESLint                                                |
| `pnpm format`                 | Reformate tout le code avec Prettier                                       |
| `pnpm typecheck`              | Vérifie les types TypeScript des 3 packages                                |
| `pnpm test`                   | Lance les tests Vitest                                                     |
| `pnpm build`                  | Construit le front pour la production (`apps/web/dist`)                    |
| `pnpm db:up` / `pnpm db:down` | Démarre / arrête PostgreSQL dans Docker                                    |
| `pnpm db:generate`            | Après une modification de `schema.ts` : génère le fichier SQL de migration |
| `pnpm db:migrate`             | Applique les migrations en attente à la base                               |
| `pnpm db:seed`                | Ajoute le quiz de démonstration                                            |

Pour ajouter une dépendance à un seul package : `pnpm --filter @quizlive/web add nom-du-paquet` (`--filter` désigne le package visé par son nom).

## Modifier la base de données

1. Modifier `apps/api/src/db/schema.ts`.
2. `pnpm db:generate` crée un nouveau fichier dans `apps/api/drizzle/`. Le relire : c'est le SQL qui sera exécuté.
3. `pnpm db:migrate` l'applique à ta base locale.
4. Commiter le schéma **et** le fichier de migration. L'autre n'aura qu'à lancer `pnpm db:migrate`.

## Travailler à deux sur GitHub

- On ne pousse jamais directement sur `main` : chacun travaille sur sa branche (`johan` ou `nathan`), puis ouvre une pull request relue par l'autre.
- La CI (lint, format, types, tests, build) doit être verte avant de fusionner.
- Messages de commit courts au format `type: description` (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`).
- Avant de commencer une tâche, créer ou s'assigner une issue, pour ne pas faire deux fois la même chose.

## Pistes pour la suite

- Authentification des créateurs de quiz (tables `users` et `sessions` déjà prêtes, voir les `TODO(auth)`).
- Reconnexion d'un joueur à la partie en cours (garder un identifiant de joueur dans `sessionStorage`).
- Images dans les questions, QR code pour rejoindre.
- Déploiement : Dockerfile pour l'API et le front, reverse proxy, base en production.
