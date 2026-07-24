import type { Address } from "viem";

interface ChainContracts {
  tracker: Address;
  streakToken: Address;
  /** Block the HabitTracker was deployed at — the floor for event-log pagination. */
  deployedAt: number;
}

// Placeholders until deployment. Update these three fields per chain — nothing else in the
// frontend needs to change to pick up a real deployment.
export const CONTRACTS: Record<number, ChainContracts> = {
  84532: {
    // Base Sepolia
    tracker: "0x85e1C4c91E52b61f8536fc4cDd0BF9948d738C21",
    streakToken: "0xb2000000000000000000007A4838593644c49832",
    deployedAt: 44574887,
  },
  8453: {
    // Base mainnet — filled post-Azul
    tracker: "0x0000000000000000000000000000000000000000",
    streakToken: "0x0000000000000000000000000000000000000000",
    deployedAt: 0,
  },
};

export function getContracts(chainId: number): ChainContracts {
  const contracts = CONTRACTS[chainId];
  if (!contracts) throw new Error(`No HabitTracker deployment configured for chain ${chainId}`);
  return contracts;
}

export function isDeployed(chainId: number): boolean {
  const contracts = CONTRACTS[chainId];
  return contracts !== undefined && contracts.tracker !== "0x0000000000000000000000000000000000000000";
}
