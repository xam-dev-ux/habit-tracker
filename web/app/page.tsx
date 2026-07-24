"use client";

import Link from "next/link";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useAccount } from "wagmi";
import { Calendar } from "@/components/Calendar";
import { CheckInButton } from "@/components/CheckInButton";
import { StreakBadge } from "@/components/StreakBadge";

// Wallet-connected client page — never statically prerendered, so it doesn't need a real
// WalletConnect projectId at build time.
export const dynamic = "force-dynamic";

export default function Home() {
  const { address, isConnected, chainId } = useAccount();

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 px-4 py-16">
      <header className="flex flex-col gap-4">
        <h1 className="text-2xl font-bold">Habit Tracker</h1>
        <p className="text-neutral-600 dark:text-neutral-400">
          Check in daily. Your streak is a soulbound B20 token on Base. Miss a day, and the
          streak resets onchain.
        </p>
        <div>
          <ConnectButton />
        </div>
      </header>

      {isConnected && address && chainId ? (
        <section className="flex flex-col gap-6">
          <StreakBadge chainId={chainId} address={address} />
          <CheckInButton />
          <Calendar chainId={chainId} address={address} />
          <Link href={`/${address}`} className="text-sm text-blue-600 hover:underline">
            Share your streak: /{address}
          </Link>
        </section>
      ) : (
        <p className="text-sm text-neutral-500">Connect a wallet to see your streak.</p>
      )}
    </main>
  );
}
