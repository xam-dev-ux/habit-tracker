"use client";

import type { Address } from "viem";
import { isAddress } from "viem";
import { useChainId } from "wagmi";
import { Calendar } from "@/components/Calendar";
import { StreakBadge } from "@/components/StreakBadge";

// Wallet-aware client page — never statically prerendered, so it doesn't need a real
// WalletConnect projectId at build time.
export const dynamic = "force-dynamic";

export default function PublicStreakPage({ params }: { params: { address: string } }) {
  const { address: rawAddress } = params;
  // Defaults to the first configured chain (Base Sepolia) when no wallet is connected.
  const chainId = useChainId();

  if (!isAddress(rawAddress)) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16">
        <p className="text-red-600">Not a valid address: {rawAddress}</p>
      </main>
    );
  }

  const address = rawAddress as Address;

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 px-4 py-16">
      <header className="flex flex-col gap-2">
        <h1 className="text-xl font-bold">Habit streak</h1>
        <p className="break-all text-sm text-neutral-500">{address}</p>
      </header>

      <section className="flex flex-col gap-6">
        <StreakBadge chainId={chainId} address={address} />
        <Calendar chainId={chainId} address={address} />
      </section>
    </main>
  );
}
