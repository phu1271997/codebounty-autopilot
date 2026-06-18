def _deploy_reputation_with_factory(direct_deploy, direct_owner):
    reputation = direct_deploy("contracts/reputation_ledger.py", direct_owner)
    factory = direct_deploy(
        "contracts/bounty_factory.py",
        direct_owner,
        reputation.address,
        "# placeholder escrow code for authorization tests",
    )
    reputation.set_factory(factory.address)
    return reputation, factory


def test_reputation_defaults_to_zero(direct_deploy, direct_owner, direct_alice):
    reputation = direct_deploy("contracts/reputation_ledger.py", direct_owner)
    assert reputation.get_reputation(direct_alice) == 0
    assert reputation.get_total_earned(direct_alice) == 0


def test_reputation_rejects_unregistered_escrow(direct_vm, direct_deploy, direct_owner, direct_alice):
    reputation = direct_deploy("contracts/reputation_ledger.py", direct_owner)

    with direct_vm.expect_revert("Factory not configured"):
        reputation.record_success(direct_alice, 100)


def test_owner_can_set_factory(direct_deploy, direct_owner):
    reputation, factory = _deploy_reputation_with_factory(direct_deploy, direct_owner)
    assert reputation.factory_contract == factory.address
