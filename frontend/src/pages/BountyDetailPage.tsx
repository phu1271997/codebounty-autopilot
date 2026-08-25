import { useEffect, useMemo, useState } from "react";
import { ExternalLink, LoaderCircle } from "lucide-react";
import { getAddress } from "viem";
import { TransactionStatus } from "genlayer-js/types";
import { useParams } from "react-router-dom";
import { useGenLayer } from "@/hooks/useGenLayer";
import { usePolling } from "@/hooks/usePolling";
import { FACTORY_ADDRESS } from "@/lib/config";
import { escrowWriteMethods, factoryReadMethods } from "@/lib/contracts";
import { formatGenFromWei } from "@/lib/format";
import type { BountySummary, VerdictPayload } from "@/lib/types";

export function BountyDetailPage() {
  const { bountyId } = useParams();
  const { readClient, writeClient, wallet, connectWallet } = useGenLayer();
  const [summary, setSummary] = useState<BountySummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [prUrl, setPrUrl] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAppealOpen, setIsAppealOpen] = useState(false);
  const [appealReason, setAppealReason] = useState("");

  const refresh = async () => {
    if (!FACTORY_ADDRESS || !readClient || !bountyId) {
      setError("Missing factory address or bounty id.");
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const escrowAddress = getAddress(
        (await readClient.readContract({
          address: FACTORY_ADDRESS,
          functionName: factoryReadMethods.getBounty,
          args: [BigInt(bountyId)],
        })) as `0x${string}`,
      );

      const summaryJson = (await readClient.readContract({
        address: escrowAddress,
        functionName: "get_summary",
        args: [],
      })) as string;

      setSummary(JSON.parse(summaryJson) as BountySummary);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load bounty");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, [bountyId, readClient]);

  usePolling(
    () => refresh(),
    summary?.status === "UNDER_REVIEW",
    5_000,
  );

  const verdict = useMemo(() => {
    if (!summary?.ai_verdict) {
      return null;
    }

    try {
      return JSON.parse(summary.ai_verdict) as VerdictPayload;
    } catch {
      return null;
    }
  }, [summary?.ai_verdict]);

  const appealBond = useMemo(() => {
    if (!summary) {
      return 0n;
    }
    const reward = BigInt(summary.reward_amount);
    const tenth = reward / 10n;
    return tenth > 0n ? tenth : 1n;
  }, [summary]);

  const submitPr = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!writeClient || !summary?.factory_contract || !FACTORY_ADDRESS) {
      setError("Connect a wallet and configure the deployed contracts first.");
      return;
    }
    if (!prUrl.startsWith("https://")) {
      setError("PR URL must start with https://");
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setStatus("Submitting PR to the escrow...");

    try {
      const escrowAddress = getAddress(
        (await readClient.readContract({
          address: FACTORY_ADDRESS,
          functionName: factoryReadMethods.getBounty,
          args: [BigInt(summary.bounty_id)],
        })) as `0x${string}`,
      );

      const submitHash = await writeClient.writeContract({
        address: escrowAddress,
        functionName: escrowWriteMethods.submitPr,
        args: [prUrl],
        value: 0n,
      });

      await writeClient.waitForTransactionReceipt({
        hash: submitHash,
        status: TransactionStatus.ACCEPTED,
        interval: 5_000,
        retries: 60,
      });

      setStatus("PR accepted. Asking the AI jury to deliberate...");

      const evaluateHash = await writeClient.writeContract({
        address: escrowAddress,
        functionName: escrowWriteMethods.evaluate,
        args: [],
        value: 0n,
      });

      await writeClient.waitForTransactionReceipt({
        hash: evaluateHash,
        status: TransactionStatus.ACCEPTED,
        interval: 5_000,
        retries: 60,
      });

      setStatus("AI Jury deliberating...");
      await refresh();
      setPrUrl("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not submit PR");
      setStatus(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const claimReward = async () => {
    if (!summary || !writeClient || !FACTORY_ADDRESS) {
      setError("Connect a wallet to claim this reward.");
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setStatus("Claiming reward from escrow...");

    try {
      const escrowAddress = getAddress(
        (await readClient.readContract({
          address: FACTORY_ADDRESS,
          functionName: factoryReadMethods.getBounty,
          args: [BigInt(summary.bounty_id)],
        })) as `0x${string}`,
      );

      const txHash = await writeClient.writeContract({
        address: escrowAddress,
        functionName: escrowWriteMethods.claimReward,
        args: [],
        value: 0n,
      });

      await writeClient.waitForTransactionReceipt({
        hash: txHash,
        status: TransactionStatus.ACCEPTED,
        interval: 5_000,
        retries: 60,
      });

      setStatus("Reward paid. The escrow is now settled.");
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not claim reward");
      setStatus(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const refundCreator = async () => {
    if (!summary || !writeClient || !FACTORY_ADDRESS) {
      setError("Connect a wallet to refund this bounty.");
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setStatus("Refunding bounty back to creator...");

    try {
      const escrowAddress = getAddress(
        (await readClient.readContract({
          address: FACTORY_ADDRESS,
          functionName: factoryReadMethods.getBounty,
          args: [BigInt(summary.bounty_id)],
        })) as `0x${string}`,
      );

      const txHash = await writeClient.writeContract({
        address: escrowAddress,
        functionName: escrowWriteMethods.refundCreator,
        args: [],
        value: 0n,
      });

      await writeClient.waitForTransactionReceipt({
        hash: txHash,
        status: TransactionStatus.ACCEPTED,
        interval: 5_000,
        retries: 60,
      });

      setStatus("Refund processed. The escrow is now settled.");
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not refund bounty");
      setStatus(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitAppeal = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!summary || !writeClient || !FACTORY_ADDRESS) {
      setError("Connect a wallet and configure the contracts before appealing.");
      return;
    }
    if (appealReason.trim().length < 10) {
      setError("Appeal reason should explain what the first review missed.");
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setStatus("Posting appeal bond and triggering stricter review...");

    try {
      const escrowAddress = getAddress(
        (await readClient.readContract({
          address: FACTORY_ADDRESS,
          functionName: factoryReadMethods.getBounty,
          args: [BigInt(summary.bounty_id)],
        })) as `0x${string}`,
      );

      const txHash = await writeClient.writeContract({
        address: escrowAddress,
        functionName: escrowWriteMethods.appeal,
        args: [appealReason],
        value: appealBond,
      });

      await writeClient.waitForTransactionReceipt({
        hash: txHash,
        status: TransactionStatus.ACCEPTED,
        interval: 5_000,
        retries: 60,
      });

      setStatus("Appeal submitted. Validators are re-running a stricter review.");
      setIsAppealOpen(false);
      setAppealReason("");
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not appeal verdict");
      setStatus(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <section className="panel p-8">
        <p className="text-sm uppercase tracking-[0.35em] text-slate/70">Loading</p>
        <h1 className="mt-3 font-display text-4xl text-ink">Pulling the latest escrow state from GenLayer.</h1>
      </section>
    );
  }

  if (error || !summary) {
    return (
      <section className="panel p-8">
        <p className="text-sm uppercase tracking-[0.35em] text-ember">Unavailable</p>
        <h1 className="mt-3 font-display text-4xl text-ink">This bounty could not be loaded.</h1>
        <p className="mt-4 text-slate/75">{error ?? "Unknown error"}</p>
      </section>
    );
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
      <section className="space-y-6">
        <article className="panel p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm uppercase tracking-[0.35em] text-slate/70">Bounty #{summary.bounty_id}</p>
              <h1 className="mt-3 font-display text-4xl text-ink">{new URL(summary.repo_url).pathname}</h1>
            </div>
            <span className="rounded-full bg-pine/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.25em] text-pine">
              {summary.status}
            </span>
          </div>

          <div className="mt-6 grid gap-4 text-sm text-slate/80 md:grid-cols-2">
            <Info label="Reward" value={formatGenFromWei(summary.reward_amount)} />
            <Info label="Deadline" value={new Date(Number(summary.deadline_ts) * 1000).toLocaleString()} />
            <Info label="Submitter" value={summary.submitter} />
            <Info label="Appeals" value={summary.appeal_count} />
          </div>

          <div className="mt-6 rounded-[24px] bg-mist/80 p-5">
            <p className="text-xs uppercase tracking-[0.3em] text-slate/60">Rubric</p>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate/80">{summary.rubric}</p>
          </div>

            <div className="mt-6 flex flex-wrap gap-3">
            <a
              href={summary.issue_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white px-4 py-2 text-sm font-semibold text-ink"
            >
              View issue
              <ExternalLink className="h-4 w-4" />
            </a>
              {summary.pr_url ? (
              <a
                href={summary.pr_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white px-4 py-2 text-sm font-semibold text-ink"
              >
                View PR
                <ExternalLink className="h-4 w-4" />
              </a>
              ) : null}
              {summary.status === "REJECTED" &&
              wallet.address &&
              summary.submitter.toLowerCase() === wallet.address.toLowerCase() ? (
                <button
                  type="button"
                  onClick={() => setIsAppealOpen(true)}
                  className="rounded-full bg-ember px-4 py-2 text-sm font-semibold text-white"
                >
                  Appeal verdict
                </button>
              ) : null}
              {summary.status === "APPROVED" &&
              wallet.address &&
              summary.submitter.toLowerCase() === wallet.address.toLowerCase() ? (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void claimReward()}
                  className="rounded-full bg-pine px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {isSubmitting ? "Claiming..." : "Claim reward"}
                </button>
              ) : null}
              {(summary.status === "OPEN" ||
                summary.status === "REJECTED" ||
                summary.status === "ESCALATED") &&
              wallet.address &&
              summary.creator.toLowerCase() === wallet.address.toLowerCase() &&
              Date.now() / 1000 > Number(summary.deadline_ts) ? (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void refundCreator()}
                  className="rounded-full border border-ember/40 bg-white px-4 py-2 text-sm font-semibold text-ember disabled:opacity-60"
                >
                  {isSubmitting ? "Refunding..." : "Refund bounty"}
                </button>
              ) : null}
            </div>
          </article>

        <article className="panel p-8">
          <p className="text-sm uppercase tracking-[0.35em] text-slate/70">Submit Pull Request</p>
          <form onSubmit={submitPr} className="mt-4 space-y-4">
            <input
              value={prUrl}
              onChange={(event) => setPrUrl(event.target.value)}
              placeholder="https://github.com/org/repo/pull/42"
              className="w-full rounded-[24px] border border-black/8 bg-white px-4 py-4 text-sm outline-none"
            />
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-full bg-ember px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
              >
                {isSubmitting ? "Submitting..." : "Submit PR"}
              </button>
              {!wallet.address ? (
                <button
                  type="button"
                  onClick={() => void connectWallet()}
                  className="rounded-full border border-black/10 bg-white px-5 py-3 text-sm font-semibold text-ink"
                >
                  Connect wallet
                </button>
              ) : null}
            </div>
            {status ? (
              <div className="flex items-center gap-3 rounded-[24px] bg-ink px-4 py-4 text-sm text-mist">
                <LoaderCircle className={`h-4 w-4 ${summary.status === "UNDER_REVIEW" ? "animate-spin" : ""}`} />
                <span>{status}</span>
              </div>
            ) : null}
          </form>
        </article>
      </section>

      <aside className="space-y-6">
        <section className="panel p-8">
          <p className="text-sm uppercase tracking-[0.35em] text-slate/70">AI Verdict</p>
          {summary.status === "UNDER_REVIEW" ? (
            <div className="mt-4 rounded-[24px] bg-ink px-5 py-5 text-mist">
              <p className="font-display text-2xl">AI Jury deliberating...</p>
              <p className="mt-3 text-sm text-mist/80">
                Validators are comparing issue context, PR diffs, and security red flags across the same escrow state.
              </p>
            </div>
          ) : null}
          {verdict ? (
            <div className="mt-4 space-y-5">
              <div className="rounded-[24px] bg-mist/80 p-5">
                <p className="text-xs uppercase tracking-[0.3em] text-slate/60">Outcome</p>
                <p className="mt-2 font-display text-3xl text-ink">{verdict.verdict}</p>
                <p className="mt-2 text-sm text-slate/75">Confidence {verdict.confidence}%</p>
              </div>

              <div className="space-y-4">
                <ScoreBar label="Correctness" score={verdict.scores.correctness} />
                <ScoreBar label="Security" score={verdict.scores.security} />
                <ScoreBar label="Code Quality" score={verdict.scores.code_quality} />
                <ScoreBar label="Scope" score={verdict.scores.scope} />
              </div>

              <div className="rounded-[24px] bg-white p-5">
                <p className="text-xs uppercase tracking-[0.3em] text-slate/60">Reasoning</p>
                <p className="mt-3 text-sm leading-6 text-slate/80">{verdict.reasoning}</p>
              </div>

              {verdict.red_flags.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {verdict.red_flags.map((flag: string) => (
                    <span key={flag} className="rounded-full bg-ember/10 px-3 py-2 text-xs font-semibold text-ember">
                      {flag}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          ) : (
            <p className="mt-4 text-sm text-slate/75">No AI verdict has been written to the escrow yet.</p>
          )}
        </section>
      </aside>

      {isAppealOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 px-4">
          <div className="panel w-full max-w-xl p-8">
            <p className="text-sm uppercase tracking-[0.35em] text-slate/70">Appeal Verdict</p>
            <h2 className="mt-3 font-display text-3xl text-ink">Ask the AI jury for a stricter second look.</h2>
            <p className="mt-4 text-sm leading-6 text-slate/80">
              This appeal stakes {formatGenFromWei(appealBond)} and reruns review with stronger skepticism. Explain what
              evidence the first pass missed.
            </p>
            <form onSubmit={submitAppeal} className="mt-6 space-y-4">
              <textarea
                value={appealReason}
                onChange={(event) => setAppealReason(event.target.value)}
                rows={6}
                className="w-full rounded-[24px] border border-black/8 bg-white px-4 py-4 text-sm leading-6 outline-none"
                placeholder="Example: the original rejection missed the regression test added in auth.spec.ts and the fix to the second vulnerable branch."
              />
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-full bg-ember px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {isSubmitting ? "Appealing..." : "Submit appeal"}
                </button>
                <button
                  type="button"
                  onClick={() => setIsAppealOpen(false)}
                  className="rounded-full border border-black/10 bg-white px-5 py-3 text-sm font-semibold text-ink"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[22px] border border-black/6 bg-white px-4 py-4">
      <p className="text-xs uppercase tracking-[0.25em] text-slate/55">{label}</p>
      <p className="mt-2 break-all font-semibold text-ink">{value}</p>
    </div>
  );
}

function ScoreBar({ label, score }: { label: string; score: number }) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-sm font-semibold text-ink">
        <span>{label}</span>
        <span>{score}/25</span>
      </div>
      <div className="h-3 rounded-full bg-mist">
        <div className="h-3 rounded-full bg-pine" style={{ width: `${(score / 25) * 100}%` }} />
      </div>
    </div>
  );
}
