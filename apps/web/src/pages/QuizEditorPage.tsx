import { useState, type DragEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CHOICES_PER_QUESTION, QuizInputSchema, type QuizDetail } from '@quizlive/shared';
import { api, queryKeys } from '../lib/api';
import { choiceStyle } from '../lib/choices';

interface DraftQuestion {
  /** Identifiant local, seulement pour React (key) et le glisser-déposer. */
  key: string;
  text: string;
  timeLimitS: number;
  choices: { text: string; isCorrect: boolean }[];
}

interface Draft {
  title: string;
  description: string;
  questions: DraftQuestion[];
}

const TIME_OPTIONS = [5, 10, 20, 30, 60];

const emptyQuestion = (): DraftQuestion => ({
  key: crypto.randomUUID(),
  text: '',
  timeLimitS: 20,
  choices: Array.from({ length: CHOICES_PER_QUESTION }, (_, i) => ({
    text: '',
    isCorrect: i === 0,
  })),
});

const toDraft = (quiz: QuizDetail): Draft => ({
  title: quiz.title,
  description: quiz.description,
  questions: quiz.questions.map((q) => ({
    key: crypto.randomUUID(),
    text: q.text,
    timeLimitS: q.timeLimitS,
    choices: q.choices.map(({ text, isCorrect }) => ({ text, isCorrect })),
  })),
});

/** Page qui charge le quiz (en modification) puis affiche l'éditeur. */
export function QuizEditorPage() {
  const { id } = useParams();
  const quizId = id ? Number(id) : null;
  const { data, isError } = useQuery({
    queryKey: queryKeys.quiz(quizId ?? 0),
    queryFn: () => api.getQuiz(quizId!),
    enabled: quizId !== null,
  });

  if (quizId === null) {
    return (
      <Editor
        quizId={null}
        initial={{ title: '', description: '', questions: [emptyQuestion()] }}
      />
    );
  }
  if (isError) return <p className="pt-10 font-semibold text-choice-a">Ce quiz est introuvable.</p>;
  if (!data) return <p className="pt-10 text-muted">Chargement du quiz…</p>;
  // key : si on passe d'un quiz à un autre, l'éditeur repart de zéro.
  return <Editor key={quizId} quizId={quizId} initial={toDraft(data)} />;
}

