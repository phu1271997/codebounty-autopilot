import { useEffect, useState } from "react";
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
      const openIds = (await readClient.readContract({
        address: FACTORY_ADDRESS,
        functionName: factoryReadMethods.listOpenBounties,
        args: [],
      })) as bigint[];

      const nextBounties = await Promise.all(
        openIds.map(async (bountyId) => {
          const escrowAddress = (await readClient.readContract({
            address: FACTORY_ADDRESS as `0x${string}`,
            functionName: factoryReadMethods.getBounty,
            args: [bountyId],
          })) as `0x${string}`;

          const summaryJson = (await readClient.readContract({
            address: escrowAddress,
            functionName: escrowReadMethods.getSummary,
            args: [],
          })) as string;

          return JSON.parse(summaryJson) as BountySummary;
        }),
      );

      setBounties(nextBounties);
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
