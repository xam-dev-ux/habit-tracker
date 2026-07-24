import { connectorsForWallets } from "@rainbow-me/rainbowkit";
import { injectedWallet, metaMaskWallet, rabbyWallet, walletConnectWallet } from "@rainbow-me/rainbowkit/wallets";
import { createConfig, http } from "wagmi";
import { base, baseSepolia } from "wagmi/chains";

// Deliberately built from individual wallet connectors rather than RainbowKit's
// `getDefaultConfig`/default wallet groups: the default list includes Coinbase Wallet, whose
// connector now routes through the Base Account (Smart Wallet) SDK and drags in optional x402
// payment packages that aren't installed, breaking the Next.js build. This project targets
// injected wallets + WalletConnect only — no Smart Wallet support in v1 — so those connectors
// are never imported in the first place.
const connectors = connectorsForWallets(
  [
    {
      groupName: "Recommended",
      wallets: [injectedWallet, metaMaskWallet, rabbyWallet, walletConnectWallet],
    },
  ],
  {
    appName: "Habit Tracker",
    // RainbowKit throws at config-construction time (i.e. at module load, during SSR/build)
    // on an empty projectId, which would break every page render — not just WalletConnect
    // usage. Falls back to a placeholder so the app builds and injected wallets work fully;
    // only the WalletConnect connector itself needs a real id from cloud.walletconnect.com,
    // set via NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID (see .env.example).
    projectId: process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || "00000000000000000000000000000000",
  },
);

export const wagmiConfig = createConfig({
  chains: [baseSepolia, base],
  connectors,
  ssr: true,
  transports: {
    [baseSepolia.id]: http(),
    [base.id]: http(),
  },
});
