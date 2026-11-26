#!/usr/bin/env python3
"""Build TOEFL ETS dataset for Reading and Listening (Phase 1).

This script:
1) Extracts local ETS audio ZIPs in `_raw_ets/`
2) Parses ETS PDFs to build Reading and Listening datasets
3) Copies only Listening audio to `public/audio/listening/` with normalized names
4) Writes:
   - `src/data/reading-2026.json`
   - `src/data/listening-2026.json`
   - `src/data/build-report.json`
"""

from __future__ import annotations

import json
import re
import shutil
import zipfile
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
RAW_DIR = ROOT / "_raw_ets"
UNZIP_DIR = RAW_DIR / "_unzipped"
AUDIO_OUT_DIR = ROOT / "public" / "audio" / "listening"
DATA_DIR = ROOT / "src" / "data"

PDF_TO_SET = {
    "toefl-ibt-full-length-practice-test-1.pdf": "pt1",
    "toefl-ibt-full-length-practice-test-2.pdf": "pt2",
    "toefl-ibt-teachers-resources-practice-test-1.pdf": "t1",
    "toefl-ibt-teachers-resources-practice-test-2.pdf": "t2",
    "toefl-ibt-teachers-resources-practice-test-3.pdf": "t3",
    "toefl-ibt-teachers-resources-practice-test-4.pdf": "t4",
    "toefl-ibt-teachers-resources-practice-test-5.pdf": "t5",
}


def normalize_text(text: str) -> str:
    text = text.replace("\r", "\n").replace("\xa0", " ")
    text = text.replace("®", "")
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text


def compact_spaces(text: str) -> str:
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def slug_label(text: str) -> str:
    text = text.lower()
    text = re.sub(r"[^a-z0-9]+", "_", text)
    return text.strip("_")


def extract_archives() -> None:
    UNZIP_DIR.mkdir(parents=True, exist_ok=True)
    for zip_path in RAW_DIR.glob("*.zip"):
        dest = UNZIP_DIR / zip_path.stem
        if dest.exists():
            continue
        dest.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(zip_path, "r") as zf:
            zf.extractall(dest)


def map_test_set_from_path(path: Path) -> Optional[str]:
    lower = str(path).lower()
    for token in ["practice test 1", "practice-test-1", "test-1"]:
        if token in lower and "teacher" not in lower and "student" in lower:
            return "pt1"
    for token in ["practice test 2", "practice-test-2", "test-2"]:
        if token in lower and "teacher" not in lower and "student" in lower:
            return "pt2"

    if "teacher practice test 1" in lower:
        return "t1"
    if "teacher practice test 2" in lower:
        return "t2"
    if "teacher practice test 3" in lower:
        return "t3"
    if "teacher practice test 4" in lower:
        return "t4"
    if "teacher practice test 5" in lower:
        return "t5"
    return None


def parse_audio_meta(path: Path) -> Optional[Tuple[str, str]]:
    lower = str(path).lower()
    if any(skip in lower for skip in ["speaking", "repeat", "interview", "writing", "reading"]):
        return None
    if "direction" in lower or "instruction" in lower:
        return None
    if not any(ext in lower for ext in [".mp3", ".ogg"]):
        return None
    if "listen" not in lower and "listening" not in lower:
        return None

    module_match = re.search(r"listening\s*[_ -]?([12])", lower)
    module = f"m{module_match.group(1)}" if module_match else None

    if any(k in lower for k in ["question response", "listen_response", "listen and response"]):
        task = "cr"
    elif "conversation" in lower:
        task = "cv"
    elif "announcement" in lower:
        task = "an"
    elif "academic" in lower and "talk" in lower:
        task = "at"
    else:
        return None

    if module is None:
        return None
    return module, task


def collect_audio_pool() -> Dict[Tuple[str, str, str], List[Path]]:
    pool: Dict[Tuple[str, str, str], List[Path]] = defaultdict(list)
    for base in [RAW_DIR, UNZIP_DIR]:
        for p in base.rglob("*"):
            if not p.is_file():
                continue
            if p.suffix.lower() not in {".mp3", ".ogg"}:
                continue
            test_set = map_test_set_from_path(p)
            if not test_set:
                continue
            parsed = parse_audio_meta(p)
            if not parsed:
                continue
            module, task = parsed
            pool[(test_set, module, task)].append(p)

    for key in pool:
        uniq = sorted({str(x): x for x in pool[key]}.values(), key=lambda x: x.name.lower())
        pool[key] = uniq
    return pool


