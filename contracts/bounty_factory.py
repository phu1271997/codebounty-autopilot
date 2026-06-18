# v0.2.16
# { "Depends": "py-genlayer:1jb45aa8ynh2a9c9xn3b7qqh8sm5q93hwfp7jqmwsfhh8jpz09h6" }
from genlayer import *
from datetime import datetime, timezone


@gl.contract_interface
class BountyEscrowView:
    class View:
        def get_status(self) -> str: ...

    class Write:
        def fund_bounty(self) -> None: ...


class Contract(gl.Contract):
    owner: Address
    reputation_contract: Address
    escrow_code: str
    next_bounty_id: u256
    bounties: TreeMap[u256, Address]
    registered_escrows: TreeMap[Address, bool]
    submitted_by: TreeMap[u256, Address]

    def __init__(self, owner: Address, reputation_contract: Address, escrow_code: str):
        self.owner = self._normalize_address(owner)
        self.reputation_contract = self._normalize_address(reputation_contract)
        self.escrow_code = escrow_code
        self.next_bounty_id = u256(0)

    def _now_ts(self) -> u256:
        return u256(int(datetime.now(timezone.utc).timestamp()))

    def _normalize_address(self, value) -> Address:
        if hasattr(value, "as_bytes"):
            return value
        if isinstance(value, bytes):
            return Address(value)
        return Address(value)

    @gl.public.write.payable
    def create_bounty(
        self,
        repo_url: str,
        issue_url: str,
        reward_amount: u256,
        rubric: str,
        deadline_ts: u256,
    ) -> Address:
        if reward_amount == u256(0):
            raise gl.vm.UserError("Reward must be greater than zero")
        if gl.message.value != reward_amount:
            raise gl.vm.UserError("Sent value must exactly match reward amount")
        if repo_url == "":
            raise gl.vm.UserError("Repository URL is required")
        if issue_url == "":
            raise gl.vm.UserError("Issue URL is required")
        if rubric == "":
            raise gl.vm.UserError("Review rubric is required")
        if deadline_ts <= self._now_ts():
            raise gl.vm.UserError("Deadline must be in the future")

        bounty_id = self.next_bounty_id
        child_address = gl.deploy_contract(
            code=self.escrow_code.encode("utf-8"),
            args=[
                bounty_id,
                gl.message.sender_address,
                repo_url,
                issue_url,
                reward_amount,
                rubric,
                deadline_ts,
                self.reputation_contract,
                gl.message.contract_address,
            ],
            salt_nonce=bounty_id + u256(1),
            on="finalized",
        )

        self.bounties[bounty_id] = child_address
        self.registered_escrows[child_address] = True
        self.submitted_by[bounty_id] = Address("0x0000000000000000000000000000000000000000")
        self.next_bounty_id = self.next_bounty_id + u256(1)

        BountyEscrowView(child_address).emit(value=reward_amount, on="finalized").fund_bounty()
        return child_address

    @gl.public.write
    def register_submission(self, bounty_id: u256, submitter: Address) -> None:
        submitter = self._normalize_address(submitter)
        if not self.registered_escrows.get(gl.message.sender_address, False):
            raise gl.vm.UserError("Only registered escrows can register submissions")
        if self.bounties.get(bounty_id) != gl.message.sender_address:
            raise gl.vm.UserError("Escrow does not match bounty id")
        self.submitted_by[bounty_id] = submitter

    @gl.public.view
    def get_bounty(self, bounty_id: u256) -> Address:
        bounty = self.bounties.get(bounty_id)
        if bounty is None:
            return Address("0x0000000000000000000000000000000000000000")
        return bounty

    @gl.public.view
    def get_submitter(self, bounty_id: u256) -> Address:
        submitter = self.submitted_by.get(bounty_id)
        if submitter is None:
            return Address("0x0000000000000000000000000000000000000000")
        return submitter

    @gl.public.view
    def get_bounty_count(self) -> u256:
        return self.next_bounty_id

    @gl.public.view
    def is_registered_escrow(self, escrow: Address) -> bool:
        escrow = self._normalize_address(escrow)
        return self.registered_escrows.get(escrow, False)

    @gl.public.view
    def list_all_bounties(self) -> DynArray[u256]:
        items = DynArray[u256]()
        idx = u256(0)
        while idx < self.next_bounty_id:
            items.append(idx)
            idx = idx + u256(1)
        return items

    @gl.public.view
    def list_open_bounties(self) -> DynArray[u256]:
        items = DynArray[u256]()
        idx = u256(0)
        while idx < self.next_bounty_id:
            bounty_address = self.bounties.get(idx)
            if bounty_address is not None:
                status = BountyEscrowView(bounty_address).view().get_status()
                if status == "OPEN":
                    items.append(idx)
            idx = idx + u256(1)
        return items
