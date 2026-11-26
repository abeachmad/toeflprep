export type TestSet = "pt1" | "pt2" | "t1" | "t2" | "t3" | "t4" | "t5";

export type ModuleLevel = "m1" | "m2";

export type SectionName = "reading" | "listening";
export type TestMode = "practice" | "simulation";

export type ReadingTaskType =
  | "complete_the_words"
  | "daily_life"
  | "academic_passage";

export type ListeningTaskType = "cr" | "cv" | "an" | "at";

export interface TOEFLQuestion {
  q_id: string;
  question: string;
  options: string[];
  correct_answer: string;
}

export interface ReadingCompleteTheWordsItem {
  id: string;
  test_set: TestSet;
  module: ModuleLevel;
  task_type: "complete_the_words";
  passage_template: string;
  answers: string[];
}

export interface ReadingPassageItem {
  id: string;
  test_set: TestSet;
  module: ModuleLevel;
  task_type: "daily_life" | "academic_passage";
  title: string;
  passage: string;
  questions: TOEFLQuestion[];
}

export type ReadingItem = ReadingCompleteTheWordsItem | ReadingPassageItem;

export interface ListeningItem {
  id: string;
  test_set: TestSet;
  module: ModuleLevel;
  task_type: ListeningTaskType;
  audio_url: string;
  transcript: string;
  questions: TOEFLQuestion[];
}

export interface TestSetRegistryItem {
  id: TestSet;
  label: string;
  mode: TestMode;
  reading: ReadingItem[];
  listening: ListeningItem[];
}