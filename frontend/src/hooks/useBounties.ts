import { useEffect, useState } from "react";
import { getAddress } from "viem";
import type { CalldataEncodable } from "genlayer-js/types";
import { FACTORY_ADDRESS } from "@/lib/config";
import { escrowReadMethods, factoryReadMethods } from "@/lib/contracts";
import type { BountySummary } from "@/lib/types";

type ReadClient = {
  readContract: (args: {
    address: `0x${string}`;
    functionName: string;
    args?: CalldataEncodable[];
  }) => Promise<unknown>;
};

type HookState = {
  isLoading: boolean;
  error: string | null;
  bounties: BountySummary[];
  refresh: () => Promise<void>;
};

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

export function useBounties(readClient: ReadClient | null): HookState {
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bounties, setBounties] = useState<BountySummary[]>([]);

  const refresh = async () => {
    if (!readClient || !FACTORY_ADDRESS) {
      setBounties([]);
      setError("Set VITE_FACTORY_ADDRESS to load live marketplace data.");
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const total = (await readClient.readContract({
        address: FACTORY_ADDRESS,
        functionName: factoryReadMethods.getBountyCount,
        args: [],
      })) as bigint;

      const totalNumber = Number(total);
      if (totalNumber === 0) {
        setBounties([]);
        return;
      }

      const ids = Array.from({ length: totalNumber }, (_, index) => BigInt(index));

      const nextBounties = await Promise.all(
        ids.map(async (bountyId) => {
          try {
            const escrowAddressRaw = (await readClient.readContract({
              address: FACTORY_ADDRESS as `0x${string}`,
              functionName: factoryReadMethods.getBounty,
              args: [bountyId],
            })) as `0x${string}`;

            if (!escrowAddressRaw || escrowAddressRaw.toLowerCase() === ZERO_ADDRESS) {
              return null;
            }

            const escrowAddress = getAddress(escrowAddressRaw);

            const summaryJson = (await readClient.readContract({
              address: escrowAddress,
              functionName: escrowReadMethods.getSummary,
              args: [],
            })) as string;

            return JSON.parse(summaryJson) as BountySummary;
          } catch {
            return null;
          }
        }),
      );

      setBounties(nextBounties.filter((entry): entry is BountySummary => entry !== null));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load bounties from GenLayer");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, [readClient]);

  return {
    isLoading,
    error,
    bounties,
    refresh,
  };
}
