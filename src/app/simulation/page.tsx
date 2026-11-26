"use client";

import { useEffect, useMemo, useState } from "react";

import StrictAudioPlayer from "@/components/listening/StrictAudioPlayer";
import CompleteTheWords from "@/components/reading/CompleteTheWords";
import SplitScreenPassage from "@/components/reading/SplitScreenPassage";
import { SIMULATION_TEST_REGISTRY, TEST_REGISTRY_BY_ID } from "@/data/testRegistry";
import type {
  ListeningItem,
  ModuleLevel,
  ReadingCompleteTheWordsItem,
  ReadingItem,
  ReadingPassageItem,
  SectionName,
  TestSet,
} from "@/types/toefl";

type ReportEntry = {
  no: number;
  itemId: string;
  qId: string;
  question: string;
  userAnswer: string;
  answerKey: string;
  correct: boolean;
  transcript?: string;
};

type ModuleReport = {
  section: SectionName;
  module: ModuleLevel;
  entries: ReportEntry[];
  correct: number;
  total: number;
};

const MODULE_DURATION_SECONDS: Record<SectionName, number> = {
  reading: 18 * 60,
  listening: 15 * 60,
};

function formatSeconds(value: number) {
  const safe = Math.max(0, value);
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
}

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

function getOptionLetter(option: string, fallbackIndex: number) {
  const match = option.match(/^([A-D])\./i);
  if (match) {
    return match[1].toUpperCase();
  }
  return String.fromCharCode(65 + fallbackIndex);
}

function buildModuleReport(params: {
  items: Array<ReadingItem | ListeningItem>;
  section: SectionName;
  module: ModuleLevel;
  selectedOptions: Record<string, string>;
  ctwAnswersByItem: Record<string, string[]>;
}): ModuleReport {
  const { items, section, module, selectedOptions, ctwAnswersByItem } = params;

  const moduleItems = items.filter((item) => item.module === module);
  const entries: ReportEntry[] = [];

  moduleItems.forEach((item) => {
    if (item.task_type === "complete_the_words") {
      const user = ctwAnswersByItem[item.id] ?? [];
      item.answers.forEach((answer, idx) => {
        const userAnswer = (user[idx] ?? "").trim();
        const normalizedUser = userAnswer.toLowerCase();
        const normalizedKey = answer.trim().toLowerCase();
        entries.push({
          no: entries.length + 1,
          itemId: item.id,
          qId: `${item.id}_blank${idx + 1}`,
          question: `Blank ${idx + 1} (${item.id})`,
          userAnswer,
          answerKey: answer,
          correct: normalizedUser === normalizedKey,
        });
      });
      return;
    }

    item.questions.forEach((question) => {
      const userAnswer = (selectedOptions[question.q_id] ?? "").toUpperCase();
      const answerKey = question.correct_answer.toUpperCase();
      entries.push({
        no: entries.length + 1,
        itemId: item.id,
        qId: question.q_id,
        question: question.question,
        userAnswer,
        answerKey,
        correct: userAnswer === answerKey,
        transcript: section === "listening" ? (item as ListeningItem).transcript : undefined,
      });
    });
  });

  const correct = entries.filter((entry) => entry.correct).length;
  return {
    section,
    module,
    entries,
    correct,
    total: entries.length,
  };
}

function ReportPanel({
  title,
  report,
  showTranscript = false,
}: {
  title: string;
  report: ModuleReport;
  showTranscript?: boolean;
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 text-sm text-slate-600">
        Score: {report.correct}/{report.total}
      </p>

      <div className="mt-3 max-h-[420px] space-y-2 overflow-y-auto pr-1">
        {report.entries.map((entry) => (
          <div
            key={entry.qId}
            className={[
              "rounded-lg border p-3 text-sm",
              entry.correct ? "border-emerald-200 bg-emerald-50/50" : "border-rose-200 bg-rose-50/50",
            ].join(" ")}
          >
            <p className="font-semibold text-slate-800">
              #{entry.no} • {entry.correct ? "Correct" : "Incorrect"}
            </p>
            <p className="mt-1 text-slate-600">Question: {entry.question}</p>
            <p className="mt-1 text-slate-700">
              Your answer: <strong>{entry.userAnswer || "(empty)"}</strong>
            </p>
            <p className="text-slate-700">
              Answer key: <strong>{entry.answerKey}</strong>
            </p>
            {showTranscript ? (
              <p className="mt-2 whitespace-pre-wrap rounded-md border border-slate-200 bg-white p-2 text-slate-700">
                Transcript: {entry.transcript || "Transcript is not available."}
              </p>
            ) : null}
          </div>
        ))}
      </div>
    </section>
  );
}

