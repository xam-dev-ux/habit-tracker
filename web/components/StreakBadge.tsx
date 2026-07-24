"use client";

import type { Address } from "viem";
import { useReadContract } from "wagmi";
import { HABIT_TRACKER_ABI } from "@/lib/abi";
import { getContracts, isDeployed } from "@/lib/contracts";

// The headline streak number always comes from the on-chain view function, never from counting
// events — events are for the heatmap only, so the two never disagree in the UI.
export function StreakBadge({ chainId, address }: { chainId: number; address: Address }) {
  const deployed = isDeployed(chainId);
  const tracker = deployed ? getContracts(chainId).tracker : undefined;

  const { data: streak } = useReadContract({
    address: tracker,
    abi: HABIT_TRACKER_ABI,
    functionName: "currentStreak",
    args: [address],
    query: { enabled: Boolean(tracker) },
  });

  const { data: totalCheckIns } = useReadContract({
    address: tracker,
    abi: HABIT_TRACKER_ABI,
    functionName: "totalCheckIns",
    args: [address],
    query: { enabled: Boolean(tracker) },
  });

  return (
    <div className="flex gap-8">
      <div>
        <p className="text-4xl font-bold tabular-nums">{streak?.toString() ?? "—"}</p>
        <p className="text-sm text-neutral-500">day streak</p>
      </div>
      <div>
        <p className="text-4xl font-bold tabular-nums">{totalCheckIns?.toString() ?? "—"}</p>
        <p className="text-sm text-neutral-500">total check-ins</p>
      </div>
    </div>
  );
}
