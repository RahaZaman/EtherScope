import { useState, useEffect } from "react";
import {
  Droplets,
  Loader2,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { api, weiToEth, type FaucetInfoResponse } from "../api";

type TxStatus = "idle" | "signing" | "broadcasting" | "confirmed" | "error";

export default function SendETH() {
  const [toAddress, setToAddress] = useState("");
  const [amount, setAmount] = useState("0.01");
  const [status, setStatus] = useState<TxStatus>("idle");
  const [txHash, setTxHash] = useState("");
  const [error, setError] = useState("");
  const [faucetInfo, setFaucetInfo] = useState<FaucetInfoResponse | null>(null);

  useEffect(() => {
    api.getFaucetInfo().then(setFaucetInfo).catch(() => {});
  }, []);

  const handleSend = async () => {
    if (!toAddress || !amount) return;

    setError("");
    setTxHash("");

    try {
      setStatus("signing");
      await new Promise((r) => setTimeout(r, 400));

      setStatus("broadcasting");
      const result = await api.sendTransaction({ toAddress, amount });

      setTxHash(result.txHash);
      setStatus("confirmed");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Transaction failed");
      setStatus("error");
    }
  };

  const reset = () => {
    setStatus("idle");
    setTxHash("");
    setError("");
  };

  const faucetConfigured = faucetInfo?.configured ?? false;

  return (
    <div className="card">
      <div className="mb-5">
        <div className="flex items-center gap-2">
          <Droplets className="h-5 w-5 text-blue-400" />
          <h2 className="section-title">Faucet</h2>
        </div>
        <p className="section-desc">
          Request Sepolia testnet ETH sent to your wallet
        </p>
      </div>

      {faucetInfo && faucetConfigured && (
        <div className="mb-4 rounded-lg bg-white/[0.03] px-4 py-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">Faucet wallet</span>
            <code className="font-mono text-slate-400">
              {faucetInfo.address?.slice(0, 8)}...{faucetInfo.address?.slice(-6)}
            </code>
          </div>
          {faucetInfo.balance && (
            <div className="mt-1 flex items-center justify-between text-xs">
              <span className="text-slate-500">Balance</span>
              <span className="font-mono text-slate-300">
                {weiToEth(faucetInfo.balance)} ETH
              </span>
            </div>
          )}
        </div>
      )}

      {faucetInfo && !faucetConfigured && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-amber-500/15 bg-amber-500/5 px-4 py-3">
          <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-amber-400" />
          <div className="text-xs text-amber-300/80">
            <p className="font-medium">Faucet wallet not configured</p>
            <p className="mt-1">
              Set <code className="font-mono">FAUCET_PRIVATE_KEY</code> in your{" "}
              <code className="font-mono">.env</code> file and restart the
              backend.
            </p>
          </div>
        </div>
      )}

      <div className="space-y-4">
        <div>
          <label className="label">Your Wallet Address</label>
          <input
            type="text"
            value={toAddress}
            onChange={(e) => setToAddress(e.target.value)}
            placeholder="0x..."
            className="input-field"
          />
        </div>

        <div>
          <label className="label">Amount (ETH)</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.01"
              className="input-field flex-1"
            />
            <div className="flex gap-1">
              {["0.01", "0.05", "0.1"].map((preset) => (
                <button
                  key={preset}
                  onClick={() => setAmount(preset)}
                  className={`rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                    amount === preset
                      ? "bg-blue-500/15 text-blue-400"
                      : "bg-white/[0.03] text-slate-500 hover:text-slate-300"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </div>

        <button
          onClick={handleSend}
          disabled={
            !faucetConfigured ||
            status === "signing" ||
            status === "broadcasting" ||
            !toAddress ||
            !amount
          }
          className="btn-primary flex w-full items-center justify-center gap-2"
        >
          {status === "signing" || status === "broadcasting" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Droplets className="h-4 w-4" />
          )}
          Request ETH
        </button>

        <div className="flex items-center justify-center gap-2 rounded-lg bg-white/[0.02] py-3 text-[11px]">
          <Step label="Idle" active={status === "idle"} done={status !== "idle"} />
          <Arrow />
          <Step
            label="Signing"
            active={status === "signing"}
            done={["broadcasting", "confirmed"].includes(status)}
          />
          <Arrow />
          <Step
            label="Broadcasting"
            active={status === "broadcasting"}
            done={status === "confirmed"}
          />
          <Arrow />
          <Step label="Confirmed" active={status === "confirmed"} done={false} />
        </div>

        {status === "confirmed" && (
          <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              <span className="text-sm font-medium text-emerald-300">
                ETH sent successfully
              </span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <code className="font-mono text-[11px] text-slate-400 break-all">
                {txHash}
              </code>
              <a
                href={`https://sepolia.etherscan.io/tx/${txHash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-400 transition-colors hover:text-blue-300"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
            <button onClick={reset} className="btn-secondary mt-3 text-xs">
              Request more
            </button>
          </div>
        )}
        {status === "error" && (
          <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-3">
            <p className="text-sm text-red-300">{error}</p>
            <button onClick={reset} className="btn-secondary mt-2 text-xs">
              Try again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function Step({
  label,
  active,
  done,
}: {
  label: string;
  active: boolean;
  done: boolean;
}) {
  return (
    <span
      className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
        active
          ? "bg-blue-500/15 text-blue-400"
          : done
            ? "bg-emerald-500/10 text-emerald-400"
            : "bg-white/[0.03] text-slate-500"
      }`}
    >
      {label}
    </span>
  );
}

function Arrow() {
  return <span className="text-slate-600">&rarr;</span>;
}
