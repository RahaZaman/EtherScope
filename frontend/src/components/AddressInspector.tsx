import { useState } from "react";
import { Search, CheckCircle2, XCircle, Loader2, Copy, Check } from "lucide-react";
import {
  api,
  weiToEth,
  type BalanceResponse,
  type TokenBalanceResponse,
  type ValidationResponse,
} from "../api";

export default function AddressInspector() {
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(false);
  const [balance, setBalance] = useState<BalanceResponse | null>(null);
  const [tokens, setTokens] = useState<TokenBalanceResponse | null>(null);
  const [validation, setValidation] = useState<ValidationResponse | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const handleInspect = async () => {
    if (!address.trim()) return;
    setLoading(true);
    setError("");
    setBalance(null);
    setTokens(null);
    setValidation(null);

    try {
      const [balRes, tokenRes, validRes] = await Promise.all([
        api.getBalance(address),
        api.getTokenBalance(address),
        api.validateAddress(address),
      ]);
      setBalance(balRes);
      setTokens(tokenRes);
      setValidation(validRes);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to inspect address"
      );
    } finally {
      setLoading(false);
    }
  };

  const handleBlur = () => {
    if (address.trim().length >= 40) {
      api.validateAddress(address).then(setValidation).catch(() => {});
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const nonZeroTokens =
    tokens?.tokenBalances?.filter(
      (t) => t.tokenBalance !== "0x0" && t.tokenBalance !== "0"
    ) ?? [];

  return (
    <div className="card">
      <div className="mb-5">
        <h2 className="section-title">Address Inspector</h2>
        <p className="section-desc">
          Look up any Ethereum address for balance and token holdings
        </p>
      </div>

      <div className="flex gap-3">
        <div className="relative flex-1">
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            onBlur={handleBlur}
            onKeyDown={(e) => e.key === "Enter" && handleInspect()}
            placeholder="0x..."
            className="input-field pr-10"
          />
          {validation && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2">
              {validation.valid ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              ) : (
                <XCircle className="h-4 w-4 text-red-400" />
              )}
            </div>
          )}
        </div>
        <button
          onClick={handleInspect}
          disabled={loading || !address.trim()}
          className="btn-primary flex items-center gap-2"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Search className="h-4 w-4" />
          )}
          Inspect
        </button>
      </div>

      {error && (
        <div className="mt-4 rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-2.5 text-sm text-red-300">
          {error}
        </div>
      )}

      {validation && (
        <div className="mt-4 rounded-lg bg-white/[0.03] p-4">
          <div className="flex items-center gap-2">
            {validation.valid ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <span className="text-sm text-emerald-300">Valid address</span>
              </>
            ) : (
              <>
                <XCircle className="h-4 w-4 text-red-400" />
                <span className="text-sm text-red-300">Invalid address</span>
              </>
            )}
          </div>
          {validation.checksum && (
            <div className="mt-2 flex items-center gap-2">
              <code className="font-mono text-xs text-slate-400">
                {validation.checksum}
              </code>
              <button
                onClick={() => copyToClipboard(validation.checksum!)}
                className="text-slate-500 transition-colors hover:text-slate-300"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {balance && (
        <div className="mt-4 rounded-lg bg-gradient-to-r from-blue-500/10 to-cyan-500/10 p-4">
          <span className="label">ETH Balance</span>
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-white">
              {weiToEth(balance.balance)}
            </span>
            <span className="text-sm text-slate-500">ETH</span>
          </div>
          <p className="mt-1 font-mono text-[11px] text-slate-500">
            {balance.balance} wei
          </p>
        </div>
      )}

      {nonZeroTokens.length > 0 && (
        <div className="mt-4">
          <span className="label">ERC-20 Tokens</span>
          <div className="mt-2 space-y-1.5">
            {nonZeroTokens.map((token) => (
              <div
                key={token.contractAddress}
                className="flex items-center justify-between rounded-lg bg-white/[0.03] px-3 py-2.5"
              >
                <code className="font-mono text-xs text-slate-400">
                  {token.contractAddress.slice(0, 10)}...
                  {token.contractAddress.slice(-8)}
                </code>
                <span className="font-mono text-sm text-slate-200">
                  {token.tokenBalance}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tokens && nonZeroTokens.length === 0 && balance && (
        <div className="mt-4">
          <span className="label">ERC-20 Tokens</span>
          <p className="mt-1 text-sm text-slate-500">
            No ERC-20 token balances found.
          </p>
        </div>
      )}
    </div>
  );
}
