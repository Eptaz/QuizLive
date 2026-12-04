# QuizLive

> Nom provisoire

## Description

QuizLive est une application web de quiz multijoueur en temps réel, dans l'esprit de Kahoot.

Un utilisateur crée un quiz depuis un éditeur en ligne, puis lance une partie. Un code de partie s'affiche sur l'écran de l'hôte (vidéoprojecteur, TV, ordinateur). Les joueurs rejoignent depuis leur téléphone avec ce code et un pseudo, sans avoir à créer de compte. Les questions s'affichent en même temps pour tout le monde, chaque joueur répond sur son téléphone, et les points dépendent de la justesse et de la rapidité de la réponse. Un classement apparaît après chaque question, et un podium à la fin de la partie.

Le projet met en œuvre plusieurs notions HTML5 :

- **WebSocket** (via Socket.IO) pour la communication en temps réel entre l'hôte, le serveur et les joueurs
- **Canvas** et animations CSS pour le compte à rebours et le podium
- **Audio HTML5** pour les effets sonores et la musique d'ambiance
- **Drag & drop** pour réordonner les questions dans l'éditeur
- **Design responsive**, avec une interface joueur pensée pour mobile

## Membres de l'équipe

Nous travaillons tous les deux sur le front-end et le back-end. Le travail est réparti par fonctionnalité : chacun développe sa partie de bout en bout, de l'interface React jusqu'à la base de données.

| Membre        | Fonctionnalités prises en charge (front-end et back-end)                                                                                                |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Johan Ondet   | Partie en direct : moteur de jeu temps réel (Socket.IO), écran de l'animateur, écran du joueur, calcul des scores ; intégration continue et déploiement |
| Nathan Loison | Gestion des quiz : éditeur, liste des quiz, routes de l'API et base de données associées ; comptes et connexion des créateurs de quiz                   |

Le contrat entre front-end et back-end (types de données et événements temps réel) est défini ensemble, dans un package partagé. Chaque modification est relue par l'autre membre avant d'être intégrée.

## Technologies utilisées

| Couche    | Technologie       | Rôle                                                            |
| --------- | ----------------- | --------------------------------------------------------------- |
| Langage   | TypeScript 6      | Typage commun au front et au back                               |
| Front-end | React 19 + Vite 8 | Interface utilisateur (application monopage)                    |
|           | React Router 8    | Navigation entre les pages                                      |
|           | TanStack Query    | Appels à l'API et mise en cache                                 |
|           | Tailwind CSS 4    | Mise en forme                                                   |
| Back-end  | Node.js 26 (LTS)  | Environnement d'exécution du serveur                            |
|           | Fastify 5         | API REST                                                        |
|           | Socket.IO         | Communication temps réel (parties en direct)                    |
| Données   | PostgreSQL        | Base de données relationnelle                                   |
|           | Drizzle ORM       | Accès à la base et migrations SQL                               |
|           | Zod               | Validation des données, partagée entre front et back            |
| Qualité   | Vitest            | Tests unitaires                                                 |
|           | ESLint + Prettier | Qualité et formatage du code                                    |
| Outillage | pnpm (workspaces) | Monorepo front + back + code partagé                            |
|           | GitHub Actions    | Intégration continue (lint, tests, build à chaque pull request) |
|           | Docker            | Conteneurisation pour le déploiement                            |

### Pourquoi ces choix

- **Front et back séparés** : React côté client et une API Node côté serveur. Chaque partie peut être développée, testée et déployée indépendamment.
- **Un seul dépôt (monorepo)** : les types et schémas de validation sont écrits une seule fois et utilisés des deux côtés, ce qui évite les incohérences entre ce que le front envoie et ce que l'API attend.
- **PostgreSQL** : les données du projet sont fortement liées entre elles (un quiz contient des questions, une question a des choix, une partie a des joueurs). Une base relationnelle est donc adaptée.
- **Le serveur fait autorité** : les bonnes réponses ne sont jamais envoyées au navigateur avant la fin d'une question, et le temps de réponse est mesuré côté serveur. Un joueur ne peut donc pas tricher en inspectant le trafic réseau ou en modifiant l'horloge de son téléphone.

## Architecture

```
[Écran hôte]   ──┐
[Téléphones]   ──┼── HTTP (REST) + WebSocket ──> [API Node.js / Fastify] ──> [PostgreSQL]
[Éditeur quiz] ──┘                                 état des parties          comptes, quiz,
                                                   en cours (mémoire)        historique
```

Les quiz, les comptes et l'historique des parties sont stockés en base. L'état d'une partie en cours (joueurs connectés, question affichée, scores) reste en mémoire dans le serveur pour la rapidité, et n'est enregistré en base qu'à la fin de la partie.

### Structure du dépôt

```
quizlive/
├── apps/
│   ├── web/          # Front-end React
│   └── api/          # Back-end Node.js
├── packages/
│   └── shared/       # Types et schémas communs
└── .github/workflows/  # Intégration continue
```

## Fonctionnalités

### Prévues pour le prototype

- [ ] Création de compte et connexion (pour les créateurs de quiz)
- [ ] Éditeur de quiz : questions à choix multiples (4 choix), temps limite par question, réorganisation par glisser-déposer
- [ ] Lancement d'une partie avec un code unique
- [ ] Salle d'attente où les joueurs rejoignent avec un pseudo
- [ ] Questions en direct, avec compte à rebours (canvas)
- [ ] Score selon la justesse et la rapidité
- [ ] Classement après chaque question, podium final
- [ ] Effets sonores (Web Audio API)

### Pistes d'amélioration

- [ ] Images et extraits audio dans les questions
- [ ] QR code pour rejoindre la partie
- [ ] Historique et statistiques des parties
