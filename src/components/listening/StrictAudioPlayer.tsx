"use client";

import { useEffect, useRef, useState } from "react";

type StrictAudioPlayerProps = {
  src: string;
  mode?: "practice" | "simulation";
  className?: string;
  onReadyToAnswerChange?: (ready: boolean) => void;
};

export default function StrictAudioPlayer({
  src,
  mode = "practice",
  className,
  onReadyToAnswerChange,
}: StrictAudioPlayerProps) {
  const isSimulation = mode === "simulation";
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [playedOnce, setPlayedOnce] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    setEnded(false);
    setIsPlaying(false);
    setPlayedOnce(false);
    setCurrentTime(0);
    setDuration(0);
    onReadyToAnswerChange?.(!isSimulation);
  }, [src, isSimulation, onReadyToAnswerChange]);

  function handleEnded() {
    setEnded(true);
    setIsPlaying(false);
    setPlayedOnce(true);
    onReadyToAnswerChange?.(true);
  }

  function handlePlaySimulationAudio() {
    const audio = audioRef.current;
    if (!audio || playedOnce) {
      return;
    }
    audio.play();
  }

  function handleReplayFreeMode() {
    const audio = audioRef.current;
    if (!audio) {
      return;
    }
    audio.currentTime = 0;
    audio.play();
  }

  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className={["rounded-xl border border-slate-200 bg-white p-4 shadow-sm", className ?? ""].join(" ")}>
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-semibold text-slate-800">Audio Player</p>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
          {isSimulation ? "Simulation Mode" : "Practice Mode"}
        </span>
      </div>

      <audio
        ref={audioRef}
        src={src}
        controls={!isSimulation}
        onLoadedMetadata={(event) => {
          setDuration(event.currentTarget.duration || 0);
        }}
        onTimeUpdate={(event) => {
          setCurrentTime(event.currentTarget.currentTime || 0);
        }}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={handleEnded}
        className={isSimulation ? "hidden" : "w-full"}
      />

      {isSimulation ? (
        <div className="space-y-2 text-sm text-slate-700">
          <p>Listen carefully. Audio can be played once only during Simulation.</p>
          <div className="h-2 w-full rounded-full bg-slate-200">
            <div
              className="h-2 rounded-full bg-sky-600 transition-all"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <p>Status: {ended ? "Audio Completed (1/1)" : isPlaying ? "Playing..." : "Waiting"}</p>
          <button
            type="button"
            onClick={handlePlaySimulationAudio}
            disabled={playedOnce || isPlaying}
            className="rounded-md bg-slate-900 px-3 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            Play Audio
          </button>
        </div>
      ) : (
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={handleReplayFreeMode}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Replay
          </button>
        </div>
      )}
    </div>
  );
}