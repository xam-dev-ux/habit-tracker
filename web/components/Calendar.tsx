"use client";

import { useMemo } from "react";
import type { Address } from "viem";
import { useCheckInHistory } from "@/lib/useCheckInHistory";

const DAYS_IN_WINDOW = 90;
const SECONDS_PER_DAY = 86400;

function longestRun(dayIndices: number[]): number {
  if (dayIndices.length === 0) return 0;
  const sorted = [...new Set(dayIndices)].sort((a, b) => a - b);
  let longest = 1;
  let current = 1;
  for (let i = 1; i < sorted.length; i++) {
    current = sorted[i] === sorted[i - 1] + 1 ? current + 1 : 1;
    longest = Math.max(longest, current);
  }
  return longest;
}

export function Calendar({ chainId, address }: { chainId: number; address: Address }) {
  const { events, loading, truncated } = useCheckInHistory(chainId, address);

  const checkedInDays = useMemo(() => new Set(events.map((e) => e.dayIndex)), [events]);
  const longestVisible = useMemo(() => longestRun(events.map((e) => e.dayIndex)), [events]);

  const todayIndex = Math.floor(Date.now() / 1000 / SECONDS_PER_DAY);
  const days = useMemo(
    () => Array.from({ length: DAYS_IN_WINDOW }, (_, i) => todayIndex - (DAYS_IN_WINDOW - 1 - i)),
    [todayIndex],
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-[repeat(15,minmax(0,1fr))] gap-1">
        {days.map((dayIndex) => {
          const checkedIn = checkedInDays.has(dayIndex);
          const date = new Date(dayIndex * SECONDS_PER_DAY * 1000);
          return (
            <div
              key={dayIndex}
              title={date.toISOString().slice(0, 10)}
              className={`aspect-square rounded-sm ${
                checkedIn ? "bg-green-500" : "bg-neutral-200 dark:bg-neutral-800"
              }`}
            />
          );
        })}
      </div>

      <div className="flex items-center gap-4 text-sm text-neutral-500">
        <span>Longest streak (visible window): {longestVisible} days</span>
        {loading && <span>Loading history…</span>}
      </div>

      {truncated && (
        <p className="text-xs text-neutral-500">
          Showing partial history — the public RPC limited how far back this query could go.
        </p>
      )}
    </div>
  );
}
