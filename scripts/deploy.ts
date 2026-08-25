import "dotenv/config";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createAccount, createClient } from "genlayer-js";
import { localnet, studionet, testnetAsimov, testnetBradbury } from "genlayer-js/chains";
import type { CalldataEncodable, DecodedDeployData, TransactionHash } from "genlayer-js/types";
import { TransactionStatus } from "genlayer-js/types";

const ROOT = process.cwd();
const CONTRACTS_DIR = path.resolve(ROOT, "contracts");

const chainMap = {
  localnet,
  studionet,
  testnetAsimov,
  testnetBradbury,
} as const;

type ChainName = keyof typeof chainMap;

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

  const rawReceipt = receipt as unknown as { status_name?: string; result_name?: string };
  if (
    rawReceipt.status_name &&
    rawReceipt.status_name !== "ACCEPTED" &&
    rawReceipt.status_name !== "FINALIZED"
  ) {
    throw new Error(`Transaction not accepted: status_name=${rawReceipt.status_name}`);
  }
  return receipt;
}

async function deployContract(
  client: ReturnType<typeof getClient>,
  contractPath: string,
  args: CalldataEncodable[],
) {
  const code = new Uint8Array(readFileSync(path.resolve(CONTRACTS_DIR, contractPath)));

  await client.initializeConsensusSmartContract();

  const hash = await client.deployContract({
    code,
    args,
  });

  const receipt = await waitForSuccess(client, hash);
  const maybeAddress =
    (receipt.data as { contract_address?: `0x${string}` }).contract_address ??
    ((receipt.txDataDecoded as DecodedDeployData | undefined)?.contractAddress as `0x${string}` | undefined);

  if (!maybeAddress) {
    throw new Error(`Could not resolve deployed address for ${contractPath}`);
  }

  return { address: maybeAddress, hash };
}

async function main() {
  const client = getClient();
  const account = createAccount(process.env.GENLAYER_PRIVATE_KEY as `0x${string}`);
  const escrowCode = readFileSync(path.resolve(CONTRACTS_DIR, "bounty_escrow.py"), "utf-8");

  console.log("Deploying ReputationLedger...");
  const reputation = await deployContract(client, "reputation_ledger.py", [account.address]);

  console.log("Deploying BountyFactory...");
  const factory = await deployContract(client, "bounty_factory.py", [
    account.address,
    reputation.address,
    escrowCode,
  ] as CalldataEncodable[]);

  console.log("Linking ReputationLedger to BountyFactory...");
  const linkHash = await client.writeContract({
    address: reputation.address,
    functionName: "set_factory",
    args: [factory.address],
    value: 0n,
  });
  await waitForSuccess(client, linkHash);

  console.log("\nDeployment complete:");
  console.log(`Factory:     ${factory.address}`);
  console.log(`Reputation:  ${reputation.address}`);
  console.log("\nFrontend env:");
  console.log(`VITE_FACTORY_ADDRESS=${factory.address}`);
  console.log(`VITE_REPUTATION_ADDRESS=${reputation.address}`);
  console.log(`VITE_GENLAYER_NETWORK=${process.env.GENLAYER_NETWORK ?? "localnet"}`);
}

void main().catch((error) => {
  console.error(error);
  process.exit(1);
});
