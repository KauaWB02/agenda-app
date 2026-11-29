"use client";

type LiveClockProps = {
  now: Date;
  ready: boolean;
};

export function LiveClock({ now, ready }: LiveClockProps) {
  const hours = now.getHours() % 12;
  const minutes = now.getMinutes();
  const seconds = now.getSeconds();
  const millis = now.getMilliseconds();

  const secondDeg = (seconds + millis / 1000) * 6;
  const minuteDeg = (minutes + seconds / 60) * 6;
  const hourDeg = (hours + minutes / 60) * 30;

  const digital = now.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  return (
    <div className="clock-stage relative mx-auto flex w-full max-w-[280px] flex-col items-center gap-6 sm:max-w-[320px]">
      <div className="relative aspect-square w-full rounded-full">
        <div className="clock-glow absolute inset-[-8%] rounded-full" aria-hidden />
        <div className="clock-face relative h-full w-full overflow-hidden rounded-full border border-[color:var(--ink-soft)]/20 bg-[color:var(--face)] shadow-[inset_0_1px_0_rgba(255,255,255,0.55)]">
          {Array.from({ length: 12 }).map((_, i) => {
            const angle = (i + 1) * 30;
            return (
              <div
                key={i}
                className="pointer-events-none absolute inset-0"
                style={{ transform: `rotate(${angle}deg)` }}
                aria-hidden
              >
                <span
                  className="absolute left-1/2 top-[7%] -translate-x-1/2 text-[0.7rem] font-medium tracking-wide text-[color:var(--ink-muted)] sm:text-sm"
                  style={{ transform: `translateX(-50%) rotate(-${angle}deg)` }}
                >
                  {i + 1}
                </span>
              </div>
            );
          })}

          <div
            className="absolute left-1/2 top-1/2 h-[22%] w-[4px] origin-bottom rounded-full bg-[color:var(--ink)]"
            style={{
              transform: `translate(-50%, -100%) rotate(${hourDeg}deg)`,
              transition: ready ? "transform 0.2s ease-out" : undefined,
            }}
            aria-hidden
          />
          <div
            className="absolute left-1/2 top-1/2 h-[32%] w-[3px] origin-bottom rounded-full bg-[color:var(--ink)]"
            style={{
              transform: `translate(-50%, -100%) rotate(${minuteDeg}deg)`,
              transition: ready ? "transform 0.2s ease-out" : undefined,
            }}
            aria-hidden
          />
          <div
            className="absolute left-1/2 top-1/2 h-[36%] w-[1.5px] origin-bottom rounded-full bg-[color:var(--mark)]"
            style={{
              transform: `translate(-50%, -100%) rotate(${secondDeg}deg)`,
            }}
            aria-hidden
          />
          <div
            className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[color:var(--mark)] ring-2 ring-[color:var(--face)]"
            aria-hidden
          />
        </div>
      </div>

      <p
        className="font-[family-name:var(--font-display)] text-4xl tracking-tight text-[color:var(--ink)] tabular-nums sm:text-5xl"
        aria-live="polite"
        aria-atomic="true"
      >
        {ready ? digital : "--:--:--"}
      </p>
    </div>
  );
}
