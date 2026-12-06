import React, { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Clock } from "lucide-react";

export interface ClockTimePickerProps {
  hour: number;
  onChange: (hour: number) => void;
  minHour?: number;
  maxHour?: number;
}

const DIAL_SIZE = 192;
const DIAL_CENTER = DIAL_SIZE / 2;
const NUMBER_RADIUS = 72;
const TICK_OUTER_RADIUS = 88;
const TICK_INNER_RADIUS = 83;
const CLOCK_NUMBERS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;

export function formatForecastHour(hour: number): string {
  const hour12 = ((hour + 11) % 12) + 1;
  return `${hour12}:00 ${hour < 12 ? "AM" : "PM"}`;
}

function getPeriodLabel(hour: number): string {
  if (hour < 12) return "Morning";
  if (hour < 17) return "Afternoon";
  return "Evening";
}

/**
 * Maps a 12-hour dial position (1..12) to a valid 24-hour forecast hour (7..19).
 * Visiting hours span 7:00 AM (7) through 7:00 PM (19):
 * - 8..11 exist only in AM (8..11)
 * - 12 and 1..6 exist only in PM (12..18)
 * - 7 exists in both AM (7) and PM (19), respecting the active AM/PM period.
 */
function resolveHourFromClockNumber(
  num12: number,
  isPM: boolean,
  minHour: number,
  maxHour: number,
): number {
  let candidate: number;
  if (num12 === 12) {
    candidate = 12;
  } else if (num12 >= 1 && num12 <= 6) {
    candidate = num12 + 12;
  } else if (num12 >= 8 && num12 <= 11) {
    candidate = num12;
  } else {
    // 7 appears in both AM (7:00 AM) and PM (7:00 PM)
    candidate = isPM ? 19 : 7;
  }
  return Math.max(minHour, Math.min(maxHour, candidate));
}

function isNumberInPeriod(num12: number, isPM: boolean): boolean {
  if (num12 === 7) return true;
  if (isPM) return num12 === 12 || (num12 >= 1 && num12 <= 6);
  return num12 >= 8 && num12 <= 11;
}

function getClockNumberCoordinates(num12: number, radius: number) {
  const index = num12 % 12;
  const angle = (index / 12) * 2 * Math.PI - Math.PI / 2;
  return {
    x: DIAL_CENTER + radius * Math.cos(angle),
    y: DIAL_CENTER + radius * Math.sin(angle),
  };
}

