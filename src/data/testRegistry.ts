import pt1Listening from "@/data/pt1_listening.json";
import pt1Reading from "@/data/pt1_reading.json";
import pt2Listening from "@/data/pt2_listening.json";
import pt2Reading from "@/data/pt2_reading.json";
import t1Listening from "@/data/t1_listening.json";
import t1Reading from "@/data/t1_reading.json";
import t2Listening from "@/data/t2_listening.json";
import t2Reading from "@/data/t2_reading.json";
import t3Listening from "@/data/t3_listening.json";
import t3Reading from "@/data/t3_reading.json";
import t4Listening from "@/data/t4_listening.json";
import t4Reading from "@/data/t4_reading.json";
import t5Listening from "@/data/t5_listening.json";
import t5Reading from "@/data/t5_reading.json";

import type { ListeningItem, ReadingItem, TestSet, TestSetRegistryItem } from "@/types/toefl";

export const TEST_REGISTRY: TestSetRegistryItem[] = [
  {
    id: "pt1",
    label: "Practice Test 1",
    mode: "practice",
    reading: pt1Reading as ReadingItem[],
    listening: pt1Listening as ListeningItem[],
  },
  {
    id: "pt2",
    label: "Practice Test 2",
    mode: "practice",
    reading: pt2Reading as ReadingItem[],
    listening: pt2Listening as ListeningItem[],
  },
  {
    id: "t1",
    label: "Teacher Practice Test 1",
    mode: "simulation",
    reading: t1Reading as ReadingItem[],
    listening: t1Listening as ListeningItem[],
  },
  {
    id: "t2",
    label: "Teacher Practice Test 2",
    mode: "simulation",
    reading: t2Reading as ReadingItem[],
    listening: t2Listening as ListeningItem[],
  },
  {
    id: "t3",
    label: "Teacher Practice Test 3",
    mode: "simulation",
    reading: t3Reading as ReadingItem[],
    listening: t3Listening as ListeningItem[],
  },
  {
    id: "t4",
    label: "Teacher Practice Test 4",
    mode: "simulation",
    reading: t4Reading as ReadingItem[],
    listening: t4Listening as ListeningItem[],
  },
  {
    id: "t5",
    label: "Teacher Practice Test 5",
    mode: "simulation",
    reading: t5Reading as ReadingItem[],
    listening: t5Listening as ListeningItem[],
  },
];

export const PRACTICE_TEST_REGISTRY = TEST_REGISTRY.filter((testItem) => testItem.mode === "practice");
export const SIMULATION_TEST_REGISTRY = TEST_REGISTRY.filter(
  (testItem) => testItem.mode === "simulation"
);

export const TEST_REGISTRY_BY_ID: Record<TestSet, TestSetRegistryItem> = TEST_REGISTRY.reduce(
  (acc, testItem) => {
    acc[testItem.id] = testItem;
    return acc;
  },
  {} as Record<TestSet, TestSetRegistryItem>
);
