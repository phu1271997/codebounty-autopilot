export function shortenAddress(address?: string | null) {
  if (!address) {
    return "Not connected";
  }

  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export function formatGenFromWei(value?: string | bigint | null) {
  if (value === undefined || value === null) {
    return "0 GEN";
  }

  const wei = typeof value === "bigint" ? value : BigInt(value);
  const whole = Number(wei) / 1e18;
  return `${whole.toLocaleString(undefined, { maximumFractionDigits: 3 })} GEN`;
}

export function parseGenToWei(value: string) {
  const normalized = value.trim();
  if (normalized === "") {
    return 0n;
  }

  const [wholePart, fractionalPart = ""] = normalized.split(".");
  const paddedFraction = `${fractionalPart}000000000000000000`.slice(0, 18);
  return BigInt(wholePart || "0") * 10n ** 18n + BigInt(paddedFraction || "0");
}
