"use client";

import type { ReadingPassageItem } from "@/types/toefl";

type SplitScreenPassageProps = {
  item: ReadingPassageItem;
  selectedAnswers: Record<string, string>;
  onSelectAnswer: (qId: string, optionLetter: string) => void;
  disabled?: boolean;
  reviewMode?: boolean;
};

function getOptionLetter(option: string, fallbackIndex: number) {
  const match = option.match(/^([A-D])\./i);
  if (match) {
    return match[1].toUpperCase();
  }
  return String.fromCharCode(65 + fallbackIndex);
}

export default function SplitScreenPassage({
  item,
  selectedAnswers,
  onSelectAnswer,
  disabled = false,
  reviewMode = false,
}: SplitScreenPassageProps) {
  return (
    <section className="grid gap-4 md:grid-cols-2">
      <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h3 className="mb-2 text-base font-semibold text-slate-900">{item.title}</h3>
        <div className="max-h-[60vh] overflow-y-auto pr-1 text-sm leading-7 text-slate-700 whitespace-pre-wrap">
          {item.passage?.trim() ? (
            item.passage
          ) : (
            <p className="italic text-slate-500">
              The passage text is not separated in this dataset item. Please use the question context.
            </p>
          )}
        </div>
      </article>

      <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h3 className="mb-4 text-base font-semibold text-slate-900">Questions</h3>
        <div className="max-h-[60vh] space-y-5 overflow-y-auto pr-1">
          {item.questions.map((question, qIndex) => (
            <div key={question.q_id} className="rounded-lg border border-slate-100 bg-slate-50/50 p-3">
              <p className="mb-3 text-sm font-medium leading-6 text-slate-800">
                {qIndex + 1}. {question.question}
              </p>

              <div className="space-y-2">
                {question.options.map((option, optionIndex) => {
                  const letter = getOptionLetter(option, optionIndex);
                  const selected = selectedAnswers[question.q_id] === letter;
                  const isCorrect = question.correct_answer.toUpperCase() === letter;

                  return (
                    <button
                      key={`${question.q_id}-${letter}`}
                      type="button"
                      disabled={disabled}
                      onClick={() => onSelectAnswer(question.q_id, letter)}
                      className={[
                        "w-full rounded-md border px-3 py-2 text-left text-sm transition",
                        selected
                          ? "border-emerald-500 bg-emerald-50 text-emerald-900"
                          : "border-slate-200 bg-white hover:border-slate-300",
                        reviewMode && isCorrect ? "ring-1 ring-emerald-400" : "",
                      ].join(" ")}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </article>
    </section>
  );
}