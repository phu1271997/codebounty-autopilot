import { Link, NavLink } from "react-router-dom";
import { Scale, Wallet } from "lucide-react";
import type { PropsWithChildren } from "react";
import { useGenLayer } from "@/hooks/useGenLayer";
import { shortenAddress } from "@/lib/format";

const navItems = [
  { to: "/", label: "Marketplace" },
  { to: "/create", label: "Create Bounty" },
  { to: "/dashboard", label: "Dashboard" },
];

export function AppShell({ children }: PropsWithChildren) {
  const { wallet, connectWallet, networkName } = useGenLayer();

  return (
    <div className="min-h-screen px-4 py-6 md:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="panel mb-6 overflow-hidden">
          <div className="bg-grid bg-[size:22px_22px] px-6 py-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <Link to="/" className="flex items-center gap-3">
                <div className="rounded-2xl bg-ink p-3 text-mist">
                  <Scale className="h-6 w-6" />
                </div>
                <div>
                  <p className="font-display text-2xl text-ink">CodeBounty Autopilot</p>
                  <p className="text-sm uppercase tracking-[0.28em] text-slate/70">GenLayer AI Jury</p>
                </div>
              </Link>

              <nav className="flex flex-wrap items-center gap-2">
                {navItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      [
                        "rounded-full px-4 py-2 text-sm font-semibold transition",
                        isActive ? "bg-ink text-mist" : "bg-white/80 text-slate hover:bg-white",
                      ].join(" ")
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
              </nav>

              <button
                type="button"
                onClick={() => void connectWallet()}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-ember px-5 py-3 text-sm font-semibold text-white transition hover:bg-ink"
              >
                <Wallet className="h-4 w-4" />
                {wallet.isConnecting ? "Connecting..." : shortenAddress(wallet.address)}
              </button>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/5 px-6 py-3 text-sm text-slate/75">
            <span>Network: {networkName}</span>
            <span>{wallet.error ?? "Reads are live even before a wallet connects."}</span>
          </div>
        </header>

        <main>{children}</main>
      </div>
    </div>
  );
}
