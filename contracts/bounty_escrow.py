# v0.2.16
# { "Depends": "py-genlayer:1jb45aa8ynh2a9c9xn3b7qqh8sm5q93hwfp7jqmwsfhh8jpz09h6" }
from genlayer import *
import json
from datetime import datetime, timezone


@gl.evm.contract_interface
class ChainRecipient:
    class View:
        pass

    class Write:
        pass


@gl.contract_interface
class ReputationLedger:
    class View:
        pass

    class Write:
        def record_success(self, contributor: Address, reward_amount: u256) -> None: ...
        def record_failure(self, contributor: Address) -> None: ...


@gl.contract_interface
class BountyFactory:
    class View:
        pass

    class Write:
        def register_submission(self, bounty_id: u256, submitter: Address) -> None: ...


class Contract(gl.Contract):
    bounty_id: u256
    creator: Address
    repo_url: str
    issue_url: str
    rubric: str
    reward_amount: u256
    deadline_ts: u256
    status: str
    submitter: Address
    pr_url: str
    ai_verdict: str
    appeal_count: u256
    appeal_stake_total: u256
    last_appeal_reason: str
    is_funded: bool
    reputation_contract: Address
    factory_contract: Address

    def __init__(
        self,
        bounty_id: u256,
        creator: Address,
        repo_url: str,
        issue_url: str,
        reward_amount: u256,
        rubric: str,
        deadline_ts: u256,
        reputation_contract: Address,
        factory_contract: Address,
    ):
        self.bounty_id = bounty_id
        self.creator = self._normalize_address(creator)
        self.repo_url = repo_url
        self.issue_url = issue_url
        self.reward_amount = reward_amount
        self.rubric = rubric
        self.deadline_ts = deadline_ts
        self.status = "OPEN"
        self.submitter = Address("0x0000000000000000000000000000000000000000")
        self.pr_url = ""
        self.ai_verdict = ""
        self.appeal_count = u256(0)
        self.appeal_stake_total = u256(0)
        self.last_appeal_reason = ""
        self.is_funded = False
        self.reputation_contract = self._normalize_address(reputation_contract)
        self.factory_contract = self._normalize_address(factory_contract)

    def _now_ts(self) -> u256:
        return u256(int(datetime.now(timezone.utc).timestamp()))

    def _zero_address(self) -> Address:
        return Address("0x0000000000000000000000000000000000000000")

    def _normalize_address(self, value) -> Address:
        if hasattr(value, "as_bytes"):
            return value
        if isinstance(value, bytes):
            return Address(value)
        return Address(value)

    def _appeal_bond(self) -> u256:
        bond = self.reward_amount / u256(10)
        if bond == u256(0):
            return u256(1)
        return bond

    def _payout_value(self) -> u256:
        return self.reward_amount + self.appeal_stake_total

    @gl.public.write.payable
    def fund_bounty(self) -> None:
        if gl.message.sender_address != self.factory_contract:
            raise gl.vm.UserError("Only the factory can fund this bounty")
        if self.is_funded:
            raise gl.vm.UserError("Bounty already funded")
        if gl.message.value != self.reward_amount:
            raise gl.vm.UserError("Incorrect reward funding amount")
        self.is_funded = True

    def _needs_human_result(self, reason: str) -> str:
        return json.dumps(
            {
                "verdict": "NEEDS_HUMAN",
                "scores": {
                    "correctness": 0,
                    "security": 0,
                    "code_quality": 0,
                    "scope": 0,
                },
                "total_score": 0,
                "reasoning": reason,
                "red_flags": ["Evidence missing or unreadable"],
                "confidence": 0,
            }
        )

    def _run_evaluation(self, extra_strict: bool) -> None:
        pr_url = self.pr_url
        issue_url = self.issue_url
        rubric = self.rubric
        appeal_reason = self.last_appeal_reason

        def leader_fn():
            evidence = {}

            try:
                pr_content = gl.nondet.web.render(pr_url, mode="text")
                evidence["pr_diff"] = pr_content[:8000]
            except Exception as exc:
                evidence["pr_error"] = str(exc)

            try:
                issue_content = gl.nondet.web.render(issue_url, mode="text")
                evidence["issue"] = issue_content[:3000]
            except Exception as exc:
                evidence["issue_error"] = str(exc)

            files_url = pr_url + "/files"
            try:
                files_content = gl.nondet.web.render(files_url, mode="text")
                evidence["files"] = files_content[:8000]
            except Exception as exc:
                evidence["files_error"] = str(exc)

            if "pr_error" in evidence:
                return json.loads(self._needs_human_result("Unable to read the PR diff from GitHub"))
            if "issue_error" in evidence:
                return json.loads(self._needs_human_result("Unable to read the original issue from GitHub"))

            extra_instruction = ""
            if extra_strict:
                extra_instruction = f"""

APPEAL CONTEXT:
The contributor appealed this result with the following note:
{appeal_reason}

EXTRA STRICT PRINCIPLE:
Be more skeptical. Reduce false positives by 50%. Require stronger evidence before approval.
"""

            prompt = f"""You are a senior code reviewer evaluating a bug bounty submission.

ORIGINAL ISSUE:
{evidence.get('issue', 'N/A')}

REVIEWER RUBRIC (set by bounty creator):
{rubric}

PULL REQUEST DIFF:
{evidence.get('pr_diff', 'N/A')}

DETAILED FILE CHANGES:
{evidence.get('files', 'N/A')}
{extra_instruction}

Evaluate this PR on FOUR axes (0-25 each, total 0-100):
1. CORRECTNESS — does it actually fix the stated issue?
2. SECURITY — any vulnerabilities, malicious code, supply-chain risks?
3. CODE_QUALITY — readability, tests, style consistency with repo
4. SCOPE — does it stay on-scope or sneak in unrelated changes?

Decision rules:
- score >= 70 AND security >= 20 → "APPROVED"
- security < 15 (suspicious code) → "REJECTED" regardless of total
- evidence missing or unreadable → "NEEDS_HUMAN"
- otherwise score < 70 → "REJECTED"

Return JSON exactly:
{{
  "verdict": "APPROVED" | "REJECTED" | "NEEDS_HUMAN",
  "scores": {{"correctness": int, "security": int, "code_quality": int, "scope": int}},
  "total_score": int,
  "reasoning": "2-4 sentence explanation citing specific code lines",
  "red_flags": ["..."],
  "confidence": int
}}"""

            return gl.nondet.exec_prompt(prompt, response_format="json")

        def validator_fn(leader_result):
            principle = (
                "Two reviews agree if and only if: "
                "(1) they reach the SAME final verdict (APPROVED/REJECTED/NEEDS_HUMAN), AND "
                "(2) their total_score is within ±15 points, AND "
                "(3) both identify substantially the same red_flags or both find none. "
                "The exact wording of 'reasoning' is allowed to differ."
            )
            if extra_strict:
                principle = principle + " In appeal rounds, validators should prefer rejection unless evidence is clearly strong."

            return gl.eq_principle.prompt_comparative(
                leader_result,
                principle=principle,
            )

        verdict = gl.vm.run_nondet_unsafe(leader_fn, validator_fn)
        self.ai_verdict = json.dumps(verdict)

        if verdict["verdict"] == "APPROVED":
            self.status = "APPROVED"
            ReputationLedger(self.reputation_contract).emit(on="finalized").record_success(
                self.submitter,
                self.reward_amount,
            )
        elif verdict["verdict"] == "REJECTED":
            self.status = "REJECTED"
            ReputationLedger(self.reputation_contract).emit(on="finalized").record_failure(
                self.submitter,
            )
        else:
            self.status = "ESCALATED"

    @gl.public.write
    def submit_pr(self, pr_url: str) -> None:
        if self.status != "OPEN":
            raise gl.vm.UserError("Bounty is not open for submissions")
        if not self.is_funded:
            raise gl.vm.UserError("Bounty funding is not finalized yet")
        if self._now_ts() > self.deadline_ts:
            raise gl.vm.UserError("Submission deadline has passed")
        if pr_url == "":
            raise gl.vm.UserError("PR URL is required")
        if gl.message.sender_address == self.creator:
            raise gl.vm.UserError("Creator cannot submit to their own bounty")
        if self.submitter != self._zero_address():
            raise gl.vm.UserError("A submission already exists for this bounty")

        self.submitter = gl.message.sender_address
        self.pr_url = pr_url
        self.status = "UNDER_REVIEW"
        BountyFactory(self.factory_contract).emit(on="finalized").register_submission(
            self.bounty_id,
            self.submitter,
        )

    @gl.public.write
    def evaluate(self) -> None:
        if self.status != "UNDER_REVIEW":
            raise gl.vm.UserError("Bounty not in review state")
        if self.pr_url == "":
            raise gl.vm.UserError("No PR submitted")
        self._run_evaluation(False)

    @gl.public.write.payable
    def appeal(self, reason: str) -> None:
        if self.status != "REJECTED":
            raise gl.vm.UserError("Appeals are only allowed after rejection")
        if gl.message.sender_address != self.submitter:
            raise gl.vm.UserError("Only the submitter can appeal")
        if reason == "":
            raise gl.vm.UserError("Appeal reason is required")
        if gl.message.value < self._appeal_bond():
            raise gl.vm.UserError("Appeal bond too low")

        self.appeal_count = self.appeal_count + u256(1)
        self.appeal_stake_total = self.appeal_stake_total + gl.message.value
        self.last_appeal_reason = reason
        self.status = "UNDER_REVIEW"
        self._run_evaluation(True)

    @gl.public.write
    def claim_reward(self) -> None:
        if self.status != "APPROVED":
            raise gl.vm.UserError("Reward not approved")
        if gl.message.sender_address != self.submitter:
            raise gl.vm.UserError("Only the submitter can claim the reward")

        payout = self._payout_value()
        self.status = "PAID"
        ChainRecipient(self.submitter).emit_transfer(value=payout)

    @gl.public.write
    def refund_creator(self) -> None:
        if self.status == "PAID" or self.status == "REFUNDED":
            raise gl.vm.UserError("Escrow already settled")
        if gl.message.sender_address != self.creator:
            raise gl.vm.UserError("Only the creator can refund this bounty")
        if self._now_ts() <= self.deadline_ts:
            raise gl.vm.UserError("Deadline not reached")
        if self.status == "UNDER_REVIEW" or self.status == "APPROVED":
            raise gl.vm.UserError("Active or approved submissions cannot be refunded")

        self.status = "REFUNDED"
        ChainRecipient(self.creator).emit_transfer(value=self.balance)

    @gl.public.view
    def get_status(self) -> str:
        return self.status

    @gl.public.view
    def get_ai_verdict(self) -> str:
        return self.ai_verdict

    @gl.public.view
    def get_summary(self) -> str:
        return json.dumps(
            {
                "bounty_id": str(self.bounty_id),
                "creator": str(self.creator),
                "repo_url": self.repo_url,
                "issue_url": self.issue_url,
                "rubric": self.rubric,
                "reward_amount": str(self.reward_amount),
                "deadline_ts": str(self.deadline_ts),
                "status": self.status,
                "submitter": str(self.submitter),
                "pr_url": self.pr_url,
                "ai_verdict": self.ai_verdict,
                "appeal_count": str(self.appeal_count),
                "appeal_stake_total": str(self.appeal_stake_total),
                "last_appeal_reason": self.last_appeal_reason,
                "is_funded": self.is_funded,
                "reputation_contract": str(self.reputation_contract),
                "factory_contract": str(self.factory_contract),
                "balance": str(self.balance),
            }
        )
