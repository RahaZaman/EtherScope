import {
  Hexagon,
  Search,
  Wallet,
  Droplets,
  Radio,
} from "lucide-react";
import AddressInspector from "./components/AddressInspector";
import SendETH from "./components/SendETH";
import WalletGenerator from "./components/WalletGenerator";
import LiveChainFeed from "./components/LiveChainFeed";

const sections = [
  { icon: Search, label: "Address Inspector", id: "inspector" },
  { icon: Wallet, label: "Wallet Generator", id: "wallet" },
  { icon: Droplets, label: "Faucet", id: "send" },
  { icon: Radio, label: "Live Feed", id: "feed" },
];

export default function App() {
  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-white/[0.06] bg-[#0c1425]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between px-6 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-cyan-400">
              <Hexagon className="h-5 w-5 text-white" strokeWidth={2} />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-white">
                EtherScope
              </h1>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-blue-400/80">
                Sepolia Testnet
              </p>
            </div>
          </div>

          <nav className="hidden items-center gap-1 md:flex">
            {sections.map(({ icon: Icon, label, id }) => (
              <button
                key={id}
                onClick={() => scrollTo(id)}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-400 transition-colors hover:bg-white/[0.05] hover:text-slate-200"
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-1.5">
            <div className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
            <span className="text-[11px] font-medium text-emerald-400">
              Connected
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] px-6 py-8">
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="space-y-6 xl:col-span-7">
            <section id="inspector">
              <AddressInspector />
            </section>
            <section id="wallet">
              <WalletGenerator />
            </section>
            <section id="send">
              <SendETH />
            </section>
          </div>

          <div className="xl:col-span-5" id="feed">
            <div className="xl:sticky xl:top-20">
              <LiveChainFeed />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
