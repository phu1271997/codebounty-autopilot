import { useEffect, useMemo, useState } from "react";
import { getAddress } from "viem";
import { Link } from "react-router-dom";
import { useGenLayer } from "@/hooks/useGenLayer";
import { FACTORY_ADDRESS, REPUTATION_ADDRESS } from "@/lib/config";
import { escrowReadMethods, factoryReadMethods, reputationReadMethods } from "@/lib/contracts";
import { formatGenFromWei, shortenAddress } from "@/lib/format";
import type { BountySummary } from "@/lib/types";

type ReputationState = {
  reputation: string;
  totalEarned: string;
  approvedCount: string;
  rejectedCount: string;
  historyJson: string;
};

export function DashboardPage() {
  const { readClient, wallet, connectWallet } = useGenLayer();
  const [bounties, setBounties] = useState<BountySummary[]>([]);
  const [reputation, setReputation] = useState<ReputationState | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      if (!readClient || !FACTORY_ADDRESS) {
        setError("Set the deployed contract addresses to load the dashboard.");
        return;
      }

      try {
        const total = (await readClient.readContract({
          address: FACTORY_ADDRESS as `0x${string}`,
          functionName: factoryReadMethods.getBountyCount,
          args: [],
        })) as bigint;

        const nextBounties: BountySummary[] = [];
        for (let index = 0; index < Number(total); index += 1) {
          try {
            const escrowAddress = getAddress(
              (await readClient.readContract({
                address: FACTORY_ADDRESS as `0x${string}`,
                functionName: factoryReadMethods.getBounty,
                args: [BigInt(index)],
              })) as `0x${string}`,
            );

            const summaryJson = (await readClient.readContract({
              address: escrowAddress,
              functionName: escrowReadMethods.getSummary,
              args: [],
            })) as string;

            nextBounties.push(JSON.parse(summaryJson) as BountySummary);
          } catch {
            // ignore individual failures — keep the ones that loaded
          }
          await new Promise((resolve) => setTimeout(resolve, 150));
        }

        setBounties(nextBounties);

        if (wallet.address && REPUTATION_ADDRESS) {
          const [rep, totalEarned, approved, rejected, history] = await Promise.all([
            readClient.readContract({
              address: REPUTATION_ADDRESS,
              functionName: reputationReadMethods.getReputation,
              args: [wallet.address],
            }),
            readClient.readContract({
              address: REPUTATION_ADDRESS,
              functionName: reputationReadMethods.getTotalEarned,
              args: [wallet.address],
            }),
            readClient.readContract({
              address: REPUTATION_ADDRESS,
              functionName: reputationReadMethods.getApprovedCount,
              args: [wallet.address],
            }),
            readClient.readContract({
              address: REPUTATION_ADDRESS,
              functionName: reputationReadMethods.getRejectedCount,
              args: [wallet.address],
            }),
            readClient.readContract({
              address: REPUTATION_ADDRESS,
              functionName: reputationReadMethods.getHistoryJson,
              args: [wallet.address],
            }),
          ]);

          setReputation({
            reputation: String(rep),
            totalEarned: String(totalEarned),
            approvedCount: String(approved),
            rejectedCount: String(rejected),
            historyJson: String(history),
          });
        }
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Could not load dashboard");
      }
    };

    void load();
  }, [readClient, wallet.address]);

  const createdBounties = useMemo(
    () => bounties.filter((bounty) => wallet.address && bounty.creator.toLowerCase() === wallet.address.toLowerCase()),
    [bounties, wallet.address],
  );

  const submittedBounties = useMemo(
    () =>
      bounties.filter(
        (bounty) =>
          wallet.address &&
          bounty.submitter &&
          bounty.submitter !== "0x0000000000000000000000000000000000000000" &&
          bounty.submitter.toLowerCase() === wallet.address.toLowerCase(),
      ),
    [bounties, wallet.address],
  );

  const historyEntries = useMemo(() => {
    if (!reputation?.historyJson) {
      return [];
    }

    try {
      return JSON.parse(reputation.historyJson) as Array<{ event: string; escrow: string; reward_amount?: string }>;
    } catch {
      return [];
    }
  }, [reputation?.historyJson]);

  return (
    <div className="space-y-6">
      <section className="panel p-8">
        <p className="text-sm uppercase tracking-[0.35em] text-slate/70">Dashboard</p>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-4xl text-ink">Creator and hacker command center.</h1>
            <p className="mt-3 max-w-2xl text-lg text-slate/80">
              Track bounties you funded, PRs you submitted, and the reputation score the AI jury has built for you.
            </p>
          </div>
          {!wallet.address ? (
            <button
              type="button"
              onClick={() => void connectWallet()}
              className="rounded-full bg-ember px-5 py-3 text-sm font-semibold text-white"
            >
              Connect wallet
            </button>
          ) : (
            <div className="rounded-full border border-black/10 bg-white px-4 py-3 text-sm font-semibold text-ink">
              {shortenAddress(wallet.address)}
            </div>
          )}
        </div>
        {error ? <p className="mt-5 rounded-2xl bg-ember/10 px-4 py-3 text-sm text-ember">{error}</p> : null}
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Metric label="Reputation" value={reputation?.reputation ?? "0"} />
        <Metric label="Total Earned" value={formatGenFromWei(reputation?.totalEarned ?? "0")} />
        <Metric label="Approved PRs" value={reputation?.approvedCount ?? "0"} />
        <Metric label="Rejected PRs" value={reputation?.rejectedCount ?? "0"} />
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="panel p-8">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm uppercase tracking-[0.35em] text-slate/70">Created Bounties</p>
              <h2 className="mt-2 font-display text-3xl text-ink">{createdBounties.length} active records</h2>
            </div>
            <Link to="/create" className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-mist">
              New bounty
            </Link>
          </div>
          <div className="mt-6 space-y-4">
            {createdBounties.length === 0 ? (
              <p className="text-sm text-slate/75">No bounties found for this wallet yet.</p>
            ) : (
              createdBounties.map((bounty) => <DashboardRow key={bounty.bounty_id} bounty={bounty} />)
            )}
          </div>
        </section>

        <section className="panel p-8">
          <p className="text-sm uppercase tracking-[0.35em] text-slate/70">Submitted PRs</p>
          <h2 className="mt-2 font-display text-3xl text-ink">{submittedBounties.length} tracked submissions</h2>
          <div className="mt-6 space-y-4">
            {submittedBounties.length === 0 ? (
              <p className="text-sm text-slate/75">No submissions have been associated with this wallet yet.</p>
            ) : (
              submittedBounties.map((bounty) => <DashboardRow key={bounty.bounty_id} bounty={bounty} />)
            )}
          </div>
        </section>
      </div>

      <section className="panel p-8">
        <p className="text-sm uppercase tracking-[0.35em] text-slate/70">Reputation History</p>
        <div className="mt-6 space-y-3">
          {historyEntries.length === 0 ? (
            <p className="text-sm text-slate/75">No reputation events have been written for this wallet yet.</p>
          ) : (
            historyEntries.map((entry, index) => (
              <div key={`${entry.escrow}-${index}`} className="rounded-[24px] border border-black/6 bg-white px-4 py-4">
                <p className="text-sm font-semibold text-ink">
                  {entry.event === "success" ? "Approved submission" : "Rejected submission"}
                </p>
                <p className="mt-2 text-sm text-slate/75">Escrow: {entry.escrow}</p>
                {entry.reward_amount ? (
                  <p className="mt-1 text-sm text-slate/75">Reward: {formatGenFromWei(entry.reward_amount)}</p>
                ) : null}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="panel p-6">
      <p className="text-xs uppercase tracking-[0.25em] text-slate/55">{label}</p>
      <p className="mt-3 font-display text-4xl text-ink">{value}</p>
    </div>
  );
}

function DashboardRow({ bounty }: { bounty: BountySummary }) {
  return (
    <div className="rounded-[24px] border border-black/6 bg-white px-4 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-slate/55">Bounty #{bounty.bounty_id}</p>
          <p className="mt-2 font-semibold text-ink">{new URL(bounty.repo_url).pathname}</p>
        </div>
        <span className="rounded-full bg-pine/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-pine">
          {bounty.status}
        </span>
      </div>
      <div className="mt-4 flex items-center justify-between gap-4 text-sm text-slate/75">
        <span>{formatGenFromWei(bounty.reward_amount)}</span>
        <Link to={`/bounties/${bounty.bounty_id}`} className="font-semibold text-ember">
          Open
        </Link>
      </div>
    </div>
  );
}
