import { useDeferredValue, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Search } from "lucide-react";
import { useGenLayer } from "@/hooks/useGenLayer";
import { useBounties } from "@/hooks/useBounties";
import { formatGenFromWei } from "@/lib/format";
import type { BountySummary } from "@/lib/types";

export function HomePage() {
  const { readClient } = useGenLayer();
  const { bounties, error, isLoading, refresh } = useBounties(readClient);
  const [repoFilter, setRepoFilter] = useState("");
  const [rewardFloor, setRewardFloor] = useState("");
  const deferredRepoFilter = useDeferredValue(repoFilter);

  const openBounties = bounties.filter((bounty: BountySummary) => bounty.status === "OPEN");

  const filteredBounties = openBounties.filter((bounty: BountySummary) => {
    const repoMatches =
      deferredRepoFilter.trim() === "" ||
      bounty.repo_url.toLowerCase().includes(deferredRepoFilter.trim().toLowerCase()) ||
      bounty.issue_url.toLowerCase().includes(deferredRepoFilter.trim().toLowerCase());

    const minRewardWei =
      rewardFloor.trim() === "" ? 0n : BigInt(Math.max(Number(rewardFloor) || 0, 0)) * 10n ** 18n;
    const rewardMatches = BigInt(bounty.reward_amount) >= minRewardWei;

    return repoMatches && rewardMatches;
  });

  return (
    <div className="space-y-6">
      <section className="panel overflow-hidden">
        <div className="grid gap-8 px-8 py-10 lg:grid-cols-[1.4fr_0.8fr]">
          <div>
            <p className="text-sm uppercase tracking-[0.35em] text-slate/70">Marketplace</p>
            <h1 className="mt-3 max-w-3xl font-display text-5xl leading-tight text-ink">
              Autonomous bounty settlement for open source teams that want code reviewed at machine speed.
            </h1>
            <p className="mt-4 max-w-2xl text-lg text-slate/80">
              Every payout lives or dies on-chain: the escrow reads the GitHub issue, inspects the PR diff, reasons
              about correctness, and settles with AI validator consensus.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/create"
                className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-mist"
              >
                Post a bounty
                <ArrowRight className="h-4 w-4" />
              </Link>
              <button
                type="button"
                onClick={() => void refresh()}
                className="rounded-full border border-black/10 bg-white px-5 py-3 text-sm font-semibold text-ink"
              >
                Refresh live data
              </button>
            </div>
          </div>

          <div className="panel border border-black/5 bg-ink p-6 text-mist shadow-none">
            <p className="text-sm uppercase tracking-[0.3em] text-mist/60">Why It Wins</p>
            <ul className="mt-4 space-y-4 text-sm leading-6 text-mist/85">
              <li>PR evidence is fetched on-chain from GitHub, not summarized off-chain.</li>
              <li>The verdict controls real escrow state transitions and reputation updates.</li>
              <li>Appeals trigger a stricter re-review instead of a human moderator queue.</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="panel p-6">
        <div className="grid gap-4 lg:grid-cols-[1fr_220px]">
          <label className="flex items-center gap-3 rounded-2xl border border-black/8 bg-white px-4 py-3">
            <Search className="h-4 w-4 text-slate/60" />
            <input
              value={repoFilter}
              onChange={(event) => setRepoFilter(event.target.value)}
              placeholder="Filter by repo or issue URL"
              className="w-full border-0 bg-transparent text-sm outline-none placeholder:text-slate/50"
            />
          </label>
          <label className="flex items-center gap-2 rounded-2xl border border-black/8 bg-white px-4 py-3">
            <span className="text-sm font-semibold text-slate/70">Min reward</span>
            <input
              value={rewardFloor}
              onChange={(event) => setRewardFloor(event.target.value)}
              placeholder="0"
              type="number"
              min="0"
              className="w-full border-0 bg-transparent text-right text-sm outline-none placeholder:text-slate/50"
            />
          </label>
        </div>
      </section>

      {isLoading ? (
        <section className="panel p-8">
          <p className="text-sm uppercase tracking-[0.35em] text-slate/70">Loading</p>
          <h2 className="mt-3 font-display text-3xl text-ink">Scanning open escrows on GenLayer.</h2>
          <p className="mt-4 text-slate/75">Marketplace cards will appear here once the factory responds.</p>
        </section>
      ) : null}

      {error && !isLoading ? (
        <section className="panel p-8">
          <p className="text-sm uppercase tracking-[0.35em] text-ember">Connection</p>
          <h2 className="mt-3 font-display text-3xl text-ink">Live data is not available yet.</h2>
          <p className="mt-4 text-slate/75">{error}</p>
        </section>
      ) : null}

      {!isLoading && !error ? (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredBounties.map((bounty: BountySummary) => (
            <article key={bounty.bounty_id} className="panel flex h-full flex-col p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.3em] text-slate/60">Bounty #{bounty.bounty_id}</p>
                  <h2 className="mt-2 font-display text-2xl text-ink">{new URL(bounty.repo_url).pathname}</h2>
                </div>
                <span className="rounded-full bg-pine/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-pine">
                  {bounty.status}
                </span>
              </div>
              <p className="mt-4 line-clamp-3 text-sm leading-6 text-slate/80">{bounty.rubric}</p>
              <dl className="mt-6 grid gap-3 text-sm text-slate/75">
                <div className="flex items-center justify-between gap-4">
                  <dt>Reward</dt>
                  <dd className="font-semibold text-ink">{formatGenFromWei(bounty.reward_amount)}</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt>Deadline</dt>
                  <dd className="font-semibold text-ink">
                    {new Date(Number(bounty.deadline_ts) * 1000).toLocaleString()}
                  </dd>
                </div>
              </dl>
              <div className="mt-6 flex items-center justify-between gap-3">
                <a
                  href={bounty.issue_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm font-semibold text-slate underline decoration-ember/50 underline-offset-4"
                >
                  View issue
                </a>
                <Link
                  to={`/bounties/${bounty.bounty_id}`}
                  className="inline-flex items-center gap-2 rounded-full bg-ember px-4 py-2 text-sm font-semibold text-white"
                >
                  Open bounty
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </article>
          ))}
        </section>
      ) : null}

      {!isLoading && !error && filteredBounties.length === 0 && openBounties.length === 0 ? (
        <section className="panel p-8">
          <p className="text-sm uppercase tracking-[0.35em] text-slate/70">Empty Marketplace</p>
          <h2 className="mt-3 font-display text-3xl text-ink">No open bounties on-chain right now.</h2>
          <p className="mt-4 text-slate/75">
            Fund the first bounty from the Create Bounty page, or check the Dashboard for closed and paid history.
          </p>
        </section>
      ) : null}

      {!isLoading && !error && filteredBounties.length === 0 && openBounties.length > 0 ? (
        <section className="panel p-8">
          <p className="text-sm uppercase tracking-[0.35em] text-slate/70">No Matches</p>
          <h2 className="mt-3 font-display text-3xl text-ink">No open bounties fit the current filters.</h2>
          <p className="mt-4 text-slate/75">Try clearing the repo filter or lowering the reward floor.</p>
        </section>
      ) : null}
    </div>
  );
}
