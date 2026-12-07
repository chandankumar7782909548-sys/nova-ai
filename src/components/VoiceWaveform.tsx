interface VoiceWaveformProps {
  amplitude: number;
  active: boolean;
  speaking: boolean;
}

export function VoiceWaveform({ amplitude, active, speaking }: VoiceWaveformProps) {
  const bars = 28;
  return (
    <div
      className="flex items-center justify-center gap-1 h-10 px-4"
      aria-label={active ? "Voice waveform active" : "Voice waveform idle"}
    >
      {Array.from({ length: bars }).map((_, idx) => {
        const centerDist = Math.abs(idx - (bars - 1) / 2) / ((bars - 1) / 2);
        const envelope = 1 - centerDist * 0.65;
        const ripple = Math.abs(Math.sin(idx * 0.65 + amplitude * 14));
        const heightPct = active
          ? Math.max(12, Math.min(96, (0.18 + amplitude * 1.45 * ripple) * envelope * 100))
          : 12;

        return (
          <span
            key={idx}
            className={`w-1 rounded-full transition-[height,opacity] duration-100 ${
              speaking
                ? "bg-sky-400 dark:bg-sky-400"
                : active
                  ? "bg-cyan-600 dark:bg-cyan-400"
                  : "bg-slate-300 dark:bg-slate-700"
            }`}
            style={{
              height: `${heightPct}%`,
              opacity: active ? 0.9 : 0.45,
            }}
          />
        );
      })}
    </div>
  );
}
