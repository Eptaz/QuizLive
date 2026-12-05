import { describe, expect, it } from 'vitest';
import { computePoints, PlayerJoinSchema } from './game';

describe('computePoints', () => {
  it('donne 1000 points pour une réponse immédiate', () => {
    expect(computePoints(0, 20_000)).toBe(1000);
  });

  it('donne 750 points à mi-temps', () => {
    expect(computePoints(10_000, 20_000)).toBe(750);
  });

  it('ne descend jamais sous 500 points', () => {
    expect(computePoints(25_000, 20_000)).toBe(500);
  });
});

describe('PlayerJoinSchema', () => {
  it('met le code en majuscules', () => {
    const parsed = PlayerJoinSchema.parse({ code: 'abc234', nickname: 'Jojo' });
    expect(parsed.code).toBe('ABC234');
  });

  it('refuse un pseudo vide', () => {
    expect(PlayerJoinSchema.safeParse({ code: 'ABC234', nickname: '  ' }).success).toBe(false);
  });
});