def read_pdf_text(path: Path) -> str:
    reader = PdfReader(str(path))
    text = "\n".join((page.extract_text() or "") for page in reader.pages)
    return normalize_text(text)


def parse_answer_key_map(text: str) -> Dict[Tuple[str, str], Dict[int, str]]:
    out: Dict[Tuple[str, str], Dict[int, str]] = {}
    pattern = re.compile(
        r"(Reading|Listening) Section,\s*Module\s*([12])\s*Answer Key\s*(.*?)"
        r"(?=(?:Reading|Listening) Section,\s*Module\s*[12]\s*Answer Key|Writing Section|Speaking Section|$)",
        re.IGNORECASE | re.DOTALL,
    )
    for m in pattern.finditer(text):
        section = m.group(1).lower()
        module = f"m{m.group(2)}"
        body = m.group(3)
        answers: Dict[int, str] = {}

        # Preferred path: parse between "Question Number" and "Answer" table markers.
        table_match = re.search(r"Question\s*Number\s*(.*?)\s*Answer", body, re.IGNORECASE | re.DOTALL)
        if table_match:
            table_body = table_match.group(1)
            tokens = re.findall(r"[A-Za-z]+|\d+", table_body)
            qnums = sorted({int(t) for t in tokens if t.isdigit()})
            ans_tokens = [t for t in tokens if not t.isdigit()]
            if qnums and len(ans_tokens) >= len(qnums):
                for i, qn in enumerate(qnums):
                    answers[qn] = ans_tokens[i]

        # Fallback path: line-style pairs like "1 A" or "1 ght".
        for line in body.splitlines():
            line = compact_spaces(line)
            mm = re.match(r"^(\d+)\s+(.+)$", line)
            if not mm:
                continue
            qn = int(mm.group(1))
            ans = mm.group(2).strip()
            ans = ans.split(" ")[0].strip()
            if ans:
                answers[qn] = ans
        out[(section, module)] = answers
    return out


def render_ctw_template(raw_text: str, answers: List[str]) -> str:
    working = compact_spaces(raw_text)
    idx = 0

    def repl(_: re.Match[str]) -> str:
        nonlocal idx
        if idx >= len(answers):
            return "{{}}"
        val = answers[idx]
        idx += 1
        return "{{" + val + "}}"

    # Collapse spaced underscore groups such as "_ _ _" to template slots.
    return re.sub(r"(?:_\s*)+", repl, working)


def classify_reading_task(block_header: str, passage_text: str) -> str:
    sample = f"{block_header} {passage_text}".lower()
    daily_hints = [
        "notice",
        "post",
        "email",
        "message",
        "schedule",
        "advert",
        "announcement",
        "form",
        "chat",
        "social media",
    ]
    if any(h in sample for h in daily_hints):
        return "daily_life"
    return "academic_passage"


def parse_mc_questions(block_text: str, answers: Dict[int, str], q_start_fallback: int = 1) -> Tuple[List[dict], str, int]:
    q_pattern = re.compile(
        r"(?:(\d+)\.\s*)?(.+?)\s*\(A\)\s*(.+?)\s*\(B\)\s*(.+?)\s*\(C\)\s*(.+?)\s*\(D\)\s*(.+?)"
        r"(?=(?:(?:\d+\.\s*)?.+?\(A\)\s)|$)",
        re.DOTALL,
    )

    questions: List[dict] = []
    matches = list(q_pattern.finditer(block_text))
    passage = ""
    if matches:
        passage = compact_spaces(block_text[: matches[0].start()])

    next_q = q_start_fallback
    for m in matches:
        num_raw = m.group(1)
        qnum = int(num_raw) if num_raw else next_q
        if num_raw is None:
            next_q += 1
        else:
            next_q = qnum + 1

        question = compact_spaces(m.group(2))
        options = [compact_spaces(m.group(i)) for i in range(3, 7)]
        questions.append(
            {
                "_qnum": qnum,
                "question": question,
                "options": [f"A. {options[0]}", f"B. {options[1]}", f"C. {options[2]}", f"D. {options[3]}"],
                "correct_answer": answers.get(qnum, ""),
            }
        )
    return questions, passage, next_q


