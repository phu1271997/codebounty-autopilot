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
