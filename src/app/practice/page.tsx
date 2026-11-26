"use client";

import { useEffect, useMemo, useState } from "react";

import StrictAudioPlayer from "@/components/listening/StrictAudioPlayer";
import CompleteTheWords from "@/components/reading/CompleteTheWords";
import SplitScreenPassage from "@/components/reading/SplitScreenPassage";
import { PRACTICE_TEST_REGISTRY, TEST_REGISTRY_BY_ID } from "@/data/testRegistry";
import type {
  ListeningItem,
  ModuleLevel,
  ReadingCompleteTheWordsItem,
  ReadingItem,
  ReadingPassageItem,
  TestSet,
} from "@/types/toefl";

type SectionFilter = "reading" | "listening";

function getTaskDirection(item: ReadingItem | ListeningItem): string {
  if (item.task_type === "complete_the_words") {
    return "Fill in the missing letters in the paragraph.";
  }
  if (item.task_type === "daily_life" || item.task_type === "academic_passage") {
    return "Read the text and answer the questions.";
  }
  if (item.task_type === "cr") {
    return "Listen and choose the best response.";
  }
  if (item.task_type === "cv") {
    return "Listen to a conversation and answer the questions.";
  }
  if (item.task_type === "an") {
    return "Listen to an announcement and answer the questions.";
  }
  return "Listen to a talk and answer the questions.";
}

function getOptionLetter(option: string, index: number) {
  const match = option.match(/^([A-D])\./i);
  if (match) {
    return match[1].toUpperCase();
  }
  return String.fromCharCode(65 + index);
}

function scoreSelected(
  questions: Array<{ q_id: string; correct_answer: string }>,
  selected: Record<string, string>
) {
  const correct = questions.filter(
    (question) => selected[question.q_id]?.toUpperCase() === question.correct_answer.toUpperCase()
  ).length;
  return { correct, total: questions.length };
}

