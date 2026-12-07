import { randomInt } from 'node:crypto';
import { GAME_CODE_ALPHABET, GAME_CODE_LENGTH, type QuizDetail } from '@quizlive/shared';
import { Game, type GameEmitter } from './Game';

/** Registre des parties en cours, en mémoire. */
export class GameManager {
  private games = new Map<string, Game>();

  create(
    quiz: QuizDetail,
    hostId: string,
    emitterFor: (code: string) => GameEmitter,
    onEnded: (game: Game) => void,
  ): Game {
    const code = this.generateCode();
    const game = new Game(code, hostId, quiz, emitterFor(code), (g) => {
      this.games.delete(g.code);
      onEnded(g);
    });
    this.games.set(code, game);
    return game;
  }

  get(code: string) {
    return this.games.get(code);
  }

  findByHost(socketId: string) {
    return [...this.games.values()].find((g) => g.hostId === socketId);
  }

  findByPlayer(socketId: string) {
    return [...this.games.values()].find((g) => g.hasPlayer(socketId));
  }

  remove(code: string) {
    this.games.get(code)?.dispose();
    this.games.delete(code);
  }

  private generateCode(): string {
    let code: string;
    do {
      code = Array.from(
        { length: GAME_CODE_LENGTH },
        () => GAME_CODE_ALPHABET[randomInt(GAME_CODE_ALPHABET.length)],
      ).join('');
    } while (this.games.has(code));
    return code;
  }
}
