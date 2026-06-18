from pathlib import Path
import json
from gltest.direct.sdk_loader import setup_sdk_paths


ROOT = Path(__file__).resolve().parents[1]
CONTRACTS = ROOT / "contracts"
ESCROW_CODE = (CONTRACTS / "bounty_escrow.py").read_text()
def _deploy_factory_only(direct_deploy, direct_owner):
    return direct_deploy(
        "contracts/bounty_factory.py",
        direct_owner,
        direct_owner,
        ESCROW_CODE,
    )


def _deploy_escrow_for_unit(direct_vm, direct_deploy, direct_owner):
    return direct_deploy(
        "contracts/bounty_escrow.py",
        0,
        direct_owner,
        "https://github.com/acme/repo",
        "https://github.com/acme/repo/issues/1",
        1000,
        "Fix the bug without sneaking in unrelated changes",
        1_900_000_000,
        direct_owner,
        direct_owner,
    )


def test_happy_path_approved_submission(direct_vm, direct_deploy, direct_owner, direct_alice):
    escrow = _deploy_escrow_for_unit(direct_vm, direct_deploy, direct_owner)

    direct_vm.sender = direct_owner
    direct_vm.value = 1000
    escrow.fund_bounty()
    direct_vm.value = 0

    direct_vm.sender = direct_alice
    escrow.submit_pr("https://github.com/acme/repo/pull/42")

    direct_vm.mock_web(r".*/issues/1", {"status": 200, "body": "Issue: fix XSS in settings page"})
    direct_vm.mock_web(r".*/pull/42$", {"status": 200, "body": "PR diff fixes the XSS and adds tests"})
    direct_vm.mock_web(r".*/pull/42/files", {"status": 200, "body": "settings.tsx changed, tests added"})
    direct_vm.mock_llm(
        r".*senior code reviewer evaluating a bug bounty submission.*",
        json.dumps(
            {
                "verdict": "APPROVED",
                "scores": {
                    "correctness": 24,
                    "security": 23,
                    "code_quality": 22,
                    "scope": 24,
                },
                "total_score": 93,
                "reasoning": "The patch removes the vulnerable sink and adds coverage around the regression path.",
                "red_flags": [],
                "confidence": 91,
            }
        ),
    )

    escrow.evaluate()

    assert escrow.get_status() == "APPROVED"
    assert '"verdict": "APPROVED"' in escrow.get_ai_verdict()


def test_factory_create_bounty_rejects_zero_reward(direct_vm, direct_deploy, direct_owner):
    factory = _deploy_factory_only(direct_deploy, direct_owner)
    direct_vm.sender = direct_owner
    direct_vm.value = 0

    with direct_vm.expect_revert("Reward must be greater than zero"):
        factory.create_bounty(
            "https://github.com/acme/repo",
            "https://github.com/acme/repo/issues/1",
            0,
            "Fix it",
            1_900_000_000,
        )


def test_submit_pr_rejects_self_bounty(direct_vm, direct_deploy, direct_owner):
    escrow = _deploy_escrow_for_unit(direct_vm, direct_deploy, direct_owner)
    direct_vm.sender = direct_owner
    direct_vm.value = 1000
    escrow.fund_bounty()
    direct_vm.value = 0

    with direct_vm.expect_revert("Creator cannot submit to their own bounty"):
        escrow.submit_pr("https://github.com/acme/repo/pull/99")


def test_double_submission_is_blocked(direct_vm, direct_deploy, direct_owner, direct_alice, direct_bob):
    escrow = _deploy_escrow_for_unit(direct_vm, direct_deploy, direct_owner)
    direct_vm.sender = direct_owner
    direct_vm.value = 1000
    escrow.fund_bounty()
    direct_vm.value = 0

    direct_vm.sender = direct_alice
    escrow.submit_pr("https://github.com/acme/repo/pull/1")

    with direct_vm.prank(direct_bob):
        with direct_vm.expect_revert("Bounty is not open for submissions"):
            escrow.submit_pr("https://github.com/acme/repo/pull/2")


def test_dead_pr_url_escalates(direct_vm, direct_deploy, direct_owner, direct_alice):
    escrow = _deploy_escrow_for_unit(direct_vm, direct_deploy, direct_owner)
    direct_vm.sender = direct_owner
    direct_vm.value = 1000
    escrow.fund_bounty()
    direct_vm.value = 0

    direct_vm.sender = direct_alice
    escrow.submit_pr("https://github.com/acme/repo/pull/404")

    direct_vm.mock_web(r".*/issues/1", {"status": 200, "body": "Issue still exists"})
    direct_vm.mock_web(r".*/pull/404$", {"status": 404, "body": "Not found"})
    direct_vm.mock_llm(
        r"(?s).*Issue still exists.*Not found.*",
        json.dumps(
            {
                "verdict": "NEEDS_HUMAN",
                "scores": {
                    "correctness": 0,
                    "security": 0,
                    "code_quality": 0,
                    "scope": 0,
                },
                "total_score": 0,
                "reasoning": "The PR page could not be validated, so a human should inspect the submission.",
                "red_flags": ["PR URL unavailable"],
                "confidence": 0,
            }
        ),
    )

    escrow.evaluate()

    assert escrow.get_status() == "ESCALATED"
    assert "NEEDS_HUMAN" in escrow.get_ai_verdict()


