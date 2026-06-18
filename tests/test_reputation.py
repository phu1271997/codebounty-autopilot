from pathlib import Path
from gltest.direct.sdk_loader import setup_sdk_paths


ROOT = Path(__file__).resolve().parents[1]
CONTRACTS = ROOT / "contracts"
def _deploy_reputation_with_factory(direct_vm, direct_deploy, direct_owner):
    reputation = direct_deploy("contracts/reputation_ledger.py", direct_owner)
    reputation.set_factory(direct_owner)
    return reputation, direct_owner


def test_reputation_defaults_to_zero(direct_vm, direct_deploy, direct_owner, direct_alice):
    reputation = direct_deploy("contracts/reputation_ledger.py", direct_owner)
    assert reputation.get_reputation(direct_alice) == 0
    assert reputation.get_total_earned(direct_alice) == 0


def test_reputation_rejects_unregistered_escrow(direct_vm, direct_deploy, direct_owner, direct_alice):
    reputation = direct_deploy("contracts/reputation_ledger.py", direct_owner)

    with direct_vm.expect_revert("Factory not configured"):
        reputation.record_success(direct_alice, 100)


def test_owner_can_set_factory(direct_vm, direct_deploy, direct_owner):
    reputation, factory = _deploy_reputation_with_factory(direct_vm, direct_deploy, direct_owner)
    assert reputation.factory_contract.as_bytes == factory
