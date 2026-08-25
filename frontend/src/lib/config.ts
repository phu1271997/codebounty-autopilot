export const DEFAULT_FACTORY_ADDRESS = "0x83923F679629Da0B91E41fa36FdD1ed9043b9B0d" as const;
export const DEFAULT_REPUTATION_ADDRESS = "0xA4BA9646851012a83d2ed87Cdc90B70190398849" as const;

export const FACTORY_ADDRESS =
  (import.meta.env.VITE_FACTORY_ADDRESS as `0x${string}` | undefined) ?? DEFAULT_FACTORY_ADDRESS;
export const REPUTATION_ADDRESS =
  (import.meta.env.VITE_REPUTATION_ADDRESS as `0x${string}` | undefined) ?? DEFAULT_REPUTATION_ADDRESS;
export const NETWORK_ID = (import.meta.env.VITE_GENLAYER_NETWORK ?? "studionet") as
  | "localnet"
  | "studionet"
  | "testnetAsimov"
  | "testnetBradbury";
export const NETWORK_NAME = NETWORK_ID;
