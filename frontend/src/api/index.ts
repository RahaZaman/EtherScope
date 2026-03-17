const BASE = "/api";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data as T;
}

export interface BalanceResponse {
  address: string;
  balance: string;
}

export interface TokenBalance {
  contractAddress: string;
  tokenBalance: string;
}

export interface TokenBalanceResponse {
  address: string;
  tokenBalances: TokenBalance[];
}

export interface ValidationResponse {
  address: string;
  valid: boolean;
  checksum?: string;
}

export interface WalletResponse {
  address: string;
  privateKey: string;
}

export interface HDWalletResponse extends WalletResponse {
  mnemonic: string;
  derivationPath: string;
}

export interface BlockResponse {
  number: string;
  hash: string;
  parentHash: string;
  timestamp: number;
  gasUsed: number;
  gasLimit: number;
  transactions: string[];
  txCount: number;
}

export interface TxResponse {
  hash: string;
  from: string;
  to: string;
  value: string;
  gas: number;
  gasPrice: string;
  nonce: number;
  isPending: boolean;
}

export interface SendTxResponse {
  txHash: string;
  from: string;
}

export interface FaucetInfoResponse {
  configured: boolean;
  address?: string;
  balance?: string;
}

export const api = {
  getBalance: (address: string) =>
    request<BalanceResponse>(`/balance/${address}`),

  getTokenBalance: (address: string) =>
    request<TokenBalanceResponse>(`/token-balance/${address}`),

  validateAddress: (address: string) =>
    request<ValidationResponse>(`/validate/${address}`),

  generateWallet: () => request<WalletResponse>("/wallet/generate"),

  generateHDWallet: () => request<HDWalletResponse>("/wallet/hd"),

  getBlock: (number: string) => request<BlockResponse>(`/block/${number}`),

  getTransaction: (hash: string) => request<TxResponse>(`/tx/${hash}`),

  getFaucetInfo: () => request<FaucetInfoResponse>("/faucet-info"),

  sendTransaction: (data: { toAddress: string; amount: string }) =>
    request<SendTxResponse>("/send", {
      method: "POST",
      body: JSON.stringify(data),
    }),
};

export function weiToEth(wei: string): string {
  if (!wei || wei === "0") return "0";
  const padded = wei.padStart(19, "0");
  const intPart = padded.slice(0, padded.length - 18) || "0";
  const decPart = padded.slice(padded.length - 18).replace(/0+$/, "");
  return decPart ? `${intPart}.${decPart}` : intPart;
}

export function shortenHash(hash: string, chars = 6): string {
  return `${hash.slice(0, chars + 2)}...${hash.slice(-chars)}`;
}
