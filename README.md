# CodeBounty Autopilot

## One-Line Pitch
Gitcoin + Immunefi, but the triager is an incorruptible AI that never sleeps and reads code like a senior engineer.

## Why GenLayer
CodeBounty Autopilot only works if the contract itself can read live GitHub pull requests and reason about them before moving real funds. On a normal chain, this dies immediately because contracts cannot fetch PR diffs, inspect issue pages, or run subjective code review logic natively. GenLayer is the enabling primitive because `gl.nondet.web.render(...)` lets the contract pull live GitHub evidence on-chain, and `gl.nondet.exec_prompt(...)` lets validators reach semantic consensus on whether a submission actually fixes the issue safely. Without GenLayer, the core decision-maker would have to move off-chain, which breaks the whole premise of autonomous, trust-minimized bounty payout.

## Problem
- OSS maintainers cannot scale manual bug bounty triage.
- Contributors wait too long for payout decisions.
- Centralized reviewers create trust and corruption risks.

## Solution
- Maintainers create funded bounties with explicit rubrics.
- Contributors submit GitHub PR URLs.
- GenLayer AI validators inspect live GitHub evidence on-chain.
- Escrow approves, rejects, or escalates based on consensus.
- Reputation updates automatically after each verdict.

## Architecture
```mermaid
flowchart TD
  UI["React + Vite Frontend"] --> Factory["BountyFactory"]
  UI --> Escrow["BountyEscrow"]
  UI --> Rep["ReputationLedger"]
  Factory -->|deploys + funds| Escrow
  Escrow -->|registers submission| Factory
  Escrow -->|success/failure| Rep
  Escrow --> GitHub["GitHub PR / Issue Pages"]
  Escrow --> AI["gl.nondet.exec_prompt"]
```

## Contracts
### `contracts/storage_test.py`
Minimal deployment sanity check for GenLayer Studio.

### `contracts/reputation_ledger.py`
Address-based score and earnings tracking for contributors.

### `contracts/bounty_escrow.py`
Per-bounty escrow, submission lifecycle, AI evaluation, and payout flow.

### `contracts/bounty_factory.py`
Global bounty registry and escrow deployment entrypoint.

## Core Consensus Logic
The escrow owns the consensus-critical path:

```python
def leader_fn():
    pr_content = gl.nondet.web.render(pr_url, mode="text")
    issue_content = gl.nondet.web.render(issue_url, mode="text")
    files_content = gl.nondet.web.render(pr_url + "/files", mode="text")
    return gl.nondet.exec_prompt(prompt, response_format="json")

def validator_fn(leader_result):
    leader_payload = leader_result.calldata if isinstance(leader_result, gl.vm.Return) else leader_result
    mine = leader_fn()
    return mine.get("verdict", "") == leader_payload.get("verdict", "")

verdict = gl.vm.run_nondet_unsafe(leader_fn, validator_fn)
```

Flow:
- Gather live issue, PR, and `/files` evidence with `gl.nondet.web.render(...)`.
- Ask the on-chain reviewer for a structured scorecard with `gl.nondet.exec_prompt(...)`.
- Validators re-run the same evidence and prompt, then agree only when the final `verdict` field matches. Reasoning wording and per-axis scores are allowed to differ — the consensus test is the enforceable verdict itself.
- Settle deterministically into `APPROVED`, `REJECTED`, or `ESCALATED`.
- Emit reputation updates only after consensus has already produced the final verdict.

## Bounty Lifecycle
- `OPEN`
- `UNDER_REVIEW`
- `APPROVED`
- `REJECTED`
- `ESCALATED`
- `PAID`
- `REFUNDED`

## Edge Cases
- Dead PR URL or missing evidence becomes `NEEDS_HUMAN`, then `ESCALATED`
- Private repo after submission follows the same escalation path
- Zero-reward bounty creation reverts
- Double submission is blocked once an escrow leaves `OPEN`
- Deadline refund path is available to the creator after unresolved expiry
- Appeal flow restakes 10% and re-runs review with stricter skepticism
- Self-bounty attempts revert immediately
- Unfunded escrows reject submissions until the factory funding transfer lands

## Frontend Experience
- Marketplace page
- Create bounty page
- Bounty detail with live verdict display
- Dashboard for creators and submitters
- Appeal modal
- Wallet connection and transaction feedback
- Polling during AI review
- Animated "AI Jury deliberating..." state while a review is pending

