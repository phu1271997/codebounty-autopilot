import "dotenv/config";
import { createAccount, createClient } from "genlayer-js";
import { localnet, studionet, testnetAsimov, testnetBradbury } from "genlayer-js/chains";
import type { TransactionHash } from "genlayer-js/types";
import { TransactionStatus } from "genlayer-js/types";

const chainMap = {
  localnet,
  studionet,
  testnetAsimov,
  testnetBradbury,
} as const;

type ChainName = keyof typeof chainMap;

const demoBounties = [
  {
    repoUrl: "https://github.com/acme/payments-service",
    issueUrl: "https://github.com/acme/payments-service/issues/18",
    rewardGen: "15",
    rubric:
      "Fix the race condition without changing API shape. Tests must cover the failing branch and no unrelated refactors should be included.",
    deadlineOffsetDays: 7,
  },
  {
    repoUrl: "https://github.com/acme/frontend-monorepo",
    issueUrl: "https://github.com/acme/frontend-monorepo/issues/221",
    rewardGen: "22",
    rubric:
      "Patch the reflected XSS sink, preserve current UX, and add regression coverage around the vulnerable route.",
    deadlineOffsetDays: 10,
  },
  {
    repoUrl: "https://github.com/acme/agent-gateway",
    issueUrl: "https://github.com/acme/agent-gateway/issues/77",
    rewardGen: "30",
    rubric:
      "The AI jury should require proof that the cache poisoning path is closed, including tests for stale-key reuse and unauthorized tenant crossover.",
    deadlineOffsetDays: 14,
  },
];

function parseGenToWei(value: string) {
  const [wholePart, fractionalPart = ""] = value.split(".");
  const paddedFraction = `${fractionalPart}000000000000000000`.slice(0, 18);
  return BigInt(wholePart || "0") * 10n ** 18n + BigInt(paddedFraction || "0");
}

function getClient() {
  const privateKey = process.env.GENLAYER_PRIVATE_KEY as `0x${string}` | undefined;
  if (!privateKey) {
    throw new Error("GENLAYER_PRIVATE_KEY is required");
  }

  const network = (process.env.GENLAYER_NETWORK ?? "localnet") as ChainName;
  const chain = chainMap[network];
  if (!chain) {
    throw new Error(`Unsupported GENLAYER_NETWORK: ${network}`);
  }

  return createClient({
    chain,
    account: createAccount(privateKey),
  });
}

async function waitForSuccess(client: ReturnType<typeof getClient>, hash: `0x${string}`) {
  const receipt = await client.waitForTransactionReceipt({
    hash: hash as TransactionHash,
    status: TransactionStatus.ACCEPTED,
    retries: 200,
    interval: 5_000,
  });

  const rawReceipt = receipt as unknown as { status_name?: string; consensus_data?: unknown };
  if (rawReceipt.status_name && rawReceipt.status_name !== "ACCEPTED" && rawReceipt.status_name !== "FINALIZED") {
    throw new Error(`Transaction not accepted by consensus: status_name=${rawReceipt.status_name}`);
  }

  return receipt;
}

async function main() {
  const client = getClient();
  const factoryAddress = process.env.VITE_FACTORY_ADDRESS as `0x${string}` | undefined;
  if (!factoryAddress) {
    throw new Error("VITE_FACTORY_ADDRESS is required for seeding demo bounties");
  }

  for (const bounty of demoBounties) {
    const rewardAmount = parseGenToWei(bounty.rewardGen);
    const deadlineTs = BigInt(
      Math.floor(Date.now() / 1000) + bounty.deadlineOffsetDays * 24 * 60 * 60,
    );

    console.log(`Creating demo bounty for ${bounty.repoUrl}...`);
    const hash = await client.writeContract({
      address: factoryAddress,
      functionName: "create_bounty",
      args: [bounty.repoUrl, bounty.issueUrl, rewardAmount, bounty.rubric, deadlineTs],
      value: rewardAmount,
    });

    await waitForSuccess(client, hash);
  }

  console.log("Demo seed complete.");
}

void main().catch((error) => {
  console.error(error);
  process.exit(1);
});
