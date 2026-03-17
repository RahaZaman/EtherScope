import { useState } from "react";
import {
  Wallet,
  Copy,
  Check,
  AlertTriangle,
  Shuffle,
  KeyRound,
  Loader2,
} from "lucide-react";
import { api, type WalletResponse, type HDWalletResponse } from "../api";

interface WalletData extends WalletResponse {
  mnemonic?: string;
  derivationPath?: string;
}

export default function WalletGenerator() {
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const generate = async (hd: boolean) => {
    setLoading(true);
    setWallet(null);
    try {
      if (hd) {
        const res: HDWalletResponse = await api.generateHDWallet();
        setWallet(res);
      } else {
        const res = await api.generateWallet();
        setWallet(res);
      }
    } catch {
      // Error handling
    } finally {
      setLoading(false);
    }
  };

  const copyField = (key: string, value: string) => {
    navigator.clipboard.writeText(value);
    setCopied(key);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div className="card">
      <div className="mb-5">
        <h2 className="section-title">Wallet Generator</h2>
        <p className="section-desc">
          Generate random or HD wallets for testing
        </p>
      </div>

      <div className="mb-4 flex items-start gap-2 rounded-lg border border-amber-500/15 bg-amber-500/5 px-3 py-2.5">
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-amber-400" />
        <p className="text-[11px] leading-relaxed text-amber-300/80">
          Never use a key shown on screen in production. For testing only.
        </p>
      </div>

      <div className="flex gap-3">
        <button
          onClick={() => generate(false)}
          disabled={loading}
          className="btn-primary flex flex-1 items-center justify-center gap-2"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Shuffle className="h-4 w-4" />
          )}
          Random Wallet
        </button>
        <button
          onClick={() => generate(true)}
          disabled={loading}
          className="btn-secondary flex flex-1 items-center justify-center gap-2"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <KeyRound className="h-4 w-4" />
          )}
          HD Wallet
        </button>
      </div>

      {wallet && (
        <div className="mt-5 space-y-3 rounded-lg bg-white/[0.02] p-4">
          <div className="flex items-center gap-2 border-b border-white/[0.06] pb-3">
            <Wallet className="h-4 w-4 text-blue-400" />
            <span className="text-xs font-semibold text-white">
              {wallet.mnemonic ? "HD Wallet" : "Random Wallet"}
            </span>
          </div>

          <WalletField
            label="Address"
            value={wallet.address}
            copied={copied === "address"}
            onCopy={() => copyField("address", wallet.address)}
          />
          <WalletField
            label="Private Key"
            value={wallet.privateKey}
            copied={copied === "privateKey"}
            onCopy={() => copyField("privateKey", wallet.privateKey)}
            sensitive
          />
          {wallet.mnemonic && (
            <WalletField
              label="Mnemonic Phrase"
              value={wallet.mnemonic}
              copied={copied === "mnemonic"}
              onCopy={() => copyField("mnemonic", wallet.mnemonic!)}
              multiline
            />
          )}
          {wallet.derivationPath && (
            <WalletField
              label="Derivation Path"
              value={wallet.derivationPath}
              copied={copied === "path"}
              onCopy={() => copyField("path", wallet.derivationPath!)}
            />
          )}
        </div>
      )}
    </div>
  );
}

function WalletField({
  label,
  value,
  copied,
  onCopy,
  sensitive,
  multiline,
}: {
  label: string;
  value: string;
  copied: boolean;
  onCopy: () => void;
  sensitive?: boolean;
  multiline?: boolean;
}) {
  const [revealed, setRevealed] = useState(!sensitive);

  return (
    <div>
      <span className="label">{label}</span>
      <div className="flex items-start gap-2 rounded-lg bg-[#0a1222] px-3 py-2.5">
        <code
          className={`flex-1 font-mono text-xs break-all ${
            multiline ? "leading-relaxed" : ""
          } ${revealed ? "text-slate-300" : "text-slate-600"}`}
        >
          {revealed ? value : "\u2022".repeat(Math.min(value.length, 40))}
        </code>
        <div className="flex items-center gap-1">
          {sensitive && (
            <button
              onClick={() => setRevealed(!revealed)}
              className="rounded p-0.5 text-[11px] text-slate-500 transition-colors hover:text-slate-300"
            >
              {revealed ? "Hide" : "Show"}
            </button>
          )}
          <button
            onClick={onCopy}
            className="rounded p-0.5 text-slate-500 transition-colors hover:text-slate-300"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