export function ClockTimePicker({
  hour,
  onChange,
  minHour = 7,
  maxHour = 19,
}: ClockTimePickerProps) {
  const dialRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const isPM = hour >= 12;
  const selected12 = ((hour + 11) % 12) + 1;
  const handCoords = getClockNumberCoordinates(selected12, NUMBER_RADIUS);

  const handleTogglePeriod = (targetPM: boolean) => {
    if (targetPM === isPM) return;
    if (targetPM) {
      // AM -> PM: 7 AM -> 7 PM, 8..11 AM -> 12 PM
      const next = hour === 7 ? 19 : 12;
      onChange(Math.max(minHour, Math.min(maxHour, next)));
    } else {
      // PM -> AM: 7 PM -> 7 AM, 12 PM -> 11 AM, 1..6 PM -> 7 AM
      const next = hour === 19 ? 7 : hour === 12 ? 11 : 7;
      onChange(Math.max(minHour, Math.min(maxHour, next)));
    }
  };

  const selectFromPointer = (clientX: number, clientY: number) => {
    if (!dialRef.current) return;
    const rect = dialRef.current.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    // Avoid jitter right at the exact center pivot
    if (Math.hypot(dx, dy) < 10) return;

    let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
    if (deg < 0) deg += 360;
    const step = Math.round(deg / 30) % 12;
    const num12 = step === 0 ? 12 : step;
    const nextHour = resolveHourFromClockNumber(num12, isPM, minHour, maxHour);
    if (nextHour !== hour) {
      onChange(nextHour);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    setIsDragging(true);
    if (typeof e.currentTarget.setPointerCapture === "function") {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore in synthetic test environments
      }
    }
    if (!(e.target instanceof HTMLElement && e.target.closest("button"))) {
      selectFromPointer(e.clientX, e.clientY);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    selectFromPointer(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setIsDragging(false);
    if (typeof e.currentTarget.releasePointerCapture === "function") {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore in synthetic test environments
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      onChange(Math.min(maxHour, hour + 1));
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      onChange(Math.max(minHour, hour - 1));
    }
  };

  return (
    <div className="space-y-3" role="group" aria-label="Select visiting time">
      {/* Digital Readout + AM/PM & Step Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm">
          <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>Time:</span>
          <b className="text-base tabular-nums" data-testid="clock-selected-time">
            {formatForecastHour(hour)}
          </b>
          <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
            {getPeriodLabel(hour)}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <div
            className="inline-flex rounded-lg border bg-muted p-0.5 text-xs font-semibold"
            role="group"
            aria-label="AM or PM"
          >
            <button
              type="button"
              onClick={() => handleTogglePeriod(false)}
              aria-pressed={!isPM}
              className={`rounded-md px-2 py-0.5 transition-colors ${
                !isPM
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              AM
            </button>
            <button
              type="button"
              onClick={() => handleTogglePeriod(true)}
              aria-pressed={isPM}
              className={`rounded-md px-2 py-0.5 transition-colors ${
                isPM
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              PM
            </button>
          </div>

          <div className="inline-flex items-center rounded-lg border bg-background">
            <button
              type="button"
              onClick={() => onChange(Math.max(minHour, hour - 1))}
              disabled={hour <= minHour}
              aria-label="Previous hour"
              className="p-1 text-muted-foreground hover:text-foreground disabled:opacity-35 disabled:pointer-events-none"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onChange(Math.min(maxHour, hour + 1))}
              disabled={hour >= maxHour}
              aria-label="Next hour"
              className="p-1 text-muted-foreground hover:text-foreground disabled:opacity-35 disabled:pointer-events-none border-l"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Analog Clock Dial */}
      <div className="flex flex-col items-center">
        <div
          ref={dialRef}
          tabIndex={0}
          onKeyDown={handleKeyDown}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          aria-label={`Clock dial, currently ${formatForecastHour(hour)}. Use arrow keys or click an hour.`}
          className="relative select-none touch-none rounded-full border border-border bg-muted/70 shadow-inner focus:outline-none focus:ring-2 focus:ring-primary/50"
          style={{ width: DIAL_SIZE, height: DIAL_SIZE }}
        >
          {/* Clock Ticks & Hand SVG */}
          <svg
            width={DIAL_SIZE}
            height={DIAL_SIZE}
            viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}
            className="pointer-events-none absolute inset-0"
            aria-hidden="true"
          >
            {CLOCK_NUMBERS.map((num12) => {
              const outer = getClockNumberCoordinates(num12, TICK_OUTER_RADIUS);
              const inner = getClockNumberCoordinates(num12, TICK_INNER_RADIUS);
              return (
                <line
                  key={num12}
                  x1={inner.x}
                  y1={inner.y}
                  x2={outer.x}
                  y2={outer.y}
                  stroke="currentColor"
                  strokeWidth={num12 % 3 === 0 ? 1.5 : 1}
                  className="text-border"
                />
              );
            })}

            {/* Clock Hand */}
            <line
              x1={DIAL_CENTER}
              y1={DIAL_CENTER}
              x2={handCoords.x}
              y2={handCoords.y}
              stroke="var(--primary)"
              strokeWidth={2.5}
              strokeLinecap="round"
            />
            {/* Center Pivot */}
            <circle cx={DIAL_CENTER} cy={DIAL_CENTER} r={4.5} fill="var(--primary)" />
            <circle cx={DIAL_CENTER} cy={DIAL_CENTER} r={1.75} fill="var(--primary-foreground)" />
          </svg>

          {/* Hour Buttons */}
          {CLOCK_NUMBERS.map((num12) => {
            const { x, y } = getClockNumberCoordinates(num12, NUMBER_RADIUS);
            const targetHour = resolveHourFromClockNumber(num12, isPM, minHour, maxHour);
            const isSelected = num12 === selected12;
            const inActivePeriod = isNumberInPeriod(num12, isPM);
            const targetLabel = formatForecastHour(targetHour);

            return (
              <button
                key={num12}
                type="button"
                onClick={() => onChange(targetHour)}
                aria-label={`Select ${targetLabel}`}
                aria-pressed={isSelected}
                title={targetLabel}
                style={{
                  left: `${x}px`,
                  top: `${y}px`,
                  transform: "translate(-50%, -50%)",
                }}
                className={`absolute z-10 flex h-8 w-8 items-center justify-center rounded-full text-xs transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-primary text-primary-foreground font-bold shadow-sm"
                    : inActivePeriod
                      ? "text-foreground font-semibold hover:bg-primary/15"
                      : "text-muted-foreground/65 font-medium hover:bg-primary/10 hover:text-foreground"
                }`}
              >
                {num12}
              </button>
            );
          })}
        </div>

        <p className="mt-1.5 text-[11px] text-muted-foreground">
          Click or drag the clock hand · Visiting hours 7 AM – 7 PM
        </p>
      </div>
    </div>
  );
}
