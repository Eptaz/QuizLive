import {
  computePoints,
  type GamePhase,
  type LeaderboardEntry,
  type PlayerInfo,
  type QuizDetail,
  type ServerToClientEvents,
} from '@quizlive/shared';

/** Erreur « métier » : son message est montré tel quel au joueur. */
export class GameError extends Error {}

/** Fonction qui diffuse un événement à tous les participants de la partie. */
export type GameEmitter = <E extends keyof ServerToClientEvents>(
  event: E,
  ...args: Parameters<ServerToClientEvents[E]>
) => void;

interface Player {
  id: string;
  nickname: string;
  score: number;
  lastPoints: number;
  connected: boolean;
  answer: { choiceId: number; at: number } | null;
}

const MAX_PLAYERS = 50;
/** Marge accordée après la fin du chrono, pour compenser la latence réseau. */
const LATENCY_GRACE_MS = 300;

/**
 * Une partie en cours. Toute la logique est ici, indépendante de Socket.IO :
 * le serveur est la seule source de vérité (phase, chrono, scores).
 *
 *   lobby ──start──> question ──fin du chrono / tout le monde a répondu──> result
 *                       ▲                                                  │
 *                       └─────────────────────── next ─────────────────────┤
 *                                                                          ▼
 *                                                                        ended
 */
export class Game {
  phase: GamePhase = 'lobby';
  readonly startedAt = new Date();

  private players = new Map<string, Player>();
  private questionIndex = -1;
  private questionStartedAt = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    readonly code: string,
    readonly hostId: string,
    readonly quiz: QuizDetail,
    private readonly emit: GameEmitter,
    private readonly onEnded: (game: Game) => void = () => {},
  ) {}

  private get currentQuestion() {
    return this.quiz.questions[this.questionIndex];
  }

  private get connectedPlayers() {
    return [...this.players.values()].filter((p) => p.connected);
  }

  get playerList(): PlayerInfo[] {
    return this.connectedPlayers.map(({ id, nickname }) => ({ id, nickname }));
  }

  hasPlayer(id: string) {
    return this.players.has(id);
  }

  addPlayer(id: string, nickname: string) {
    if (this.phase !== 'lobby') throw new GameError('La partie a déjà commencé');
    if (this.players.size >= MAX_PLAYERS) throw new GameError('La partie est complète');
    const taken = [...this.players.values()].some(
      (p) => p.nickname.toLowerCase() === nickname.toLowerCase(),
    );
    if (taken) throw new GameError('Ce pseudo est déjà pris');

    this.players.set(id, {
      id,
      nickname,
      score: 0,
      lastPoints: 0,
      connected: true,
      answer: null,
    });
    this.emit('lobby:update', { players: this.playerList });
  }

  removePlayer(id: string) {
    const player = this.players.get(id);
    if (!player) return;
    if (this.phase === 'lobby') {
      this.players.delete(id);
    } else {
      // En cours de partie, on garde son score pour le classement.
      player.connected = false;
    }
    this.emit('lobby:update', { players: this.playerList });
    if (this.phase === 'question') this.endQuestionIfEveryoneAnswered();
  }

  start() {
    if (this.phase !== 'lobby') throw new GameError('La partie a déjà commencé');
    if (this.players.size === 0) throw new GameError('Il faut au moins un joueur');
    this.showQuestion(0);
  }

  /** Passe à la question suivante, ou coupe le chrono de la question en cours. */
  next() {
    if (this.phase === 'question') return this.endQuestion();
    if (this.phase !== 'result') throw new GameError('Action impossible maintenant');
    if (this.questionIndex + 1 < this.quiz.questions.length) {
      this.showQuestion(this.questionIndex + 1);
    } else {
      this.end();
    }
  }

  answer(playerId: string, choiceId: number) {
    const player = this.players.get(playerId);
    const question = this.currentQuestion;
    if (!player) throw new GameError('Tu ne fais pas partie de cette partie');
    if (this.phase !== 'question' || !question) throw new GameError('Trop tard');
    if (player.answer) throw new GameError('Tu as déjà répondu');
    if (!question.choices.some((c) => c.id === choiceId)) throw new GameError('Choix inconnu');

    const now = Date.now();
    const endsAt = this.questionStartedAt + question.timeLimitS * 1000;
    if (now > endsAt + LATENCY_GRACE_MS) throw new GameError('Trop tard');

    player.answer = { choiceId, at: now };
    const answered = this.connectedPlayers.filter((p) => p.answer).length;
    this.emit('answers:count', { answered, total: this.connectedPlayers.length });
    this.endQuestionIfEveryoneAnswered();
  }

  leaderboard(): LeaderboardEntry[] {
    return [...this.players.values()]
      .map(({ id, nickname, score, lastPoints }) => ({ id, nickname, score, lastPoints }))
      .sort((a, b) => b.score - a.score);
  }

  /** À appeler quand la partie est abandonnée, pour ne pas laisser de chrono actif. */
  dispose() {
    clearTimeout(this.timer);
  }

  private showQuestion(index: number) {
    const question = this.quiz.questions[index];
    if (!question) throw new GameError('Question introuvable');

    this.questionIndex = index;
    this.phase = 'question';
    this.questionStartedAt = Date.now();
    for (const p of this.players.values()) p.answer = null;

    const timeLimitMs = question.timeLimitS * 1000;
    this.emit('question:show', {
      index,
      total: this.quiz.questions.length,
      text: question.text,
      // On n'envoie surtout pas isCorrect au navigateur.
      choices: question.choices.map(({ id, text }) => ({ id, text })),
      timeLimitMs,
      endsAt: this.questionStartedAt + timeLimitMs,
    });

    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.endQuestion(), timeLimitMs + LATENCY_GRACE_MS);
  }

  private endQuestionIfEveryoneAnswered() {
    const connected = this.connectedPlayers;
    if (connected.length > 0 && connected.every((p) => p.answer)) this.endQuestion();
  }

  private endQuestion() {
    const question = this.currentQuestion;
    if (this.phase !== 'question' || !question) return;
    clearTimeout(this.timer);
    this.phase = 'result';

    const correct = question.choices.find((c) => c.isCorrect)!;
    const distribution: Record<number, number> = {};
    for (const c of question.choices) distribution[c.id] = 0;

    for (const p of this.players.values()) {
      p.lastPoints = 0;
      if (!p.answer) continue;
      distribution[p.answer.choiceId] = (distribution[p.answer.choiceId] ?? 0) + 1;
      if (p.answer.choiceId === correct.id) {
        p.lastPoints = computePoints(
          p.answer.at - this.questionStartedAt,
          question.timeLimitS * 1000,
        );
        p.score += p.lastPoints;
      }
    }

    this.emit('question:result', {
      correctChoiceId: correct.id,
      leaderboard: this.leaderboard(),
      distribution,
    });
  }

  private end() {
    this.phase = 'ended';
    clearTimeout(this.timer);
    this.emit('game:end', { leaderboard: this.leaderboard() });
    this.onEnded(this);
  }
}