export default function PracticePage() {
  const [selectedTestSet, setSelectedTestSet] = useState<TestSet | null>(null);
  const [section, setSection] = useState<SectionFilter>("reading");
  const [activeModuleBySection, setActiveModuleBySection] = useState<Record<SectionFilter, ModuleLevel>>({
    reading: "m1",
    listening: "m1",
  });
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showReview, setShowReview] = useState(false);

  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
  const [ctwAnswersByItem, setCtwAnswersByItem] = useState<Record<string, string[]>>({});

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const testParam = query.get("test");
    if (!testParam) {
      return;
    }

    const match = PRACTICE_TEST_REGISTRY.find((item) => item.id === testParam);
    if (match) {
      setSelectedTestSet(match.id);
    }
  }, []);

  const activeModule = activeModuleBySection[section];

  const currentTest = useMemo(
    () => (selectedTestSet ? TEST_REGISTRY_BY_ID[selectedTestSet] : null),
    [selectedTestSet]
  );

  const sectionItems = useMemo(() => {
    if (!currentTest) {
      return [];
    }
    return (section === "reading" ? currentTest.reading : currentTest.listening) as Array<
      ReadingItem | ListeningItem
    >;
  }, [currentTest, section]);

  const moduleItems = useMemo(
    () => sectionItems.filter((item) => item.module === activeModule),
    [sectionItems, activeModule]
  );

  const currentItem = moduleItems[currentIndex];

  const canGoPrev = currentIndex > 0;
  const canGoNext = currentIndex < moduleItems.length - 1;

  function resetNavigation() {
    setCurrentIndex(0);
    setShowReview(false);
  }

  function isItemAnswered(item: ReadingItem | ListeningItem) {
    if (item.task_type === "complete_the_words") {
      const user = ctwAnswersByItem[item.id] ?? [];
      return item.answers.every((_, idx) => Boolean(user[idx]?.trim()));
    }

    return item.questions.every((question) => Boolean(selectedOptions[question.q_id]));
  }

  const moduleCompleted = moduleItems.length > 0 && moduleItems.every((item) => isItemAnswered(item));

  function scoreModule(sectionName: SectionFilter, module: ModuleLevel) {
    if (!currentTest) {
      return { correct: 0, total: 0 };
    }

    const items = (sectionName === "reading" ? currentTest.reading : currentTest.listening).filter(
      (item) => item.module === module
    );

    let correct = 0;
    let total = 0;

    for (const item of items) {
      if (item.task_type === "complete_the_words") {
        const user = ctwAnswersByItem[item.id] ?? [];
        item.answers.forEach((answer, idx) => {
          total += 1;
          if ((user[idx] ?? "").trim().toLowerCase() === answer.trim().toLowerCase()) {
            correct += 1;
          }
        });
      } else {
        item.questions.forEach((question) => {
          total += 1;
          if ((selectedOptions[question.q_id] ?? "").toUpperCase() === question.correct_answer.toUpperCase()) {
            correct += 1;
          }
        });
      }
    }

    return { correct, total };
  }

  const m1Score = scoreModule(section, "m1");
  const m2Score = scoreModule(section, "m2");

  function moveToModuleTwo() {
    setActiveModuleBySection((prev) => ({ ...prev, [section]: "m2" }));
    resetNavigation();
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">TOEFL iBT Practice (Reading & Listening)</h1>
        <p className="mt-1 text-sm text-slate-600">
          Select a test set first, then complete Module 1 before proceeding to Module 2.
        </p>
      </header>

      <section className="mb-6 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <p className="mb-3 text-sm font-semibold text-slate-800">Select Test Set</p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {PRACTICE_TEST_REGISTRY.map((testItem) => (
            <button
              type="button"
              key={testItem.id}
              onClick={() => {
                setSelectedTestSet(testItem.id);
                setActiveModuleBySection({ reading: "m1", listening: "m1" });
                resetNavigation();
              }}
              className={[
                "rounded-lg border px-3 py-2 text-left text-sm transition",
                selectedTestSet === testItem.id
                  ? "border-sky-500 bg-sky-50 text-sky-900"
                  : "border-slate-200 bg-white hover:border-slate-300",
              ].join(" ")}
            >
              <p className="font-semibold">{testItem.label}</p>
              <p className="text-xs text-slate-500">
                {testItem.id.toUpperCase()} • reading: {testItem.reading.length} • listening: {testItem.listening.length}
              </p>
            </button>
          ))}
        </div>
      </section>

      {selectedTestSet && currentTest ? (
        <>
          <section className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
            <p className="mr-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">Section</p>
            <button
              type="button"
              onClick={() => {
                setSection("reading");
                resetNavigation();
              }}
              className={[
                "rounded-md border px-3 py-1.5 text-sm",
                section === "reading"
                  ? "border-sky-500 bg-sky-50 text-sky-900"
                  : "border-slate-300 bg-white",
              ].join(" ")}
            >
              Reading
            </button>
            <button
              type="button"
              onClick={() => {
                setSection("listening");
                resetNavigation();
              }}
              className={[
                "rounded-md border px-3 py-1.5 text-sm",
                section === "listening"
                  ? "border-sky-500 bg-sky-50 text-sky-900"
                  : "border-slate-300 bg-white",
              ].join(" ")}
            >
              Listening
            </button>
          </section>

          <section className="mb-4 flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
            <div>
              <p className="text-sm font-semibold text-slate-800">
                {currentTest.label} • {section.toUpperCase()} • Module {activeModule.toUpperCase()}
              </p>
              <p className="text-xs text-slate-500">
                {moduleItems.length > 0
                  ? `${currentIndex + 1} / ${moduleItems.length} • ${moduleItems[currentIndex]?.task_type ?? "-"}`
                  : "No question in this module."}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={!canGoPrev}
                onClick={() => {
                  setCurrentIndex((prev) => Math.max(0, prev - 1));
                  setShowReview(false);
                }}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm disabled:cursor-not-allowed disabled:opacity-40"
              >
                Back
              </button>
              <button
                type="button"
                disabled={!canGoNext}
                onClick={() => {
                  setCurrentIndex((prev) => Math.min(moduleItems.length - 1, prev + 1));
                  setShowReview(false);
                }}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </section>

          <section className="mb-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="mb-2 text-sm font-semibold text-slate-800">Module Progress</p>
            <p className="text-sm text-slate-600">
              Module 1 must be completed before Module 2. Once you enter Module 2, you cannot return to Module 1.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
              <span className="rounded-md bg-slate-100 px-2 py-1">Current: {activeModule.toUpperCase()}</span>
              <span className="rounded-md bg-slate-100 px-2 py-1">
                Answered: {moduleCompleted ? "Completed" : "In progress"}
              </span>
              {activeModule === "m1" ? (
                <button
                  type="button"
                  disabled={!moduleCompleted}
                  onClick={moveToModuleTwo}
                  className="rounded-md bg-sky-700 px-3 py-1.5 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Proceed to Module 2
                </button>
              ) : (
                <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-amber-800">
                  Module 1 locked
                </span>
              )}
            </div>
          </section>

          <section className="mb-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm text-sm">
            <p className="font-semibold text-slate-800">Automatic Scoring</p>
            <p className="mt-1 text-slate-600">
              Module 1: {m1Score.correct}/{m1Score.total} • Module 2: {m2Score.correct}/{m2Score.total}
            </p>
          </section>

          {!currentItem ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              No questions are available in this module.
            </div>
          ) : section === "reading" ? (
            currentItem.task_type === "complete_the_words" ? (
              <section className="space-y-4">
                <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 shadow-sm">
                  {getTaskDirection(currentItem)}
                </div>
                <CompleteTheWords
                  item={currentItem as ReadingCompleteTheWordsItem}
                  value={ctwAnswersByItem[currentItem.id]}
                  onChange={(answers) => {
                    setCtwAnswersByItem((prev) => ({ ...prev, [currentItem.id]: answers }));
                  }}
                />

                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <button
                    type="button"
                    onClick={() => setShowReview((prev) => !prev)}
                    className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
                  >
                    Review Answers & Transcript
                  </button>

                  {showReview ? (
                    <div className="mt-4 space-y-2 text-sm text-slate-700">
                      {(currentItem as ReadingCompleteTheWordsItem).answers.map((answer, idx) => {
                        const userAnswer = ctwAnswersByItem[currentItem.id]?.[idx] ?? "";
                        const correct = userAnswer.toLowerCase() === answer.toLowerCase();
                        return (
                          <p key={`${currentItem.id}-review-${idx}`}>
                            {idx + 1}. Your answer: <strong>{userAnswer || "(empty)"}</strong> • Answer key: <strong>{answer}</strong> • {correct ? "Correct" : "Incorrect"}
                          </p>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              </section>
            ) : (
              <section className="space-y-4">
                <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 shadow-sm">
                  {getTaskDirection(currentItem)}
                </div>
                <SplitScreenPassage
                  item={currentItem as ReadingPassageItem}
                  selectedAnswers={selectedOptions}
                  onSelectAnswer={(qId, letter) => {
                    setSelectedOptions((prev) => ({ ...prev, [qId]: letter }));
                  }}
                  reviewMode={showReview}
                />

                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <button
                    type="button"
                    onClick={() => setShowReview((prev) => !prev)}
                    className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
                  >
                    Review Answers & Transcript
                  </button>

                  {showReview ? (
                    <p className="mt-3 text-sm text-slate-700">
                      Score: {scoreSelected((currentItem as ReadingPassageItem).questions, selectedOptions).correct}/
                      {scoreSelected((currentItem as ReadingPassageItem).questions, selectedOptions).total}
                    </p>
                  ) : null}
                </div>
              </section>
            )
          ) : (
            <section className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 shadow-sm">
                {getTaskDirection(currentItem)}
              </div>
              <StrictAudioPlayer src={(currentItem as ListeningItem).audio_url} mode="practice" />

              <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <h3 className="mb-4 text-base font-semibold text-slate-900">Listening Questions</h3>
                <div className="space-y-5">
                  {(currentItem as ListeningItem).questions.map((question, qIndex) => (
                    <div key={question.q_id} className="rounded-lg border border-slate-100 bg-slate-50/50 p-3">
                      <p className="mb-3 text-sm font-medium leading-6 text-slate-800">
                        {qIndex + 1}. {question.question}
                      </p>

                      <div className="space-y-2">
                        {question.options.map((option, optionIndex) => {
                          const letter = getOptionLetter(option, optionIndex);
                          const selected = selectedOptions[question.q_id] === letter;
                          const isCorrect = question.correct_answer.toUpperCase() === letter;

                          return (
                            <button
                              key={`${question.q_id}-${letter}`}
                              type="button"
                              onClick={() =>
                                setSelectedOptions((prev) => ({ ...prev, [question.q_id]: letter }))
                              }
                              className={[
                                "w-full rounded-md border px-3 py-2 text-left text-sm transition",
                                selected
                                  ? "border-emerald-500 bg-emerald-50 text-emerald-900"
                                  : "border-slate-200 bg-white hover:border-slate-300",
                                showReview && isCorrect ? "ring-1 ring-emerald-400" : "",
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

                <button
                  type="button"
                  onClick={() => setShowReview((prev) => !prev)}
                  className="mt-5 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
                >
                  Review Answers & Transcript
                </button>

                {showReview ? (
                  <div className="mt-4 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <p className="text-sm font-medium text-slate-700">
                      Score: {scoreSelected((currentItem as ListeningItem).questions, selectedOptions).correct}/
                      {scoreSelected((currentItem as ListeningItem).questions, selectedOptions).total}
                    </p>
                    <div>
                      <p className="mb-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                        Transcript
                      </p>
                      <p className="text-sm leading-6 text-slate-700">
                        {(currentItem as ListeningItem).transcript ||
                          "Transcript is not available for this item."}
                      </p>
                    </div>
                  </div>
                ) : null}
              </article>
            </section>
          )}
        </>
      ) : (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Select a practice test set to begin.
        </div>
      )}
    </div>
  );
}
