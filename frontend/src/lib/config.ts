export const DEFAULT_FACTORY_ADDRESS = "0x503d4628ffD646cD33e4fc4d5Df7Fd8C025e5795" as const;
export const DEFAULT_REPUTATION_ADDRESS = "0xb278596b9614d4ECfEeDC5EE895E6E3bF31c8d9D" as const;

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
