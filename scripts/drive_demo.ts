import "dotenv/config";
import { getAddress } from "viem";
import { createAccount, createClient } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import type { TransactionHash } from "genlayer-js/types";
import { TransactionStatus } from "genlayer-js/types";

const FACTORY = (process.env.VITE_FACTORY_ADDRESS ?? "") as `0x${string}`;
if (!FACTORY) throw new Error("VITE_FACTORY_ADDRESS required");

const CONTRIBUTOR_KEY = (process.env.CONTRIBUTOR_PRIVATE_KEY ?? "") as `0x${string}`;
if (!CONTRIBUTOR_KEY) throw new Error("CONTRIBUTOR_PRIVATE_KEY required");

type Submission = {
  bountyId: number;
  prUrl: string;
  label: string;
};

const SUBMISSIONS: Submission[] = [
  {
    bountyId: 0,
    prUrl: "https://github.com/nodejs/node/pull/1",
    label: "Real nodejs/node openssl PR against nodejs/node issue #1 (expect APPROVED)",
  },
  {
    bountyId: 1,
    prUrl: "https://github.com/nodejs/node/pull/1",
    label: "Same nodejs openssl PR against expressjs/express issue #1 (expect REJECTED)",
  },
];

const account = createAccount(CONTRIBUTOR_KEY);
const client = createClient({ chain: studionet, account });
const readClient = createClient({ chain: studionet });

async function waitAccepted(hash: `0x${string}`) {
  const receipt = await client.waitForTransactionReceipt({
    hash: hash as TransactionHash,
    status: TransactionStatus.ACCEPTED,
    retries: 240,
    interval: 5_000,
  });
  const raw = receipt as unknown as { status_name?: string };
  if (raw.status_name && raw.status_name !== "ACCEPTED" && raw.status_name !== "FINALIZED") {
    throw new Error(`tx not accepted: status_name=${raw.status_name}`);
  }
  return receipt;
}

async function getEscrow(bountyId: number): Promise<`0x${string}`> {
  const raw = (await readClient.readContract({
    address: FACTORY,
    functionName: "get_bounty",
    args: [BigInt(bountyId)],
  })) as `0x${string}`;
  return getAddress(raw);
}

async function drive(sub: Submission) {
  console.log(`\n=== bounty ${sub.bountyId} — ${sub.label} ===`);
  const escrow = await getEscrow(sub.bountyId);
  console.log(`  escrow: ${escrow}`);

  let status: string;
  try {
    status = (await readClient.readContract({ address: escrow, functionName: "get_status", args: [] })) as string;
  } catch (e) {
    console.log(`  escrow not deployed yet: ${(e as Error).message.slice(0, 80)}`);
    return;
  }
  console.log(`  current status: ${status}`);

  if (status !== "OPEN") {
    console.log(`  skipping — not OPEN`);
    return;
  }

  console.log(`  submitting PR ${sub.prUrl} as ${account.address}...`);
  const submitHash = await client.writeContract({
    address: escrow,
    functionName: "submit_pr",
    args: [sub.prUrl],
    value: 0n,
  });
  await waitAccepted(submitHash);
  console.log(`  submit accepted: ${submitHash}`);

  console.log(`  triggering evaluate() — AI consensus starts`);
  const evalHash = await client.writeContract({
    address: escrow,
    functionName: "evaluate",
    args: [],
    value: 0n,
  });
  await waitAccepted(evalHash);
  console.log(`  evaluate accepted: ${evalHash}`);

  const finalStatus = (await readClient.readContract({
    address: escrow,
    functionName: "get_status",
    args: [],
  })) as string;
  const verdictJson = (await readClient.readContract({
    address: escrow,
    functionName: "get_ai_verdict",
    args: [],
  })) as string;
  console.log(`  final status: ${finalStatus}`);
  console.log(`  verdict: ${verdictJson.slice(0, 400)}`);
}

async function main() {
  for (const sub of SUBMISSIONS) {
    try {
      await drive(sub);
    } catch (e) {
      console.error(`  ERROR: ${(e as Error).message.slice(0, 400)}`);
    }
  }
}

void main().catch((e) => {
  console.error(e);
  process.exit(1);
});
