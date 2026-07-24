"use client";

import { useEffect, useRef, useState } from "react";
import type { Address } from "viem";
import { HABIT_TRACKER_ABI } from "./abi";
import { getContracts } from "./contracts";
import { getPublicClient } from "./viem";

const TARGET_WINDOW_DAYS = 90;
const BASE_BLOCK_TIME_SECONDS = 2;
const SECONDS_PER_DAY = 86400;
const BLOCKS_PER_DAY = SECONDS_PER_DAY / BASE_BLOCK_TIME_SECONDS;
const TARGET_WINDOW_BLOCKS = BigInt(Math.round(TARGET_WINDOW_DAYS * BLOCKS_PER_DAY));

// Public RPCs cap the block range per eth_getLogs call at wildly different limits. Start
// optimistic and halve on a rejected range instead of hardcoding a small chunk that would
// turn a 90-day window into thousands of sequential requests.
const INITIAL_CHUNK_SIZE = 10_000n;
const MIN_CHUNK_SIZE = 500n;
// Safety valve: stop paginating rather than let a slow/limited RPC hang the page indefinitely.
const MAX_REQUESTS = 200;

export interface CheckInEvent {
  /** block.timestamp / DAY at emission time, decoded from the event memo. */
  dayIndex: number;
  blockNumber: bigint;
}

export interface CheckInHistoryState {
  events: CheckInEvent[];
  loading: boolean;
  /** True if pagination stopped (RPC limits / request cap) before reaching deployedAt. */
  truncated: boolean;
}

const cache = new Map<string, CheckInEvent[]>();

export function useCheckInHistory(chainId: number, user: Address): CheckInHistoryState {
  const [state, setState] = useState<CheckInHistoryState>(() => {
    const cached = cache.get(`${chainId}:${user}`);
    return cached
      ? { events: cached, loading: false, truncated: false }
      : { events: [], loading: true, truncated: false };
  });
  const cancelledRef = useRef(false);

  useEffect(() => {
    const cacheKey = `${chainId}:${user}`;
    const cached = cache.get(cacheKey);
    if (cached) {
      setState({ events: cached, loading: false, truncated: false });
      return;
    }

    cancelledRef.current = false;
    setState({ events: [], loading: true, truncated: false });

    async function run() {
      const client = getPublicClient(chainId);
      const { tracker, deployedAt } = getContracts(chainId);
      const deployedAtBlock = BigInt(deployedAt);

      const latest = await client.getBlockNumber();
      const windowFloor = latest > TARGET_WINDOW_BLOCKS ? latest - TARGET_WINDOW_BLOCKS : 0n;
      const floor = windowFloor > deployedAtBlock ? windowFloor : deployedAtBlock;

      let chunkSize = INITIAL_CHUNK_SIZE;
      let to = latest;
      let requests = 0;
      let truncated = false;
      const collected: CheckInEvent[] = [];

      while (to >= floor && requests < MAX_REQUESTS) {
        const from = to - chunkSize + 1n > floor ? to - chunkSize + 1n : floor;

        try {
          const logs = await client.getContractEvents({
            address: tracker,
            abi: HABIT_TRACKER_ABI,
            eventName: "CheckedIn",
            args: { user },
            fromBlock: from,
            toBlock: to,
          });
          requests += 1;

          for (const log of logs) {
            if (log.args.memo === undefined) continue;
            collected.push({ dayIndex: Number(BigInt(log.args.memo)), blockNumber: log.blockNumber });
          }

          if (!cancelledRef.current) {
            setState({ events: [...collected], loading: true, truncated: false });
          }

          if (from === floor) break;
          to = from - 1n;
        } catch {
          // RPC rejected the range (too large, or a transient failure). Back off and retry the
          // same window with a smaller chunk before giving up on this slice of history.
          if (chunkSize <= MIN_CHUNK_SIZE) {
            truncated = true;
            break;
          }
          chunkSize = chunkSize / 2n > MIN_CHUNK_SIZE ? chunkSize / 2n : MIN_CHUNK_SIZE;
        }
      }

      if (requests >= MAX_REQUESTS && to >= floor) truncated = true;

      cache.set(cacheKey, collected);
      if (!cancelledRef.current) {
        setState({ events: collected, loading: false, truncated });
      }
    }

    run();
    return () => {
      cancelledRef.current = true;
    };
  }, [chainId, user]);

  return state;
}
