import { createClient } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import { getAddress } from "viem";
const client = createClient({ chain: studionet });
const FACTORY = "0x5635679B623Ffce474171d233672F6DE362d8900";
async function tick() {
  const total = Number(await client.readContract({ address: FACTORY, functionName: "get_bounty_count", args: [] }));
  let alive = 0;
  const details = [];
  for (let i = 0; i < total; i++) {
    await new Promise(r => setTimeout(r, 800));
    const raw = await client.readContract({ address: FACTORY, functionName: "get_bounty", args: [BigInt(i)] });
    const addr = getAddress(raw);
    try {
      const sm = JSON.parse(await client.readContract({ address: addr, functionName: "get_summary", args: [] }));
      alive++;
      details.push(`${i}=${sm.status}${sm.is_funded?"F":"U"}`);
    } catch { details.push(`${i}=pending`); }
  }
  return { alive, total, details };
}
while (true) {
  try {
    const { alive, total, details } = await tick();
    process.stdout.write(`alive=${alive}/${total} ${details.join(" ")}\n`);
    if (alive === total && total >= 5) { process.stdout.write("DONE\n"); break; }
  } catch (e) { process.stdout.write(`ERR ${(e.message||e).slice(0,80)}\n`); }
  await new Promise(r => setTimeout(r, 90000));
}