export default function SimulationPage() {
  const [selectedTestSet, setSelectedTestSet] = useState<TestSet | null>(null);
  const [section, setSection] = useState<SectionName>("reading");
  const [module, setModule] = useState<ModuleLevel>("m1");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [simulationFinished, setSimulationFinished] = useState(false);
  const [timeLeft, setTimeLeft] = useState(MODULE_DURATION_SECONDS.reading);

  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
  const [ctwAnswersByItem, setCtwAnswersByItem] = useState<Record<string, string[]>>({});
  const [listeningReadyToAnswer, setListeningReadyToAnswer] = useState(false);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const testParam = query.get("test");
    if (!testParam) {
      return;
    }

    const match = SIMULATION_TEST_REGISTRY.find((item) => item.id === testParam);
    if (match) {
      setSelectedTestSet(match.id);
    }
  }, []);

  const activeTest = useMemo(
    () => (selectedTestSet ? TEST_REGISTRY_BY_ID[selectedTestSet] : null),
    [selectedTestSet]
  );

  const sectionItems = useMemo(() => {
    if (!activeTest) {
      return [];
    }
    return section === "reading" ? activeTest.reading : activeTest.listening;
  }, [activeTest, section]);

  const moduleItems = useMemo(
    () => sectionItems.filter((item) => item.module === module),
    [sectionItems, module]
  );

  const currentItem = moduleItems[currentIndex] as ReadingItem | ListeningItem | undefined;

  useEffect(() => {
    if (!activeTest || simulationFinished) {
      return;
    }
    setTimeLeft(MODULE_DURATION_SECONDS[section]);
  }, [activeTest, section, module, simulationFinished]);

  useEffect(() => {
    if (section !== "listening") {
      setListeningReadyToAnswer(true);
      return;
    }
    setListeningReadyToAnswer(false);
  }, [section, module, currentIndex, currentItem?.id]);

  function resetForNewTest(testSet: TestSet) {
    setSelectedTestSet(testSet);
    setSection("reading");
    setModule("m1");
    setCurrentIndex(0);
    setSimulationFinished(false);
    setSelectedOptions({});
    setCtwAnswersByItem({});
    setTimeLeft(MODULE_DURATION_SECONDS.reading);
  }

  function advanceStage() {
    if (section === "reading" && module === "m1") {
      setModule("m2");
      setCurrentIndex(0);
      return;
    }

    if (section === "reading" && module === "m2") {
      setSection("listening");
      setModule("m1");
      setCurrentIndex(0);
      return;
    }

    if (section === "listening" && module === "m1") {
      setModule("m2");
      setCurrentIndex(0);
      return;
    }

    setSimulationFinished(true);
  }

  useEffect(() => {
    if (!activeTest || simulationFinished) {
      return;
    }

    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          advanceStage();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, [activeTest, simulationFinished, section, module]);

  const readingItems = activeTest?.reading ?? [];
  const listeningItems = activeTest?.listening ?? [];

  const readingM1Report = useMemo(
    () =>
      buildModuleReport({
        items: readingItems,
        section: "reading",
        module: "m1",
        selectedOptions,
        ctwAnswersByItem,
      }),
    [readingItems, selectedOptions, ctwAnswersByItem]
  );

  const readingM2Report = useMemo(
    () =>
      buildModuleReport({
        items: readingItems,
        section: "reading",
        module: "m2",
        selectedOptions,
        ctwAnswersByItem,
      }),
    [readingItems, selectedOptions, ctwAnswersByItem]
  );

  const listeningM1Report = useMemo(
    () =>
      buildModuleReport({
        items: listeningItems,
        section: "listening",
        module: "m1",
        selectedOptions,
        ctwAnswersByItem,
      }),
    [listeningItems, selectedOptions, ctwAnswersByItem]
  );

  const listeningM2Report = useMemo(
    () =>
      buildModuleReport({
        items: listeningItems,
        section: "listening",
        module: "m2",
        selectedOptions,
        ctwAnswersByItem,
      }),
    [listeningItems, selectedOptions, ctwAnswersByItem]
  );

  const readingCombined = {
    correct: readingM1Report.correct + readingM2Report.correct,
    total: readingM1Report.total + readingM2Report.total,
  };

  const listeningCombined = {
    correct: listeningM1Report.correct + listeningM2Report.correct,
    total: listeningM1Report.total + listeningM2Report.total,
  };

  const overallCombined = {
    correct: readingCombined.correct + listeningCombined.correct,
    total: readingCombined.total + listeningCombined.total,
  };

  return (
    <main className="print-report mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
      <header className="print-hide mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Simulation Mode</h1>
        <p className="mt-1 text-sm text-slate-600">
          Full flow: Reading m1 -&gt; Reading m2 -&gt; Listening m1 -&gt; Listening m2.
        </p>
      </header>

      <section className="print-hide mb-6 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <p className="mb-3 text-sm font-semibold text-slate-800">Select Test Set</p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {SIMULATION_TEST_REGISTRY.map((testItem) => (
            <button
              type="button"
              key={testItem.id}
              onClick={() => resetForNewTest(testItem.id)}
              className={[
                "rounded-lg border px-3 py-2 text-left text-sm transition",
                selectedTestSet === testItem.id
                  ? "border-sky-500 bg-sky-50 text-sky-900"
                  : "border-slate-200 bg-white hover:border-slate-300",
              ].join(" ")}
            >
              <p className="font-semibold">{testItem.label}</p>
              <p className="text-xs text-slate-500">{testItem.id.toUpperCase()}</p>
            </button>
          ))}
        </div>
      </section>

      {activeTest ? (
        <>
          {!simulationFinished ? (
            <>
              <section className="print-hide mb-4 flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    {activeTest.label} • {section.toUpperCase()} • {module.toUpperCase()}
                  </p>
                  <p className="text-xs text-slate-500">
                    {moduleItems.length > 0 ? `${currentIndex + 1} / ${moduleItems.length}` : "No item"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-700">
                    Time Left: {formatSeconds(timeLeft)}
                  </span>
                  <button
                    type="button"
                    onClick={advanceStage}
                    className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white"
                  >
                    Submit Module
                  </button>
                </div>
              </section>

              {!currentItem ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                  No questions are available in this stage.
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
                    />
                  </section>
                )
              ) : (
                <section className="space-y-4">
                  <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 shadow-sm">
                    {getTaskDirection(currentItem)}
                  </div>
                  <StrictAudioPlayer
                    src={(currentItem as ListeningItem).audio_url}
                    mode="simulation"
                    onReadyToAnswerChange={setListeningReadyToAnswer}
                  />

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

                              return (
                                <button
                                  key={`${question.q_id}-${letter}`}
                                  type="button"
                                  disabled={!listeningReadyToAnswer}
                                  onClick={() =>
                                    setSelectedOptions((prev) => ({ ...prev, [question.q_id]: letter }))
                                  }
                                  className={[
                                    "w-full rounded-md border px-3 py-2 text-left text-sm transition",
                                    selected
                                      ? "border-emerald-500 bg-emerald-50 text-emerald-900"
                                      : "border-slate-200 bg-white hover:border-slate-300",
                                    !listeningReadyToAnswer ? "cursor-not-allowed opacity-50" : "",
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
              )}

              <section className="print-hide mt-5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-sm text-slate-700">Navigate within the current module.</div>
                  <div className="flex gap-2">
                    {section === "reading" ? (
                      <button
                        type="button"
                        disabled={currentIndex <= 0}
                        onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
                        className="rounded-md border border-slate-300 px-3 py-1.5 text-sm disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Back
                      </button>
                    ) : null}
                    <button
                      type="button"
                      disabled={currentIndex >= moduleItems.length - 1}
                      onClick={() => setCurrentIndex((prev) => Math.min(moduleItems.length - 1, prev + 1))}
                      className="rounded-md border border-slate-300 px-3 py-1.5 text-sm disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              </section>
            </>
          ) : (
            <section className="mt-6 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-slate-900">Final Simulation Report</h2>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="print-hide rounded-md bg-sky-700 px-4 py-2 text-sm font-semibold text-white"
                >
                  Print / Save as PDF
                </button>
              </div>

              <div className="mt-3 grid gap-2 text-sm text-slate-700 sm:grid-cols-2">
                <p>Reading M1: {readingM1Report.correct}/{readingM1Report.total}</p>
                <p>Reading M2: {readingM2Report.correct}/{readingM2Report.total}</p>
                <p>Listening M1: {listeningM1Report.correct}/{listeningM1Report.total}</p>
                <p>Listening M2: {listeningM2Report.correct}/{listeningM2Report.total}</p>
              </div>

              <div className="mt-4 grid gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700 sm:grid-cols-3">
                <p>
                  Reading Total (m1+m2): <strong>{readingCombined.correct}/{readingCombined.total}</strong>
                </p>
                <p>
                  Listening Total (m1+m2): <strong>{listeningCombined.correct}/{listeningCombined.total}</strong>
                </p>
                <p>
                  Overall Total: <strong>{overallCombined.correct}/{overallCombined.total}</strong>
                </p>
              </div>

              <div className="mt-6 grid gap-4">
                <ReportPanel title="Reading Module 1 Detail" report={readingM1Report} />
                <ReportPanel title="Reading Module 2 Detail" report={readingM2Report} />
                <ReportPanel
                  title="Listening Module 1 Detail + Transcript"
                  report={listeningM1Report}
                  showTranscript
                />
                <ReportPanel
                  title="Listening Module 2 Detail + Transcript"
                  report={listeningM2Report}
                  showTranscript
                />
              </div>
            </section>
          )}
        </>
      ) : (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Select a simulation test set to begin.
        </div>
      )}
    </main>
  );
}
