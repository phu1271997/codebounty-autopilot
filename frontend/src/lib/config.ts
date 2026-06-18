export const FACTORY_ADDRESS = import.meta.env.VITE_FACTORY_ADDRESS as `0x${string}` | undefined;
export const REPUTATION_ADDRESS = import.meta.env.VITE_REPUTATION_ADDRESS as `0x${string}` | undefined;
export const NETWORK_ID = (import.meta.env.VITE_GENLAYER_NETWORK ?? "localnet") as
  | "localnet"
  | "studionet"
  | "testnetAsimov"
  | "testnetBradbury";
export const NETWORK_NAME = NETWORK_ID;