def section_between(text: str, start_re: str, end_re: str) -> str:
    m1 = re.search(start_re, text, re.IGNORECASE | re.DOTALL)
    if not m1:
        return ""
    m2 = re.search(end_re, text[m1.end() :], re.IGNORECASE | re.DOTALL)
    if not m2:
        return text[m1.end() :]
    return text[m1.end() : m1.end() + m2.start()]


@dataclass
class ParseResult:
    reading_items: List[dict]
    listening_items: List[dict]


def parse_pdf_dataset(pdf_path: Path, test_set: str, audio_pool: Dict[Tuple[str, str, str], List[Path]], audio_cursor: Dict[Tuple[str, str, str], int]) -> ParseResult:
    text = read_pdf_text(pdf_path)
    answer_map = parse_answer_key_map(text)

    reading_items: List[dict] = []
    listening_items: List[dict] = []

    # Reading parsing (module 1 and 2)
    for module_num in [1, 2]:
        module = f"m{module_num}"
        answers = answer_map.get(("reading", module), {})

        body = section_between(
            text,
            rf"Reading Section,\s*Module\s*{module_num}",
            rf"Reading Section,\s*Module\s*{module_num}\s*Answer Key",
        )
        if not body:
            continue

        # Complete-the-words block
        ctw_match = re.search(
            r"Fill in the missing letters in the paragraph\.\s*(?:\(Questions\s*1\s*-\s*10\))?\s*(.*?)\s*(?=Read\s+(?:a|an)\s)",
            body,
            re.IGNORECASE | re.DOTALL,
        )
        if ctw_match and all(i in answers for i in range(1, 11)):
            ctw_raw = ctw_match.group(1)
            ctw_answers = [answers[i] for i in range(1, 11)]
            ctw_template = render_ctw_template(ctw_raw, ctw_answers)
            reading_items.append(
                {
                    "id": f"r_{test_set}_{module}_ctw01",
                    "test_set": test_set,
                    "module": module,
                    "task_type": "complete_the_words",
                    "passage_template": ctw_template,
                    "answers": ctw_answers,
                }
            )

        # Passage blocks
        tail = body[ctw_match.end() :] if ctw_match else body
        block_pattern = re.compile(r"(Read\s+(?:a|an)\s+[^\n]+\.)\s*(.*?)(?=Read\s+(?:a|an)\s+[^\n]+\.|$)", re.IGNORECASE | re.DOTALL)
        type_counter = {"daily_life": 0, "academic_passage": 0}

        for bm in block_pattern.finditer(tail):
            header = compact_spaces(bm.group(1))
            block_body = bm.group(2)
            questions, passage, _ = parse_mc_questions(block_body, answers, q_start_fallback=11)
            if not questions:
                continue

            task_type = classify_reading_task(header, passage)
            type_counter[task_type] += 1
            prefix = "daily" if task_type == "daily_life" else "acad"
            item_idx = type_counter[task_type]

            passage_lines = [ln.strip() for ln in passage.split("\n") if ln.strip()]
            title = passage_lines[0] if passage_lines else header.replace("Read ", "").rstrip(".")

            q_items = []
            for qi, q in enumerate(questions, 1):
                q_items.append(
                    {
                        "q_id": f"r_{test_set}_{module}_{prefix}{item_idx:02d}_q{qi}",
                        "question": q["question"],
                        "options": q["options"],
                        "correct_answer": q["correct_answer"],
                    }
                )

            reading_items.append(
                {
                    "id": f"r_{test_set}_{module}_{prefix}{item_idx:02d}",
                    "test_set": test_set,
                    "module": module,
                    "task_type": task_type,
                    "title": title,
                    "passage": compact_spaces(passage),
                    "questions": q_items,
                }
            )

    # Listening parsing
    for module_num in [1, 2]:
        module = f"m{module_num}"
        answers = answer_map.get(("listening", module), {})

        if module_num == 1:
            body = section_between(
                text,
                r"Listening Section,\s*Module\s*1\s*.*?Choose the best response\.",
                r"Listening Section,\s*Module\s*2",
            )
        else:
            body = section_between(
                text,
                r"Listening Section,\s*Module\s*2\s*.*?Choose the best response\.",
                r"Listening Section,\s*Module\s*1\s*Answer Key|Writing Section",
            )
        if not body:
            continue

        # CR: from start to first listen-to block
        split_match = re.search(r"Listen to (?:a|an) ", body, re.IGNORECASE)
        cr_chunk = body[: split_match.start()] if split_match else body
        cr_questions, _, _ = parse_mc_questions(cr_chunk, answers, q_start_fallback=1)

        for idx, q in enumerate(cr_questions, 1):
            prompt = q["question"]
            transcript = prompt
            audio_ext, audio_rel = assign_audio_for_item(
                test_set, module, "cr", idx, audio_pool, audio_cursor
            )
            listening_items.append(
                {
                    "id": f"{test_set}_{module}_cr{idx:02d}",
                    "test_set": test_set,
                    "module": module,
                    "task_type": "cr",
                    "audio_url": audio_rel,
                    "transcript": transcript,
                    "questions": [
                        {
                            "q_id": f"{test_set}_{module}_cr{idx:02d}_q1",
                            "question": prompt,
                            "options": q["options"],
                            "correct_answer": q["correct_answer"],
                        }
                    ],
                }
            )

        # Conversation / Announcement / Academic Talk blocks
        rem = body[split_match.start() :] if split_match else ""
        block_re = re.compile(
            r"(Listen to (?:a|an) [^.]+\.)\s*(.*?)(?=Listen to (?:a|an) [^.]+\.|$)",
            re.IGNORECASE | re.DOTALL,
        )
        type_counter = {"cv": 0, "an": 0, "at": 0}
        next_qnum = (max([q.get("_qnum", 0) for q in cr_questions]) if cr_questions else 0) + 1

        for bm in block_re.finditer(rem):
            lead = compact_spaces(bm.group(1)).lower()
            chunk = bm.group(2)

            if "conversation" in lead:
                task_type = "cv"
            elif "announcement" in lead:
                task_type = "an"
            else:
                task_type = "at"

            qs, transcript, next_qnum = parse_mc_questions(chunk, answers, q_start_fallback=next_qnum)
            if not qs:
                continue

            type_counter[task_type] += 1
            item_idx = type_counter[task_type]
            _, audio_rel = assign_audio_for_item(
                test_set, module, task_type, item_idx, audio_pool, audio_cursor
            )

            item_id = f"{test_set}_{module}_{task_type}{item_idx:02d}"
            q_items = []
            for q_idx, q in enumerate(qs, 1):
                q_items.append(
                    {
                        "q_id": f"{item_id}_q{q_idx}",
                        "question": q["question"],
                        "options": q["options"],
                        "correct_answer": q["correct_answer"],
                    }
                )

            listening_items.append(
                {
                    "id": item_id,
                    "test_set": test_set,
                    "module": module,
                    "task_type": task_type,
                    "audio_url": audio_rel,
                    "transcript": compact_spaces(transcript),
                    "questions": q_items,
                }
            )

    return ParseResult(reading_items=reading_items, listening_items=listening_items)


