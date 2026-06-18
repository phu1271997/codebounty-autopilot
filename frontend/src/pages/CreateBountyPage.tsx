import { useState } from "react";
import { TransactionStatus } from "genlayer-js/types";
import { useNavigate } from "react-router-dom";
import { useGenLayer } from "@/hooks/useGenLayer";
import { FACTORY_ADDRESS } from "@/lib/config";
import { factoryWriteMethods } from "@/lib/contracts";
import { parseGenToWei } from "@/lib/format";

type FormState = {
  repoUrl: string;
  issueUrl: string;
  rewardGen: string;
  rubric: string;
  deadline: string;
};

const initialForm: FormState = {
  repoUrl: "",
  issueUrl: "",
  rewardGen: "",
  rubric: "",
  deadline: "",
};

export function CreateBountyPage() {
  const navigate = useNavigate();
  const { connectWallet, wallet, writeClient } = useGenLayer();
  const [form, setForm] = useState<FormState>(initialForm);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const updateField = (field: keyof FormState, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const validate = () => {
    if (!FACTORY_ADDRESS) {
      return "Set VITE_FACTORY_ADDRESS before creating a live bounty.";
    }
    if (!wallet.address || !writeClient) {
      return "Connect a wallet before posting a bounty.";
    }
    if (!form.repoUrl.startsWith("https://")) {
      return "Repository URL must start with https://";
    }
    if (!form.issueUrl.startsWith("https://")) {
      return "Issue URL must start with https://";
    }
    if (form.rubric.trim().length < 20) {
      return "Rubric should be specific enough for the AI jury to follow.";
    }
    if (!form.deadline) {
      return "Choose a deadline.";
    }
    if (new Date(form.deadline).getTime() <= Date.now()) {
      return "Deadline must be in the future.";
    }
    if (parseGenToWei(form.rewardGen) <= 0n) {
      return "Reward must be greater than zero.";
    }
    return null;
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    if (!writeClient || !FACTORY_ADDRESS) {
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setStatus("Submitting bounty creation transaction...");

    try {
      const rewardAmount = parseGenToWei(form.rewardGen);
      const deadlineTs = BigInt(Math.floor(new Date(form.deadline).getTime() / 1000));

      const txHash = await writeClient.writeContract({
        address: FACTORY_ADDRESS,
        functionName: factoryWriteMethods.createBounty,
        args: [form.repoUrl, form.issueUrl, rewardAmount, form.rubric, deadlineTs],
        value: rewardAmount,
      });

      setStatus("Waiting for GenLayer acceptance...");
      await writeClient.waitForTransactionReceipt({
        hash: txHash,
        status: TransactionStatus.ACCEPTED,
        interval: 5_000,
        retries: 60,
      });

      setStatus("Bounty posted. Redirecting to the dashboard...");
      setForm(initialForm);
      window.setTimeout(() => navigate("/dashboard"), 900);
    } catch (caught) {
      setStatus(null);
      setError(caught instanceof Error ? caught.message : "Could not create bounty");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
      <section className="panel p-8">
        <p className="text-sm uppercase tracking-[0.35em] text-slate/70">Create Bounty</p>
        <h1 className="mt-3 font-display text-4xl text-ink">Fund a GitHub issue and hand the dispute to the AI jury.</h1>
        <p className="mt-4 max-w-2xl text-lg text-slate/80">
          The contract uses your rubric as part of the adjudication prompt, so be explicit about tests, scope limits,
          and what a successful fix must demonstrate.
        </p>

        <form onSubmit={submit} className="mt-8 space-y-5">
          <Field
            label="Repository URL"
            value={form.repoUrl}
            onChange={(value) => updateField("repoUrl", value)}
            placeholder="https://github.com/org/repo"
          />
          <Field
            label="Issue URL"
            value={form.issueUrl}
            onChange={(value) => updateField("issueUrl", value)}
            placeholder="https://github.com/org/repo/issues/123"
          />
          <div className="grid gap-5 md:grid-cols-2">
            <Field
              label="Reward (GEN)"
              value={form.rewardGen}
              onChange={(value) => updateField("rewardGen", value)}
              placeholder="25"
              type="number"
            />
            <Field
              label="Deadline"
              value={form.deadline}
              onChange={(value) => updateField("deadline", value)}
              type="datetime-local"
            />
          </div>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-slate/80">AI review rubric</span>
            <textarea
              value={form.rubric}
              onChange={(event) => updateField("rubric", event.target.value)}
              rows={7}
              placeholder="Describe the acceptance criteria, required tests, security expectations, and anything that should count as out-of-scope."
              className="w-full rounded-[24px] border border-black/8 bg-white px-4 py-4 text-sm leading-6 outline-none transition focus:border-ink/30"
            />
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-full bg-ember px-6 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? "Posting bounty..." : "Create bounty"}
            </button>
            {!wallet.address ? (
              <button
                type="button"
                onClick={() => void connectWallet()}
                className="rounded-full border border-black/10 bg-white px-6 py-3 text-sm font-semibold text-ink"
              >
                Connect wallet
              </button>
            ) : null}
          </div>
        </form>
      </section>

      <aside className="space-y-6">
        <section className="panel bg-ink p-6 text-mist">
          <p className="text-sm uppercase tracking-[0.35em] text-mist/60">Prompt Design</p>
          <ul className="mt-4 space-y-3 text-sm leading-6 text-mist/85">
            <li>Call out mandatory tests and exact files or modules that must change.</li>
            <li>List any security bar that should override total score, such as unsafe eval or secret exfiltration.</li>
            <li>Explicitly say what counts as out-of-scope so the AI can punish unrelated code churn.</li>
          </ul>
        </section>

        <section className="panel p-6">
          <p className="text-sm uppercase tracking-[0.35em] text-slate/70">Transaction State</p>
          <p className="mt-3 text-sm leading-6 text-slate/80">{status ?? "No transaction submitted yet."}</p>
          {error ? <p className="mt-4 rounded-2xl bg-ember/10 px-4 py-3 text-sm text-ember">{error}</p> : null}
        </section>
      </aside>
    </div>
  );
}

type FieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: React.HTMLInputTypeAttribute;
};

function Field({ label, value, onChange, placeholder, type = "text" }: FieldProps) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-semibold text-slate/80">{label}</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        type={type}
        className="w-full rounded-[24px] border border-black/8 bg-white px-4 py-4 text-sm outline-none transition focus:border-ink/30"
      />
    </label>
  );
}
