import { createPublicClient, http, type PublicClient } from "viem";
import { base, baseSepolia } from "wagmi/chains";

const clients: Record<number, PublicClient> = {
  [baseSepolia.id]: createPublicClient({ chain: baseSepolia, transport: http() }) as PublicClient,
  [base.id]: createPublicClient({ chain: base, transport: http() }) as PublicClient,
};

export function getPublicClient(chainId: number): PublicClient {
  const client = clients[chainId];
  if (!client) throw new Error(`No public client configured for chain ${chainId}`);
  return client;
}
