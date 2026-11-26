"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import type { ReadingCompleteTheWordsItem } from "@/types/toefl";

type CompleteTheWordsProps = {
  item: ReadingCompleteTheWordsItem;
  value?: string[];
  onChange?: (answers: string[]) => void;
  disabled?: boolean;
};

type Segment = { type: "text"; value: string } | { type: "blank"; value: string };

function parseTemplate(template: string): Segment[] {
  const parts = template.split(/(\{\{[^}]+\}\})/g).filter(Boolean);
  return parts.map((part) => {
    const match = part.match(/^\{\{(.+)\}\}$/);
    if (match) {
      return { type: "blank", value: match[1] };
    }
    return { type: "text", value: part };
  });
}

function toMatrixFromValue(blankLengths: number[], value?: string[]) {
  return blankLengths.map((len, idx) => {
    const raw = value?.[idx] ?? "";
    const chars = raw.slice(0, len).split("");
    return Array.from({ length: len }, (_, i) => chars[i] ?? "");
  });
}

export default function CompleteTheWords({
  item,
  value,
  onChange,
  disabled = false,
}: CompleteTheWordsProps) {
  const segments = useMemo(() => parseTemplate(item.passage_template), [item.passage_template]);
  const blankLengths = useMemo(() => item.answers.map((answer) => answer.length), [item.answers]);

  const [inputs, setInputs] = useState<string[][]>(() => toMatrixFromValue(blankLengths, value));

  useEffect(() => {
    setInputs(toMatrixFromValue(blankLengths, value));
  }, [item.id, blankLengths, value]);

  const refs = useRef<Array<Array<HTMLInputElement | null>>>([]);

  function emitChange(next: string[][]) {
    onChange?.(next.map((chars) => chars.join("")));
  }

  function focusNext(blankIdx: number, charIdx: number) {
    const nextSameBlank = refs.current[blankIdx]?.[charIdx + 1];
    if (nextSameBlank) {
      nextSameBlank.focus();
      return;
    }

    const nextBlank = refs.current[blankIdx + 1]?.[0];
    nextBlank?.focus();
  }

  function focusPrevious(blankIdx: number, charIdx: number) {
    const prevSameBlank = refs.current[blankIdx]?.[charIdx - 1];
    if (prevSameBlank) {
      prevSameBlank.focus();
      return;
    }

    const prevBlank = refs.current[blankIdx - 1];
    if (prevBlank && prevBlank.length > 0) {
      prevBlank[prevBlank.length - 1]?.focus();
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="text-[15px] leading-8 text-slate-800">
        {segments.map((segment, segmentIdx) => {
          if (segment.type === "text") {
            return <span key={`${item.id}-text-${segmentIdx}`}>{segment.value}</span>;
          }

          const blankIdx = segments
            .slice(0, segmentIdx + 1)
            .filter((s) => s.type === "blank").length - 1;

          const chars = inputs[blankIdx] ?? [];

          return (
            <span
              key={`${item.id}-blank-${blankIdx}`}
              className="mx-1 inline-flex items-center gap-1 align-middle"
            >
              {chars.map((char, charIdx) => (
                <input
                  key={`${item.id}-blank-${blankIdx}-char-${charIdx}`}
                  ref={(el) => {
                    refs.current[blankIdx] ??= [];
                    refs.current[blankIdx][charIdx] = el;
                  }}
                  value={char}
                  disabled={disabled}
                  inputMode="text"
                  maxLength={1}
                  className="h-8 w-8 rounded-md border border-slate-300 text-center text-sm font-semibold uppercase outline-none ring-slate-300 transition focus:ring-2"
                  onChange={(event) => {
                    const raw = event.target.value;
                    const nextChar = raw.slice(-1).toUpperCase();

                    const next = inputs.map((row) => [...row]);
                    next[blankIdx][charIdx] = nextChar;
                    setInputs(next);
                    emitChange(next);

                    if (nextChar) {
                      focusNext(blankIdx, charIdx);
                    }
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Backspace") {
                      event.preventDefault();
                      const next = inputs.map((row) => [...row]);

                      if (next[blankIdx][charIdx]) {
                        next[blankIdx][charIdx] = "";
                        setInputs(next);
                        emitChange(next);
                        return;
                      }

                      focusPrevious(blankIdx, charIdx);

                      const prevInSameBlank = charIdx - 1;
                      if (prevInSameBlank >= 0) {
                        next[blankIdx][prevInSameBlank] = "";
                      } else if (blankIdx > 0) {
                        const prevBlankLast = next[blankIdx - 1].length - 1;
                        next[blankIdx - 1][prevBlankLast] = "";
                      }

                      setInputs(next);
                      emitChange(next);
                    }

                    if (event.key === "ArrowLeft") {
                      event.preventDefault();
                      focusPrevious(blankIdx, charIdx);
                    }

                    if (event.key === "ArrowRight") {
                      event.preventDefault();
                      focusNext(blankIdx, charIdx);
                    }
                  }}
                  onFocus={(event) => {
                    event.currentTarget.select();
                  }}
                />
              ))}
            </span>
          );
        })}
      </div>
    </div>
  );
}