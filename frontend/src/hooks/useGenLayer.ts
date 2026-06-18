import { useEffect, useMemo, useState } from "react";
import { createClient } from "genlayer-js";
import { localnet, studionet, testnetAsimov, testnetBradbury } from "genlayer-js/chains";
import { NETWORK_ID, NETWORK_NAME } from "@/lib/config";

const CHAINS = {
  localnet,
  studionet,
  testnetAsimov,
  testnetBradbury,
} as const;

export type WalletState = {
  address: `0x${string}` | null;
  isConnecting: boolean;
  error: string | null;
};

export function useGenLayer() {
  const [wallet, setWallet] = useState<WalletState>({
    address: null,
    isConnecting: false,
    error: null,
  });

  const chain = CHAINS[NETWORK_ID as keyof typeof CHAINS];

  const readClient = useMemo(
    () =>
      createClient({
        chain,
      }),
    [chain],
  );

  const writeClient = useMemo(() => {
    if (!wallet.address || typeof window === "undefined" || !(window as Window & { ethereum?: unknown }).ethereum) {
      return null;
    }

    return createClient({
      chain,
      account: wallet.address,
      provider: (window as Window & { ethereum?: unknown }).ethereum,
    });
  }, [chain, wallet.address]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const provider = (window as Window & { ethereum?: { request?: (args: unknown) => Promise<string[]> } }).ethereum;
    if (!provider?.request) {
      return;
    }

    provider
      .request({ method: "eth_accounts" })
      .then((accounts) => {
        const address = accounts?.[0] as `0x${string}` | undefined;
        if (address) {
          setWallet((current) => ({ ...current, address }));
        }
      })
      .catch(() => {
        // Silent bootstrap failure keeps the UI usable in read-only mode.
      });
  }, []);

  const connectWallet = async () => {
    const provider = (window as Window & { ethereum?: { request?: (args: unknown) => Promise<string[]> } }).ethereum;
    if (!provider?.request) {
      setWallet((current) => ({
        ...current,
        error: "No injected wallet found. Install MetaMask or another EVM wallet.",
      }));
      return;
    }

    setWallet((current) => ({ ...current, isConnecting: true, error: null }));

    try {
      const accounts = await provider.request({ method: "eth_requestAccounts" });
      const address = accounts?.[0] as `0x${string}` | undefined;

      if (!address) {
        throw new Error("Wallet returned no address");
      }

      const client = createClient({
        chain,
        account: address,
        provider,
      });

      await client.connect(NETWORK_NAME);
      setWallet({ address, isConnecting: false, error: null });
    } catch (error) {
      setWallet({
        address: null,
        isConnecting: false,
        error: error instanceof Error ? error.message : "Could not connect wallet",
      });
    }
  };

  return {
    chain,
    networkName: NETWORK_NAME,
    readClient,
    writeClient,
    wallet,
    connectWallet,
  };
}
