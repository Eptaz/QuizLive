import type { QuizDetail, QuizInput, QuizSummary } from '@quizlive/shared';

/** Erreur renvoyée par l'API, avec le message lisible fourni par le serveur. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(body.error ?? `Erreur ${res.status}`, res.status);
  return body as T;
}

export const api = {
  listQuizzes: () => request<QuizSummary[]>('/quizzes'),
  getQuiz: (id: number) => request<QuizDetail>(`/quizzes/${id}`),
  createQuiz: (input: QuizInput) =>
    request<{ id: number }>('/quizzes', { method: 'POST', body: JSON.stringify(input) }),
  updateQuiz: (id: number, input: QuizInput) =>
    request<{ id: number }>(`/quizzes/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
  deleteQuiz: (id: number) => request<void>(`/quizzes/${id}`, { method: 'DELETE' }),
};

/** Clés de cache TanStack Query, centralisées pour pouvoir invalider proprement. */
export const queryKeys = {
  quizzes: ['quizzes'] as const,
  quiz: (id: number) => ['quizzes', id] as const,
};
