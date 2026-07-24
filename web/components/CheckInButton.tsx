"use client";

import { useEffect, useMemo, useState } from "react";
import type { Hash } from "viem";
import { useAccount, usePublicClient, useReadContract, useWaitForTransactionReceipt, useWalletClient } from "wagmi";
import { HABIT_TRACKER_ABI } from "@/lib/abi";
import { BUILDER_CODE_DATA_SUFFIX } from "@/lib/builderCode";
import { getContracts, isDeployed } from "@/lib/contracts";

const DAY_SECONDS = 86400;

export function CheckInButton() {
  const { address, isConnected, chainId } = useAccount();
  const deployed = chainId !== undefined && isDeployed(chainId);
  const tracker = deployed && chainId !== undefined ? getContracts(chainId).tracker : undefined;
  const { data: walletClient } = useWalletClient();
  const publicClient = usePublicClient();

  const [confirmingReset, setConfirmingReset] = useState(false);
  const [optimisticStreak, setOptimisticStreak] = useState<number | null>(null);
  const [txHash, setTxHash] = useState<Hash | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: canCheckIn, refetch: refetchCanCheckIn } = useReadContract({
    address: tracker,
    abi: HABIT_TRACKER_ABI,
    functionName: "canCheckInToday",
    args: address ? [address] : undefined,
    query: { enabled: Boolean(tracker && address) },
  });

  const { data: lastCheckIn, refetch: refetchLastCheckIn } = useReadContract({
    address: tracker,
    abi: HABIT_TRACKER_ABI,
    functionName: "lastCheckIn",
    args: address ? [address] : undefined,
    query: { enabled: Boolean(tracker && address) },
  });

  const { data: currentStreak, refetch: refetchStreak } = useReadContract({
    address: tracker,
    abi: HABIT_TRACKER_ABI,
    functionName: "currentStreak",
    args: address ? [address] : undefined,
    query: { enabled: Boolean(tracker && address) },
  });

  // Mirrors the contract's own reset condition (lastDay < today - 1) so the UI can warn before
  // the transaction, instead of surprising the user with an optimistic +1 that later corrects
  // itself down to 1.
  const willReset = useMemo(() => {
    if (lastCheckIn === undefined || lastCheckIn === 0n) return false;
    const today = Math.floor(Date.now() / 1000 / DAY_SECONDS);
    const lastDay = Number(lastCheckIn / BigInt(DAY_SECONDS));
    return today - lastDay > 1;
  }, [lastCheckIn]);

  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash: txHash });

  useEffect(() => {
    if (!isSuccess) return;
    refetchCanCheckIn();
    refetchLastCheckIn();
    refetchStreak();
    setOptimisticStreak(null);
    setTxHash(undefined);
  }, [isSuccess, refetchCanCheckIn, refetchLastCheckIn, refetchStreak]);

  async function submit() {
    if (!tracker || !walletClient || !address || !publicClient) return;
    setConfirmingReset(false);
    setOptimisticStreak(willReset ? 1 : Number(currentStreak ?? 0n) + 1);
    setIsSubmitting(true);
    try {
      // Estimate gas explicitly with a safety margin instead of relying on the wallet's own
      // estimate: a mainnet checkIn() failed out-of-gas at 62598/63087 — the B20 precompile
      // calls inside (balanceOf / mintWithMemo / burnBlocked) apparently leave less headroom
      // than typical wallet gas-estimation heuristics assume.
      const estimated = await publicClient.estimateContractGas({
        address: tracker,
        abi: HABIT_TRACKER_ABI,
        functionName: "checkIn",
        account: address,
        dataSuffix: BUILDER_CODE_DATA_SUFFIX,
      });
      const gas = (estimated * 130n) / 100n;

      // dataSuffix (ERC-8021 Builder Code attribution) is set here rather than on a global
      // wagmi config, since this project's wagmi version predates config-level dataSuffix
      // support — viem's writeContract itself accepts it directly on any client.
      const hash = await walletClient.writeContract({
        address: tracker,
        abi: HABIT_TRACKER_ABI,
        functionName: "checkIn",
        dataSuffix: BUILDER_CODE_DATA_SUFFIX,
        gas,
      });
      setTxHash(hash);
    } catch {
      setOptimisticStreak(null);
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleClick() {
    if (willReset) {
      setConfirmingReset(true);
      return;
    }
    submit();
  }

  if (!isConnected) {
    return <p className="text-sm text-neutral-500">Connect your wallet to check in.</p>;
  }
  if (!deployed) {
    return <p className="text-sm text-neutral-500">HabitTracker is not deployed on this network yet.</p>;
  }

  const busy = isSubmitting || isConfirming;
  const alreadyCheckedIn = canCheckIn === false;

  return (
    <div className="flex flex-col gap-3">
      <button
        onClick={handleClick}
        disabled={busy || alreadyCheckedIn}
        className="rounded-lg bg-blue-600 px-6 py-3 font-medium text-white transition-opacity disabled:opacity-40"
      >
        {alreadyCheckedIn ? "Checked in today" : busy ? "Confirming…" : "Check In Today"}
      </button>

      {optimisticStreak !== null && busy && (
        <p className="text-sm text-neutral-500">Streak will be {optimisticStreak} once confirmed.</p>
      )}

      {confirmingReset && (
        <div className="rounded-lg border border-amber-400 bg-amber-50 p-4 text-sm dark:bg-amber-950">
          <p className="mb-3">
            This will reset your streak of {currentStreak?.toString() ?? "?"} days to 1 — continue?
          </p>
          <div className="flex gap-2">
            <button onClick={submit} className="rounded bg-amber-600 px-3 py-1 text-white">
              Reset and check in
            </button>
            <button onClick={() => setConfirmingReset(false)} className="rounded border px-3 py-1">
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