def assign_audio_for_item(
    test_set: str,
    module: str,
    task_type: str,
    item_index: int,
    audio_pool: Dict[Tuple[str, str, str], List[Path]],
    audio_cursor: Dict[Tuple[str, str, str], int],
) -> Tuple[str, str]:
    key = (test_set, module, task_type)
    candidates = audio_pool.get(key, [])
    src: Optional[Path] = None
    cursor = audio_cursor.get(key, 0)
    if cursor < len(candidates):
        src = candidates[cursor]
        audio_cursor[key] = cursor + 1

    if src is None:
        # fallback to same test_set/task_type (cross-module) to avoid empty links
        for mk in ["m1", "m2"]:
            alt_key = (test_set, mk, task_type)
            alt = audio_pool.get(alt_key, [])
            alt_cursor = audio_cursor.get(alt_key, 0)
            if alt_cursor < len(alt):
                src = alt[alt_cursor]
                audio_cursor[alt_key] = alt_cursor + 1
                break

    ext = src.suffix.lower() if src else ".ogg"
    out_name = f"{test_set}_{module}_{task_type}{item_index:02d}{ext}"
    out_path = AUDIO_OUT_DIR / out_name
    if src:
        out_path.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, out_path)

    return ext, f"/audio/listening/{out_name}"


