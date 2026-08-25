export const DEFAULT_FACTORY_ADDRESS = "0x5635679B623Ffce474171d233672F6DE362d8900" as const;
export const DEFAULT_REPUTATION_ADDRESS = "0xE536f4d561BF4D7146ECcdd40975C5F148df3815" as const;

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
