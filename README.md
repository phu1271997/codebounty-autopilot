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
  UI["React Frontend"] --> Factory["BountyFactory"]
  UI --> Escrow["BountyEscrow"]
  UI --> Rep["ReputationLedger"]
  Factory --> Escrow
  Escrow --> Rep
  Escrow --> GitHub["GitHub PR / Issue Pages"]
  Escrow --> AI["GenLayer AI Consensus"]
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
- Gather issue and PR evidence with `gl.nondet.web.render(...)`.
- Review the submission with `gl.nondet.exec_prompt(...)`.
- Use `gl.eq_principle.prompt_comparative(...)` for semantic validator agreement.
- Settle deterministically into approved, rejected, or escalated states.

## Bounty Lifecycle
- `OPEN`
- `UNDER_REVIEW`
- `APPROVED`
- `REJECTED`
- `ESCALATED`
- `PAID`
- `REFUNDED`

## Edge Cases
- Dead PR URL or missing evidence
- Private repo after submission
- Zero-reward bounty rejection
- Double submission protection
- Deadline refund path
- Appeal flow with extra skepticism
- Self-bounty prevention

## Frontend Experience
- Marketplace page
- Create bounty page
- Bounty detail with live verdict display
- Dashboard for creators and submitters
- Appeal modal
- Wallet connection and transaction feedback
- Polling during AI review

## Local Development
### Contracts
Contract deployment and testing instructions will be added after the contract suite lands.

### Frontend
Frontend setup will be documented once the Vite app is scaffolded.

### Environment Variables
See `.env.example`.

## Deployment Guide
1. Deploy `contracts/storage_test.py` to validate the environment.
2. Deploy `contracts/reputation_ledger.py`.
3. Deploy `contracts/bounty_factory.py`.
4. Create bounty escrows through the factory.
5. Configure the frontend with deployed addresses.

## Demo Script
See `DEMO_VIDEO.md`.

## Live Links
- Demo URL: `TBD`
- Demo Video: `TBD`

## Roadmap
- Human arbitration fallback marketplace
- Cross-chain bounty funding
- Reputation weighting by repo quality
- Private repo proof workflows