def validate(listening_items: List[dict], reading_items: List[dict]) -> dict:
    broken_audio = []
    empty_answers = []

    for item in listening_items:
        audio_path = ROOT / "public" / item["audio_url"].lstrip("/")
        if not audio_path.exists():
            broken_audio.append(item["id"])
        for q in item.get("questions", []):
            if not str(q.get("correct_answer", "")).strip():
                empty_answers.append(q["q_id"])

    for item in reading_items:
        if item["task_type"] == "complete_the_words":
            if not item.get("answers") or any(not str(a).strip() for a in item["answers"]):
                empty_answers.append(item["id"])
        else:
            for q in item.get("questions", []):
                if not str(q.get("correct_answer", "")).strip():
                    empty_answers.append(q["q_id"])

    return {
        "broken_audio_count": len(broken_audio),
        "broken_audio_ids": broken_audio,
        "empty_answer_count": len(empty_answers),
        "empty_answer_ids": empty_answers,
    }


def per_test_stats(reading_items: List[dict], listening_items: List[dict]) -> dict:
    stats = {}
    tests = sorted({x["test_set"] for x in reading_items + listening_items})
    for ts in tests:
        r_items = [x for x in reading_items if x["test_set"] == ts]
        l_items = [x for x in listening_items if x["test_set"] == ts]

        r_q = 0
        for item in r_items:
            if item["task_type"] == "complete_the_words":
                r_q += len(item.get("answers", []))
            else:
                r_q += len(item.get("questions", []))

        l_q = sum(len(x.get("questions", [])) for x in l_items)
        stats[ts] = {
            "reading_items": len(r_items),
            "reading_questions": r_q,
            "listening_items": len(l_items),
            "listening_questions": l_q,
        }
    return stats


def main() -> None:
    AUDIO_OUT_DIR.mkdir(parents=True, exist_ok=True)
    DATA_DIR.mkdir(parents=True, exist_ok=True)

    # Clean only normalized listening output before rebuild.
    for p in AUDIO_OUT_DIR.glob("*"):
        if p.is_file() and p.suffix.lower() in {".mp3", ".ogg"}:
            p.unlink()

    extract_archives()
    audio_pool = collect_audio_pool()
    audio_cursor: Dict[Tuple[str, str, str], int] = {}

    reading_items: List[dict] = []
    listening_items: List[dict] = []

    for pdf_name, test_set in PDF_TO_SET.items():
        pdf_path = RAW_DIR / pdf_name
        if not pdf_path.exists():
            raise FileNotFoundError(f"Missing PDF: {pdf_path}")
        parsed = parse_pdf_dataset(pdf_path, test_set, audio_pool, audio_cursor)
        reading_items.extend(parsed.reading_items)
        listening_items.extend(parsed.listening_items)

    reading_path = DATA_DIR / "reading-2026.json"
    listening_path = DATA_DIR / "listening-2026.json"

    reading_path.write_text(json.dumps(reading_items, indent=2, ensure_ascii=False), encoding="utf-8")
    listening_path.write_text(json.dumps(listening_items, indent=2, ensure_ascii=False), encoding="utf-8")

    report = {
        "stats": per_test_stats(reading_items, listening_items),
        "validation": validate(listening_items, reading_items),
        "totals": {
            "reading_items": len(reading_items),
            "listening_items": len(listening_items),
            "reading_questions": sum(
                len(x.get("answers", [])) if x["task_type"] == "complete_the_words" else len(x.get("questions", []))
                for x in reading_items
            ),
            "listening_questions": sum(len(x.get("questions", [])) for x in listening_items),
            "audio_files": len([p for p in AUDIO_OUT_DIR.glob("*") if p.is_file()]),
        },
    }
    (DATA_DIR / "build-report.json").write_text(
        json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8"
    )

    print("Build completed.")
    print(json.dumps(report, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
