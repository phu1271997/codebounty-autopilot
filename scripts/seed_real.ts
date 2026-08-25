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
    repoUrl: "https://github.com/nodejs/node",
    issueUrl: "https://github.com/nodejs/node/issues/1",
    rewardGen: "20",
    rubric:
      "PR must be a security update that bumps OpenSSL to 1.0.1j. It should update the deps/openssl files coherently, include no unrelated refactors, and match the title 'deps: update openssl to 1.0.1j'. APPROVED only if scope is strictly the openssl bump.",
    deadlineOffsetDays: 14,
  },
  {
    repoUrl: "https://github.com/expressjs/express",
    issueUrl: "https://github.com/expressjs/express/issues/1",
    rewardGen: "15",
    rubric:
      "PR must integrate the Jack test framework into Express, add matching tests, and document the integration in the README. REJECT any PR that does not add Jack integration or that changes unrelated modules.",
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

  const network = (process.env.GENLAYER_NETWORK ?? "studionet") as ChainName;
  const chain = chainMap[network];
  if (!chain) {
    throw new Error(`Unsupported GENLAYER_NETWORK: ${network}`);
  }

  return createClient({
    chain,
    account: createAccount(privateKey),
  });
}

async function waitForAccepted(client: ReturnType<typeof getClient>, hash: `0x${string}`) {
  const receipt = await client.waitForTransactionReceipt({
    hash: hash as TransactionHash,
    status: TransactionStatus.ACCEPTED,
    retries: 200,
    interval: 5_000,
  });

  const rawReceipt = receipt as unknown as { status_name?: string };
  if (rawReceipt.status_name && rawReceipt.status_name !== "ACCEPTED" && rawReceipt.status_name !== "FINALIZED") {
    throw new Error(`Transaction not accepted: status_name=${rawReceipt.status_name}`);
  }
  return receipt;
}

async function main() {
  const client = getClient();
  const factoryAddress = process.env.VITE_FACTORY_ADDRESS as `0x${string}` | undefined;
  if (!factoryAddress) {
    throw new Error("VITE_FACTORY_ADDRESS is required for seeding real bounties");
  }

  for (const bounty of demoBounties) {
    const rewardAmount = parseGenToWei(bounty.rewardGen);
    const deadlineTs = BigInt(
      Math.floor(Date.now() / 1000) + bounty.deadlineOffsetDays * 24 * 60 * 60,
    );

    console.log(`Creating real-URL bounty for ${bounty.repoUrl}...`);
    const hash = await client.writeContract({
      address: factoryAddress,
      functionName: "create_bounty",
      args: [bounty.repoUrl, bounty.issueUrl, rewardAmount, bounty.rubric, deadlineTs],
      value: rewardAmount,
    });

    await waitForAccepted(client, hash);
    console.log(`  accepted: ${hash}`);
  }

  console.log("Real-URL seed complete.");
}

void main().catch((error) => {
  console.error(error);
  process.exit(1);
});