function Editor({ quizId, initial }: { quizId: number | null; initial: Draft }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Draft>(initial);
  const [errors, setErrors] = useState<string[]>([]);

  // Glisser-déposer HTML5 : on ne rend la carte « draggable » que si on attrape la poignée,
  // sinon on ne pourrait plus sélectionner le texte des champs.
  const [handleKey, setHandleKey] = useState<string | null>(null);
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const [overKey, setOverKey] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: (input: Parameters<typeof api.createQuiz>[0]) =>
      quizId ? api.updateQuiz(quizId, input) : api.createQuiz(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.quizzes });
      navigate('/quizzes');
    },
    onError: (err) => setErrors([err.message]),
  });

  const updateQuestion = (key: string, patch: Partial<DraftQuestion>) =>
    setDraft((d) => ({
      ...d,
      questions: d.questions.map((q) => (q.key === key ? { ...q, ...patch } : q)),
    }));

  const moveQuestion = (from: number, to: number) =>
    setDraft((d) => {
      if (to < 0 || to >= d.questions.length) return d;
      const questions = [...d.questions];
      const [moved] = questions.splice(from, 1);
      questions.splice(to, 0, moved!);
      return { ...d, questions };
    });

  function onDrop(e: DragEvent, targetKey: string) {
    e.preventDefault();
    const fromKey = e.dataTransfer.getData('text/plain');
    const from = draft.questions.findIndex((q) => q.key === fromKey);
    const to = draft.questions.findIndex((q) => q.key === targetKey);
    if (from !== -1 && to !== -1) moveQuestion(from, to);
    setDraggingKey(null);
    setOverKey(null);
  }

  function submit() {
    const input = {
      title: draft.title,
      description: draft.description,
      questions: draft.questions.map(({ text, timeLimitS, choices }) => ({
        text,
        timeLimitS,
        choices,
      })),
    };
    // Même schéma Zod que le serveur : les erreurs s'affichent sans aller-retour réseau.
    const result = QuizInputSchema.safeParse(input);
    if (!result.success) {
      setErrors(
        result.error.issues.map((issue) => {
          const [field, index] = issue.path;
          return field === 'questions' && typeof index === 'number'
            ? `Question ${index + 1} : ${issue.message}`
            : issue.message;
        }),
      );
      return;
    }
    setErrors([]);
    save.mutate(input);
  }

  return (
    <>
      <h1 className="pt-6 pb-8 text-4xl font-extrabold tracking-tight">
        {quizId ? 'Modifier le quiz' : 'Nouveau quiz'}
      </h1>

      <section className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="font-semibold">Titre</span>
          <input
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            placeholder="Ex. : Capitales d'Europe"
            maxLength={120}
            className="rounded-xl border-2 border-line bg-white px-4 py-3 text-2xl font-bold focus:border-ink focus:outline-none"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-semibold">
            Description <span className="font-normal text-muted">(facultatif)</span>
          </span>
          <input
            value={draft.description}
            onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            maxLength={500}
            className="rounded-xl border-2 border-line bg-white px-4 py-3 focus:border-ink focus:outline-none"
          />
        </label>
      </section>

      <ol className="mt-10 flex flex-col gap-5">
        {draft.questions.map((q, qi) => (
          <li
            key={q.key}
            draggable={handleKey === q.key}
            onDragStart={(e) => {
              e.dataTransfer.setData('text/plain', q.key);
              e.dataTransfer.effectAllowed = 'move';
              setDraggingKey(q.key);
            }}
            onDragOver={(e) => {
              e.preventDefault(); // autorise le dépôt sur cet élément
              setOverKey(q.key);
            }}
            onDragLeave={() => setOverKey((k) => (k === q.key ? null : k))}
            onDrop={(e) => onDrop(e, q.key)}
            onDragEnd={() => {
              setHandleKey(null);
              setDraggingKey(null);
              setOverKey(null);
            }}
            className={`rounded-2xl border-2 bg-white p-5 transition ${
              overKey === q.key && draggingKey !== q.key ? 'border-stage' : 'border-line'
            } ${draggingKey === q.key ? 'opacity-40' : ''}`}
          >
            <div className="mb-4 flex items-center gap-3">
              <button
                type="button"
                aria-label="Glisser pour déplacer la question"
                title="Glisser pour déplacer"
                onPointerDown={() => setHandleKey(q.key)}
                onPointerUp={() => setHandleKey(null)}
                className="cursor-grab rounded-lg px-1.5 py-1 text-xl leading-none text-muted hover:bg-chalk active:cursor-grabbing"
              >
                ⠿
              </button>
              <h2 className="flex-1 text-lg font-bold">Question {qi + 1}</h2>
              <button
                type="button"
                onClick={() => moveQuestion(qi, qi - 1)}
                disabled={qi === 0}
                aria-label="Monter la question"
                className="rounded-lg px-2 py-1 text-muted hover:bg-chalk disabled:opacity-30"
              >
                ↑
              </button>
              <button
                type="button"
                onClick={() => moveQuestion(qi, qi + 1)}
                disabled={qi === draft.questions.length - 1}
                aria-label="Descendre la question"
                className="rounded-lg px-2 py-1 text-muted hover:bg-chalk disabled:opacity-30"
              >
                ↓
              </button>
              <button
                type="button"
                onClick={() =>
                  setDraft((d) => ({ ...d, questions: d.questions.filter((x) => x.key !== q.key) }))
                }
                disabled={draft.questions.length === 1}
                className="rounded-lg px-3 py-1 font-semibold text-muted hover:bg-chalk hover:text-choice-a disabled:opacity-30"
              >
                Supprimer
              </button>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <textarea
                value={q.text}
                onChange={(e) => updateQuestion(q.key, { text: e.target.value })}
                placeholder="Écris ta question"
                aria-label={`Texte de la question ${qi + 1}`}
                rows={2}
                maxLength={300}
                className="flex-1 resize-none rounded-xl border-2 border-line px-4 py-3 text-lg font-semibold focus:border-ink focus:outline-none"
              />
              <label className="flex flex-col gap-1 sm:w-40">
                <span className="text-sm font-semibold text-muted">Temps</span>
                <select
                  value={q.timeLimitS}
                  onChange={(e) => updateQuestion(q.key, { timeLimitS: Number(e.target.value) })}
                  className="rounded-xl border-2 border-line bg-white px-3 py-2.5 font-semibold focus:border-ink focus:outline-none"
                >
                  {TIME_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s} secondes
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <fieldset className="mt-4 grid gap-3 sm:grid-cols-2">
              <legend className="sr-only">Réponses de la question {qi + 1}</legend>
              {q.choices.map((c, ci) => {
                const style = choiceStyle(ci);
                return (
                  <div
                    key={ci}
                    className={`flex items-center gap-2 rounded-xl border-2 p-1.5 pr-3 ${
                      c.isCorrect ? 'border-ink' : 'border-line'
                    }`}
                  >
                    <span
                      className={`grid size-9 shrink-0 place-items-center rounded-lg font-extrabold ${style.bg} ${style.text}`}
                      aria-hidden
                    >
                      {style.letter}
                    </span>
                    <input
                      value={c.text}
                      onChange={(e) =>
                        updateQuestion(q.key, {
                          choices: q.choices.map((x, i) =>
                            i === ci ? { ...x, text: e.target.value } : x,
                          ),
                        })
                      }
                      placeholder={`Réponse ${style.letter}`}
                      aria-label={`Réponse ${style.letter}`}
                      maxLength={120}
                      className="min-w-0 flex-1 bg-transparent px-1 py-1.5 font-semibold focus:outline-none"
                    />
                    <label className="flex shrink-0 cursor-pointer items-center gap-1.5 text-sm font-semibold text-muted">
                      <input
                        type="radio"
                        name={`correct-${q.key}`}
                        checked={c.isCorrect}
                        onChange={() =>
                          updateQuestion(q.key, {
                            choices: q.choices.map((x, i) => ({ ...x, isCorrect: i === ci })),
                          })
                        }
                        className="size-4 accent-ink"
                      />
                      Bonne réponse
                    </label>
                  </div>
                );
              })}
            </fieldset>
          </li>
        ))}
      </ol>

      <button
        type="button"
        onClick={() => setDraft((d) => ({ ...d, questions: [...d.questions, emptyQuestion()] }))}
        className="mt-5 w-full rounded-2xl border-2 border-dashed border-line py-4 font-bold text-muted hover:border-ink hover:text-ink"
      >
        Ajouter une question
      </button>

      <div className="fixed inset-x-0 bottom-0 border-t border-line bg-chalk/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-4 px-5 py-4">
          <div className="min-w-0 flex-1" role="alert">
            {errors.length > 0 && (
              <p className="font-semibold text-choice-a">
                {errors[0]}
                {errors.length > 1 &&
                  ` (et ${errors.length - 1} autre${errors.length > 2 ? 's' : ''})`}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => navigate('/quizzes')}
            className="rounded-full px-5 py-3 font-semibold hover:bg-line"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={save.isPending}
            className="rounded-full bg-ink px-6 py-3 font-bold text-white hover:bg-stage disabled:opacity-50"
          >
            {save.isPending ? 'Enregistrement…' : 'Enregistrer le quiz'}
          </button>
        </div>
      </div>
    </>
  );
}
