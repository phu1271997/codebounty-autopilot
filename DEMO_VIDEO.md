# Demo Video Script

## Goal
Show the end-to-end loop: create bounty, submit PR, watch AI deliberate, and settle funds based on on-chain consensus.

## 3-Minute Flow
1. Open on the marketplace.
   Show several live bounties and explain that every card is reading an escrow deployed by the factory.
2. Explain the GenLayer-only moment.
   Say: "This project dies without GenLayer because the contract itself reads the GitHub PR diff and runs the adjudication prompt on-chain before moving funds."
3. Create a bounty.
   Fill repo URL, issue URL, reward, deadline, and a strict rubric.
   Pause on the transaction state panel while the bounty is accepted.
4. Open the bounty detail page.
   Show reward, rubric, and empty PR state before submission.
5. Submit a PR URL.
   Explain that the frontend sends `submit_pr`, then immediately asks the escrow to `evaluate`.
6. Narrate the "AI Jury deliberating..." state.
   Mention the 5-second polling loop and that validators are comparing semantic agreement, not exact wording.
7. Reveal the verdict.
   Highlight:
   - verdict
   - four sub-scores
   - reasoning
   - red flags
8. Show the dashboard.
   Point out:
   - created bounties
   - submitted PRs
   - reputation score
   - history entries
9. If rejected, open the appeal modal.
   Explain the 10% bond and stricter review path.
10. Close on trust minimization.
   Emphasize that payout, rejection, and reputation all come from on-chain AI consensus instead of a centralized triager.

## Speaker Notes
- Keep repeating that the AI is not decorative. It is the decision-maker that changes escrow state.
- Mention GitHub evidence sources explicitly: issue page, PR page, and `/files`.
- If showing localnet or GLSim, say so clearly.
- If you have deployed addresses, keep them visible in the terminal briefly to reinforce that the frontend is reading live contracts.