## Local Development
### Contracts
Requirements:
- Python 3.12+ for `genlayer-test`
- Node 18+
- Docker if you want full local Studio instead of direct-mode tests

Install:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
```

Fast contract checks:

```bash
python3 -m py_compile contracts/*.py tests/*.py
pytest tests/ -v
```

If you want a GenLayer-compatible RPC locally, use GLSim or Studio:

```bash
glsim --port 4000 --validators 5
# or
genlayer init
genlayer up
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

Production build:

```bash
cd frontend
npm run build
```

### Environment Variables
Copy `.env.example` to `.env` for scripts and seeding. The frontend already ships with the studionet addresses baked into `frontend/src/lib/config.ts`, but you can override them per environment:

```bash
# scripts (deploy.ts, seed_demo.ts)
GENLAYER_PRIVATE_KEY=0x...
GENLAYER_NETWORK=studionet

# frontend overrides (only if you redeploy contracts)
VITE_GENLAYER_NETWORK=studionet
VITE_FACTORY_ADDRESS=0x5635679B623Ffce474171d233672F6DE362d8900
VITE_REPUTATION_ADDRESS=0xE536f4d561BF4D7146ECcdd40975C5F148df3815
```

## Deployment Guide
1. Optionally deploy `contracts/storage_test.py` in Studio as a sanity check.
2. Install root dependencies:

```bash
npm install
```

3. Deploy and wire contracts:

```bash
npm run deploy
```

This deploys:
- `ReputationLedger`
- `BountyFactory` with embedded `bounty_escrow.py` code
- `set_factory(...)` call back into the reputation contract

4. Copy the printed addresses into your frontend env:

```bash
VITE_FACTORY_ADDRESS=0x...
VITE_REPUTATION_ADDRESS=0x...
VITE_GENLAYER_NETWORK=localnet
```

5. Seed demo bounties:

```bash
npm run seed:demo
```

6. Start the frontend:

```bash
cd frontend
npm run dev
```

## Demo Script
See `DEMO_VIDEO.md`.

## Live Links
- Live app: https://codebounty-autopilot.vercel.app
- Network: **studionet** (GenLayer Studio hosted)
- Factory contract: [`0x5635679B623Ffce474171d233672F6DE362d8900`](https://explorer-studio.genlayer.com/address/0x5635679B623Ffce474171d233672F6DE362d8900)
- Reputation contract: [`0xE536f4d561BF4D7146ECcdd40975C5F148df3815`](https://explorer-studio.genlayer.com/address/0xE536f4d561BF4D7146ECcdd40975C5F148df3815)
- Demo Video: `TBD`

## Live App Test Flow
1. Add the GenLayer Studio Network to MetaMask (chainId `0xF1EF` / `61999`, RPC `https://studio.genlayer.com/api`, symbol `GEN`).
2. Fund your MetaMask address from the Studio Accounts panel — do NOT use the testnet faucet, it targets a different network.
3. Open the live app, connect MetaMask, and switch to the GenLayer Studio Network when prompted.
4. Browse the marketplace, then submit a real GitHub PR URL for an existing bounty and watch the AI jury deliberate.
5. Rejected verdicts unlock the appeal modal (10% bond); approved verdicts unlock the Claim Reward button.

## Project Structure
```text
contracts/
  bounty_factory.py
  bounty_escrow.py
  reputation_ledger.py
  storage_test.py
frontend/
  src/
scripts/
  deploy.ts
  seed_demo.ts
tests/
  test_bounty_escrow.py
  test_reputation.py
```

## Current Verification
- `python3 -m py_compile contracts/*.py tests/*.py`
- `npx tsc --noEmit`
- `cd frontend && npm run build`

## Roadmap
- Human arbitration fallback marketplace
- Cross-chain bounty funding
- Reputation weighting by repo quality
- Private repo proof workflows

## Known Runtime Note
`gl.vm.run_nondet_unsafe` is used for the leader/validator pair because the current Studio build does not expose the sandboxed `gl.vm.run_nondet` variant. This is a runtime constraint, not a design choice — the validator still enforces semantic equivalence through `gl.eq_principle.prompt_comparative`.
