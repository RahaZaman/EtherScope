import { useState, useEffect, useRef } from "react";
import {
  Radio,
  ChevronDown,
  ChevronRight,
  X,
  Loader2,
  Wifi,
  WifiOff,
} from "lucide-react";
import { api, type TxResponse, type BlockResponse, shortenHash } from "../api";

export default function LiveChainFeed() {
  const [blocks, setBlocks] = useState<BlockResponse[]>([]);
  const [connected, setConnected] = useState(false);
  const [expandedBlock, setExpandedBlock] = useState<string | null>(null);
  const [txDrawer, setTxDrawer] = useState<TxResponse | null>(null);
  const [txLoading, setTxLoading] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws/blocks`);
    wsRef.current = ws;

    ws.onopen = () => setConnected(true);
    ws.onclose = () => setConnected(false);
    ws.onerror = () => setConnected(false);

    ws.onmessage = (event) => {
      try {
        const block = JSON.parse(event.data) as BlockResponse;
        setBlocks((prev) => [block, ...prev].slice(0, 50));
      } catch {
        // Ignore malformed messages
      }
    };

    return () => {
      ws.close();
    };
  }, []);

  const toggleBlock = (hash: string) => {
    setExpandedBlock((prev) => (prev === hash ? null : hash));
  };

  const viewTx = async (hash: string) => {
    setTxLoading(true);
    try {
      const tx = await api.getTransaction(hash);
      setTxDrawer(tx);
    } catch {
      // Error handling
    } finally {
      setTxLoading(false);
    }
  };

  const weiToGwei = (wei: string) => {
    const n = BigInt(wei);
    return (n / BigInt(1_000_000_000)).toString();
  };

  const formatTimestamp = (ts: number) => {
    return new Date(ts * 1000).toLocaleTimeString();
  };

  return (
    <div className="card p-0 overflow-hidden">
      {/* Feed header */}
      <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-4">
        <div>
          <h2 className="section-title text-base">Live Chain Feed</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Real-time Sepolia blocks
          </p>
        </div>
        <div className="flex items-center gap-2">
          {connected ? (
            <>
              <Wifi className="h-3.5 w-3.5 text-emerald-400" />
              <span className="text-[11px] font-semibold text-emerald-400">
                Live
              </span>
              <div className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
            </>
          ) : (
            <>
              <WifiOff className="h-3.5 w-3.5 text-red-400" />
              <span className="text-[11px] font-semibold text-red-400">
                Offline
              </span>
            </>
          )}
        </div>
      </div>

      {/* Block list */}
      <div className="max-h-[calc(100vh-12rem)] overflow-y-auto">
        {blocks.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 px-5">
            <Radio className="h-10 w-10 text-slate-600" />
            <p className="mt-3 text-sm text-slate-500">
              {connected
                ? "Waiting for new blocks..."
                : "Connecting to WebSocket..."}
            </p>
            {connected && (
              <Loader2 className="mt-2 h-4 w-4 animate-spin text-slate-600" />
            )}
          </div>
        )}

        {blocks.map((block) => (
          <div
            key={block.hash}
            className="border-b border-white/[0.04] last:border-0"
          >
            <button
              onClick={() => toggleBlock(block.hash)}
              className="flex w-full items-center justify-between px-5 py-3.5 text-left transition-colors hover:bg-white/[0.02]"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-500/10">
                  <span className="font-mono text-xs font-bold text-blue-400">
                    #
                  </span>
                </div>
                <div>
                  <span className="font-mono text-sm font-semibold text-white">
                    {block.number}
                  </span>
                  <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500">
                    <span>{formatTimestamp(block.timestamp)}</span>
                    <span className="text-slate-700">&middot;</span>
                    <span>{block.txCount} txs</span>
                    <span className="text-slate-700">&middot;</span>
                    <span>{block.gasUsed.toLocaleString()} gas</span>
                  </div>
                </div>
              </div>
              {expandedBlock === block.hash ? (
                <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
              )}
            </button>

            {expandedBlock === block.hash && (
              <div className="border-t border-white/[0.04] bg-white/[0.01] px-5 py-3">
                <div className="mb-2 grid grid-cols-2 gap-3 text-[11px]">
                  <div>
                    <span className="text-slate-500">Block Hash</span>
                    <p className="mt-0.5 font-mono text-slate-400 break-all">
                      {block.hash}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Gas Used / Limit</span>
                    <p className="mt-0.5 font-mono text-slate-400">
                      {block.gasUsed.toLocaleString()} /{" "}
                      {block.gasLimit.toLocaleString()}
                    </p>
                  </div>
                </div>

                {block.transactions.length > 0 ? (
                  <div>
                    <span className="text-[11px] font-medium text-slate-500">
                      Transactions ({block.transactions.length})
                    </span>
                    <div className="mt-1.5 max-h-36 space-y-1 overflow-y-auto">
                      {block.transactions.map((txHash) => (
                        <button
                          key={txHash}
                          onClick={() => viewTx(txHash)}
                          className="flex w-full items-center rounded bg-[#0a1222] px-2.5 py-1.5 font-mono text-[11px] text-blue-400 transition-colors hover:bg-blue-500/10 hover:text-blue-300"
                        >
                          {shortenHash(txHash, 10)}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500">
                    No transactions in this block.
                  </p>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Transaction Detail Modal */}
      {(txDrawer || txLoading) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => {
              setTxDrawer(null);
              setTxLoading(false);
            }}
          />
          <div className="relative mx-4 w-full max-w-lg rounded-xl border border-white/[0.06] bg-[#111d32] p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                Transaction Detail
              </h3>
              <button
                onClick={() => {
                  setTxDrawer(null);
                  setTxLoading(false);
                }}
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/[0.05] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {txLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-blue-400" />
              </div>
            ) : (
              txDrawer && (
                <div className="space-y-3">
                  <TxField label="Hash" value={txDrawer.hash} />
                  <TxField label="From" value={txDrawer.from} />
                  <TxField
                    label="To"
                    value={txDrawer.to || "Contract Creation"}
                  />
                  <TxField label="Value (wei)" value={txDrawer.value} />
                  <div className="grid grid-cols-2 gap-3">
                    <TxField label="Gas" value={txDrawer.gas.toString()} />
                    <TxField
                      label="Gas Price"
                      value={`${weiToGwei(txDrawer.gasPrice)} Gwei`}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <TxField label="Nonce" value={txDrawer.nonce.toString()} />
                    <TxField
                      label="Status"
                      value={txDrawer.isPending ? "Pending" : "Confirmed"}
                    />
                  </div>
                  <a
                    href={`https://sepolia.etherscan.io/tx/${txDrawer.hash}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-primary mt-2 block w-full text-center"
                  >
                    View on Etherscan
                  </a>
                </div>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function TxField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </span>
      <p className="mt-0.5 rounded-lg bg-[#0a1222] px-3 py-2 font-mono text-[11px] text-slate-300 break-all">
        {value}
      </p>
    </div>
  );
}
