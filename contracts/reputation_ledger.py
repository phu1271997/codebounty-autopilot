# v0.2.16
# { "Depends": "py-genlayer:1jb45aa8ynh2a9c9xn3b7qqh8sm5q93hwfp7jqmwsfhh8jpz09h6" }
from genlayer import *
import json


@gl.contract_interface
class FactoryContract:
    class View:
        def is_registered_escrow(self, escrow: Address) -> bool: ...

    class Write:
        pass


class Contract(gl.Contract):
    owner: Address
    factory_contract: Address
    scores: TreeMap[Address, u256]
    approved_counts: TreeMap[Address, u256]
    rejected_counts: TreeMap[Address, u256]
    total_earned: TreeMap[Address, u256]
    history: TreeMap[Address, DynArray[str]]

    def __init__(self, owner: Address):
        self.owner = self._normalize_address(owner)
        self.factory_contract = Address("0x0000000000000000000000000000000000000000")

    def _normalize_address(self, value) -> Address:
        if hasattr(value, "as_bytes"):
            return value
        if isinstance(value, bytes):
            return Address(value)
        return Address(value)

    def _ensure_history(self, account: Address) -> None:
        account = self._normalize_address(account)
        existing = self.history.get(account)
        if existing is None:
            self.history[account] = DynArray[str]()

    def _require_registered_escrow(self) -> None:
        if self.factory_contract == Address("0x0000000000000000000000000000000000000000"):
            raise gl.vm.UserError("Factory not configured")

        factory = FactoryContract(self.factory_contract)
        if not factory.view().is_registered_escrow(gl.message.sender_address):
            raise gl.vm.UserError("Caller is not a registered escrow")

    @gl.public.write
    def set_factory(self, factory_contract: Address) -> None:
        if gl.message.sender_address != self.owner:
            raise gl.vm.UserError("Only owner can configure factory")
        self.factory_contract = self._normalize_address(factory_contract)

    @gl.public.write
    def record_success(self, contributor: Address, reward_amount: u256) -> None:
        contributor = self._normalize_address(contributor)
        self._require_registered_escrow()
        self._ensure_history(contributor)

        self.scores[contributor] = self.scores.get(contributor, u256(0)) + u256(25)
        self.approved_counts[contributor] = self.approved_counts.get(contributor, u256(0)) + u256(1)
        self.total_earned[contributor] = self.total_earned.get(contributor, u256(0)) + reward_amount
        self.history[contributor].append(
            json.dumps(
                {
                    "event": "success",
                    "escrow": str(gl.message.sender_address),
                    "reward_amount": str(reward_amount),
                }
            )
        )

    @gl.public.write
    def record_failure(self, contributor: Address) -> None:
        contributor = self._normalize_address(contributor)
        self._require_registered_escrow()
        self._ensure_history(contributor)

        current_score = self.scores.get(contributor, u256(0))
        penalty = u256(5)
        self.scores[contributor] = current_score - penalty if current_score > penalty else u256(0)
        self.rejected_counts[contributor] = self.rejected_counts.get(contributor, u256(0)) + u256(1)
        self.history[contributor].append(
            json.dumps(
                {
                    "event": "failure",
                    "escrow": str(gl.message.sender_address),
                }
            )
        )

    @gl.public.view
    def get_reputation(self, account: Address) -> u256:
        account = self._normalize_address(account)
        return self.scores.get(account, u256(0))

    @gl.public.view
    def get_total_earned(self, account: Address) -> u256:
        account = self._normalize_address(account)
        return self.total_earned.get(account, u256(0))

    @gl.public.view
    def get_approved_count(self, account: Address) -> u256:
        account = self._normalize_address(account)
        return self.approved_counts.get(account, u256(0))

    @gl.public.view
    def get_rejected_count(self, account: Address) -> u256:
        account = self._normalize_address(account)
        return self.rejected_counts.get(account, u256(0))

    @gl.public.view
    def get_history_json(self, account: Address) -> str:
        account = self._normalize_address(account)
        entries = self.history.get(account)
        if entries is None:
            return "[]"

        out = "["
        i = 0
        while i < len(entries):
            if i > 0:
                out = out + ","
            out = out + entries[i]
            i += 1
        out = out + "]"
        return out
