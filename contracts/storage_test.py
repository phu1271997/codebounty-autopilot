# v0.2.16
# { "Depends": "py-genlayer:1jb45aa8ynh2a9c9xn3b7qqh8sm5q93hwfp7jqmwsfhh8jpz09h6" }
from genlayer import *


class Contract(gl.Contract):
    owner: Address
    label: str

    def __init__(self, owner: Address, label: str):
        self.owner = owner
        self.label = label

    @gl.public.view
    def get_label(self) -> str:
        return self.label

