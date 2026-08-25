import "dotenv/config";
import { getAddress } from "viem";
import { createAccount, createClient } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import type { TransactionHash } from "genlayer-js/types";
import { TransactionStatus } from "genlayer-js/types";

const FACTORY = (process.env.VITE_FACTORY_ADDRESS ?? "") as `0x${string}`;
const KEY = (process.env.CONTRIBUTOR_PRIVATE_KEY ?? "") as `0x${string}`;
if (!FACTORY || !KEY) throw new Error("env vars required");

const account = createAccount(KEY);
const client = createClient({ chain: studionet, account });
const readClient = createClient({ chain: studionet });

async function waitFinal(hash: `0x${string}`) {
  const receipt = await client.waitForTransactionReceipt({
    hash: hash as TransactionHash,
    status: TransactionStatus.ACCEPTED,
    retries: 360,
    interval: 5_000,
  });
  const raw = receipt as unknown as { status_name?: string };
  return raw.status_name;
}

async function main() {
  const targets = [0, 1];
  for (const bountyId of targets) {
    const raw = (await readClient.readContract({
      address: FACTORY,
      functionName: "get_bounty",
      args: [BigInt(bountyId)],
    })) as `0x${string}`;
    const escrow = getAddress(raw);
    const status = (await readClient.readContract({
      address: escrow,
      functionName: "get_status",
      args: [],
    })) as string;
    console.log(`bounty ${bountyId} escrow ${escrow} status=${status}`);
    if (status !== "UNDER_REVIEW") {
      console.log(`  skipping — already ${status}`);
      continue;
    }
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        console.log(`  attempt ${attempt}: calling evaluate()...`);
        const hash = await client.writeContract({
          address: escrow,
          functionName: "evaluate",
          args: [],
          value: 0n,
        });
        const name = await waitFinal(hash);
        console.log(`  attempt ${attempt} status_name=${name}`);
        const nowStatus = (await readClient.readContract({
          address: escrow,
          functionName: "get_status",
          args: [],
        })) as string;
        console.log(`  bounty status now: ${nowStatus}`);
        if (nowStatus !== "UNDER_REVIEW") {
          const verdict = (await readClient.readContract({
            address: escrow,
            functionName: "get_ai_verdict",
            args: [],
          })) as string;
          console.log(`  verdict: ${verdict.slice(0, 400)}`);
          break;
        }
      } catch (e) {
        console.log(`  attempt ${attempt} error: ${(e as Error).message.slice(0, 200)}`);
      }
    }
  }
}

void main().catch((e) => {
  console.error(e);
  process.exit(1);
});