def test_private_repo_escalates(direct_vm, direct_deploy, direct_owner, direct_alice):
    escrow = _deploy_escrow_for_unit(direct_vm, direct_deploy, direct_owner)
    direct_vm.sender = direct_owner
    direct_vm.value = 1000
    escrow.fund_bounty()
    direct_vm.value = 0

    direct_vm.sender = direct_alice
    escrow.submit_pr("https://github.com/acme/private/pull/8")

    direct_vm.mock_web(r".*/issues/1", {"status": 403, "body": "Private repository"})
    direct_vm.mock_web(r".*/pull/8$", {"status": 403, "body": "Private repository"})
    direct_vm.mock_llm(
        r".*Private repository.*",
        json.dumps(
            {
                "verdict": "NEEDS_HUMAN",
                "scores": {
                    "correctness": 0,
                    "security": 0,
                    "code_quality": 0,
                    "scope": 0,
                },
                "total_score": 0,
                "reasoning": "The repository content is private, so the AI jury cannot inspect the evidence safely.",
                "red_flags": ["Repository inaccessible"],
                "confidence": 0,
            }
        ),
    )

    escrow.evaluate()

    assert escrow.get_status() == "ESCALATED"


def test_appeal_requires_bond_and_can_reapprove(direct_vm, direct_deploy, direct_owner, direct_alice):
    escrow = _deploy_escrow_for_unit(direct_vm, direct_deploy, direct_owner)
    direct_vm.sender = direct_owner
    direct_vm.value = 1000
    escrow.fund_bounty()
    direct_vm.value = 0

    direct_vm.sender = direct_alice
    escrow.submit_pr("https://github.com/acme/repo/pull/55")

    direct_vm.mock_web(r".*/issues/1", {"status": 200, "body": "Issue: bug in auth flow"})
    direct_vm.mock_web(r".*/pull/55$", {"status": 200, "body": "PR changes auth flow"})
    direct_vm.mock_web(r".*/pull/55/files", {"status": 200, "body": "auth.ts tests.ts"})
    direct_vm.mock_llm(
        r".*senior code reviewer evaluating a bug bounty submission.*",
        json.dumps(
            {
                "verdict": "REJECTED",
                "scores": {
                    "correctness": 12,
                    "security": 21,
                    "code_quality": 18,
                    "scope": 19,
                },
                "total_score": 70,
                "reasoning": "The bug fix is incomplete because one auth branch remains vulnerable.",
                "red_flags": ["missing edge case"],
                "confidence": 74,
            }
        ),
    )
    escrow.evaluate()
    assert escrow.get_status() == "REJECTED"

    direct_vm.clear_mocks()
    direct_vm.mock_web(r".*/issues/1", {"status": 200, "body": "Issue: bug in auth flow"})
    direct_vm.mock_web(r".*/pull/55$", {"status": 200, "body": "PR changes auth flow and closes edge case"})
    direct_vm.mock_web(r".*/pull/55/files", {"status": 200, "body": "auth.ts tests.ts"})
    direct_vm.mock_llm(
        r".*EXTRA STRICT PRINCIPLE.*",
        json.dumps(
            {
                "verdict": "APPROVED",
                "scores": {
                    "correctness": 23,
                    "security": 23,
                    "code_quality": 22,
                    "scope": 23,
                },
                "total_score": 91,
                "reasoning": "The appeal evidence shows the vulnerable branch is closed and tests now cover the path.",
                "red_flags": [],
                "confidence": 88,
            }
        ),
    )
    direct_vm.value = 100
    escrow.appeal("Added the missing edge-case fix")
    direct_vm.value = 0

    assert escrow.get_status() == "APPROVED"


def test_refund_creator_after_deadline_with_no_submission(direct_vm, direct_deploy, direct_owner):
    escrow = _deploy_escrow_for_unit(direct_vm, direct_deploy, direct_owner)
    direct_vm.sender = direct_owner
    direct_vm.value = 1000
    escrow.fund_bounty()
    direct_vm.value = 0

    direct_vm.warp("2035-01-01T00:00:00Z")
    escrow.refund_creator()

    assert escrow.get_status() == "REFUNDED"
