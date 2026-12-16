import { useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, queryKeys } from '../lib/api';

export function QuizListPage() {
  const queryClient = useQueryClient();
  const {
    data: quizzes,
    isPending,
    isError,
  } = useQuery({
    queryKey: queryKeys.quizzes,
    queryFn: api.listQuizzes,
  });
  const [confirmId, setConfirmId] = useState<number | null>(null);

  const remove = useMutation({
    mutationFn: api.deleteQuiz,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.quizzes }),
    onSettled: () => setConfirmId(null),
  });

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 pt-6 pb-8">
        <h1 className="text-4xl font-extrabold tracking-tight">Mes quiz</h1>
        <Link
          to="/quizzes/new"
          className="rounded-full bg-ink px-5 py-3 font-bold text-white hover:bg-stage"
        >
          Créer un quiz
        </Link>
      </div>

      {isPending && <p className="text-muted">Chargement des quiz…</p>}

      {isError && (
        <p className="rounded-xl bg-choice-a/10 p-4 font-semibold text-choice-a">
          Impossible de charger les quiz. Vérifie que l'API tourne (pnpm dev) et que la base est
          lancée (pnpm db:up).
        </p>
      )}

      {quizzes?.length === 0 && (
        <div className="rounded-2xl border-2 border-dashed border-line p-10 text-center">
          <p className="text-lg font-semibold">Aucun quiz pour l'instant.</p>
          <p className="mt-1 text-muted">Crée le premier, puis lance une partie avec tes amis.</p>
        </div>
      )}

      {quizzes && quizzes.length > 0 && (
        <ul className="divide-y divide-line border-y border-line">
          {quizzes.map((quiz) => (
            <li key={quiz.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 py-5">
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-xl font-bold">{quiz.title}</h2>
                <p className="text-muted">
                  {quiz.questionCount} question{quiz.questionCount > 1 ? 's' : ''}
                  {quiz.description && <> — {quiz.description}</>}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {confirmId === quiz.id ? (
                  <>
                    <button
                      type="button"
                      onClick={() => remove.mutate(quiz.id)}
                      disabled={remove.isPending}
                      className="rounded-full bg-choice-a px-4 py-2 font-semibold text-white"
                    >
                      Supprimer définitivement
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmId(null)}
                      className="rounded-full px-4 py-2 font-semibold hover:bg-line"
                    >
                      Annuler
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setConfirmId(quiz.id)}
                      className="rounded-full px-4 py-2 font-semibold text-muted hover:bg-line"
                    >
                      Supprimer
                    </button>
                    <Link
                      to={`/quizzes/${quiz.id}/edit`}
                      className="rounded-full px-4 py-2 font-semibold hover:bg-line"
                    >
                      Modifier
                    </Link>
                    <Link
                      to={`/host/${quiz.id}`}
                      className="rounded-full bg-stage px-5 py-2 font-bold text-white hover:bg-stage-deep"
                    >
                      Lancer une partie
                    </Link>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
