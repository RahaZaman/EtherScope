# EtherScope

**A full-stack Ethereum blockchain explorer, wallet toolkit, and testnet faucet** built with Go and React, connected to the Sepolia testnet through Alchemy's node infrastructure.

EtherScope provides real-time block monitoring via WebSockets, on-chain address inspection, cryptographic wallet generation (random ECDSA and BIP-39 HD wallets), and a server-side faucet for dispensing testnet ETH — all served from a single-page dashboard.

---

## System Design & Architecture

### High-Level Overview

```
┌──────────────────────────────┐         ┌───────────────────────────────┐         ┌────────────────────────┐
│                              │  HTTP   │                               │  HTTPS  │                        │
│     React + Vite Frontend    │◄───────►│       Go (Gin) Backend        │◄───────►│   Alchemy / Geth       │
│     TypeScript + Tailwind    │         │                               │         │   Sepolia Testnet      │
│                              │  WS     │   REST API + WebSocket        │  WSS    │                        │
│     Port :5173 (dev)         │◄───────►│   Port :8080                  │◄───────►│   JSON-RPC + Sub       │
└──────────────────────────────┘         └───────────────────────────────┘         └────────────────────────┘
         Browser                                  Server                              Ethereum Network
```

### Dual-Connection Model

The backend maintains **two persistent connections** to Alchemy's Sepolia node:

| Connection | Protocol | Purpose |
|---|---|---|
| **HTTPS** | `ethclient.Dial(httpsURL)` | All standard JSON-RPC calls — balance lookups, block/tx queries, gas estimation, nonce retrieval, and transaction broadcasting |
| **WSS** | `ethclient.Dial(wssURL)` | Real-time `SubscribeNewHead()` subscription that pushes new block headers the moment they're mined |

### Data Flow

```
  Alchemy WSS ──► SubscribeNewHead() ──► block header arrives
                                              │
                                              ▼
                                     GetBlockByNumber(header.Number)
                                              │
                                              ▼
                                     Marshal block JSON ──► cache in recentBlocks[]
                                              │
                                              ▼
                                     broadcastBlock() ──► push to all WebSocket clients
```

1. The WSS connection fires `SubscribeNewHead()` on startup. Each new header triggers a full block fetch over HTTPS.
2. The fetched block is serialized to JSON, appended to a rolling cache (last 15 blocks), and broadcast to every connected WebSocket client.
3. On the frontend, the Vite dev server proxies both `/api/*` and `/ws/*` to the Go backend, so the client and server share a single origin during development.

### Concurrency & Resilience

- **Block subscription** runs in a dedicated goroutine launched at server initialization. If the WSS connection drops, it automatically reconnects after a 5-second backoff.
- **Block cache seeding** — on startup, the server fetches the 10 most recent blocks from the chain and pre-populates the cache, so new WebSocket clients see data immediately instead of waiting for the next mined block (~12s on Sepolia).
- **WebSocket client management** — each browser connection is its own goroutine. A `sync.Mutex`-protected client map ensures safe concurrent broadcast. Disconnected clients are cleaned up automatically.
- **Cached block delivery** — when a new WebSocket client connects, all cached blocks are sent before the client is registered for live broadcasts, preventing race conditions between the cache snapshot and incoming live blocks.

### Faucet Security Model

The faucet private key is stored **server-side only** as an environment variable (`FAUCET_PRIVATE_KEY`). The frontend never handles private keys for sending — it simply submits a recipient address and amount. The backend constructs, signs (EIP-155), and broadcasts the transaction using the pre-loaded faucet wallet. If the key is missing, the endpoint returns HTTP 503 and the UI shows a configuration warning.

---

## Features

### Address Inspector
- Accepts any Ethereum address and validates it via `common.IsHexAddress()` with EIP-55 checksum display
- Fires `client.BalanceAt()` and Alchemy's `alchemy_getTokenBalances` JSON-RPC call in parallel
- Displays ETH balance (both converted ETH and raw wei) with precision-safe string arithmetic (avoids floating-point loss for large wei values)
- Lists all non-zero ERC-20 token holdings for the inspected address

### Wallet Generator
- **Random Wallet** — `crypto.GenerateKey()` produces a secp256k1 private key; `crypto.PubkeyToAddress()` derives the Ethereum address
- **HD Wallet** — generates a 12-word BIP-39 mnemonic (128-bit entropy), derives a seed, then uses BIP-44 path `m/44'/60'/0'/0/0` to produce the keypair
- Copy-to-clipboard on all fields; show/hide toggle for private keys and mnemonics
- Warning banner reminds users that keys displayed on screen should never be used for real funds

### Testnet Faucet
- Server-side faucet wallet — no private keys are ever exposed to the browser
- Preset amount buttons (0.01, 0.05, 0.1 ETH) for quick requests
- Displays faucet wallet address and remaining balance fetched from the chain
- Transaction lifecycle with visual status flow: **Idle → Signing → Broadcasting → Confirmed**
- On success, displays the transaction hash with a direct link to Sepolia Etherscan
- Graceful degradation: if `FAUCET_PRIVATE_KEY` is not set, the UI shows a warning and the button is disabled

### Live Chain Feed
- Persistent WebSocket connection to `/ws/blocks` streams new Sepolia blocks in real time
- On connect, receives up to 15 cached blocks instantly — no blank screen while waiting for the next block
- Each block entry shows: block number, human-readable timestamp, transaction count, gas used
- Click to expand: reveals full block hash, parent hash, gas used/limit ratio, and a scrollable list of transaction hashes
- Click any transaction hash to fetch full details via `/api/tx/:hash` — opens a centered modal with from/to addresses, value, gas, gas price, nonce, and pending status
- Connection status indicator (green pulse = live, red = offline) with automatic WebSocket reconnection

---

## Tech Stack

### Backend

| Technology | Version | Role |
|---|---|---|
| **Go** | 1.25+ | Server language — type safety, goroutines for concurrency, compiled performance |
| **Gin** | 1.12 | HTTP framework — routing, middleware pipeline, JSON serialization, CORS |
| **go-ethereum (Geth)** | 1.17 | Ethereum library — `ethclient`, transaction types, `crypto` for key ops, `common` for address handling |
| **gorilla/websocket** | 1.5 | WebSocket server — real-time block feed to browser clients |
| **go-bip39** | 1.1 | BIP-39 mnemonic generation (128-bit entropy → 12-word phrase) |
| **go-ethereum-hdwallet** | 0.1 | BIP-44 HD key derivation from mnemonic seed |
| **godotenv** | 1.5 | Environment variable loading from `.env` files |

### Frontend

| Technology | Version | Role |
|---|---|---|
| **React** | 18.3 | Component-based UI with hooks for state and lifecycle |
| **TypeScript** | 5.7 | Static typing across the entire frontend codebase |
| **Vite** | 6.0 | Build tool — sub-second HMR, dev proxy to backend, optimized production builds |
| **Tailwind CSS** | 3.4 | Utility-first styling with a custom dark crypto-blue color theme |
| **Lucide React** | 0.468 | Consistent open-source SVG icon library |

### Infrastructure

| Service | Purpose |
|---|---|
| **Alchemy** | Managed Ethereum node — Sepolia RPC (HTTPS) and real-time subscriptions (WSS) |
| **Sepolia Testnet** | Ethereum proof-of-stake test network for safe development and testing |

---

## API Reference

### REST Endpoints

| Method | Endpoint | Description | Response |
|---|---|---|---|
| `GET` | `/api/balance/:address` | ETH balance in wei | `{ address, balance }` |
| `GET` | `/api/token-balance/:address` | All ERC-20 token balances (Alchemy RPC) | `{ address, tokenBalances[] }` |
| `GET` | `/api/validate/:address` | Address format validation + EIP-55 checksum | `{ address, valid, checksum }` |
| `GET` | `/api/wallet/generate` | Generate random ECDSA keypair | `{ address, privateKey }` |
| `GET` | `/api/wallet/hd` | Generate HD wallet with mnemonic | `{ address, privateKey, mnemonic, derivationPath }` |
| `GET` | `/api/block/:number` | Block header + transaction hash list | `{ number, hash, parentHash, timestamp, gasUsed, gasLimit, transactions[], txCount }` |
| `GET` | `/api/tx/:hash` | Full transaction details | `{ hash, from, to, value, gas, gasPrice, nonce, isPending }` |
| `GET` | `/api/faucet-info` | Faucet wallet status, address, and balance | `{ configured, address?, balance? }` |
| `POST` | `/api/send` | Sign and broadcast ETH transfer from faucet | `{ txHash, from }` |

### WebSocket Endpoint

| Protocol | Endpoint | Description |
|---|---|---|
| `WS` | `/ws/blocks` | Streams new Sepolia blocks in real time. Sends cached blocks on connect, then live blocks as they are mined. |

### POST `/api/send` — Request Body

```json
{
  "toAddress": "0x...",
  "amount": "0.01"
}
```

The faucet wallet (configured via `FAUCET_PRIVATE_KEY`) signs and sends the transaction server-side. No private key is required from the client.

---

## Project Structure

```
EtherScope/
├── .env                              # API keys + faucet key (not committed)
├── .gitignore
├── README.md
│
├── backend/
│   ├── go.mod                        # Go module definition and dependencies
│   ├── go.sum
│   ├── main.go                       # Entry point — Gin router, CORS, route registration
│   │
│   ├── client/
│   │   └── ethereum.go               # Dual ethclient wrapper (HTTPS + WSS), Alchemy token RPC
│   │
│   └── handlers/
│       ├── handler.go                # Handler struct, faucet key init, block subscription + cache
│       ├── balance.go                # GET /balance, GET /token-balance
│       ├── validate.go               # GET /validate
│       ├── wallet.go                 # GET /wallet/generate, GET /wallet/hd
│       ├── transaction.go            # GET /block, GET /tx, GET /faucet-info, POST /send
│       └── websocket.go              # WebSocket upgrade, cached block delivery, client lifecycle
│
└── frontend/
    ├── package.json
    ├── vite.config.ts                # Dev proxy (/api → :8080, /ws → :8080)
    ├── tailwind.config.js            # Custom crypto-blue color theme
    ├── tsconfig.json
    ├── index.html
    │
    └── src/
        ├── main.tsx                  # React entry point
        ├── App.tsx                   # Single-page dashboard — sticky header, 12-col grid layout
        ├── index.css                 # Global styles, Tailwind layers, custom scrollbar
        │
        ├── api/
        │   └── index.ts              # Typed API client, wei-to-ETH conversion, hash formatting
        │
        └── components/
            ├── AddressInspector.tsx   # Balance + token lookup + validation UI
            ├── WalletGenerator.tsx    # Random + HD wallet generation with copy/show controls
            ├── SendETH.tsx            # Faucet form — preset amounts, status flow, Etherscan link
            └── LiveChainFeed.tsx      # WebSocket block stream, expandable blocks, tx detail modal
```

---

## Getting Started

### Prerequisites

| Requirement | Version | Link |
|---|---|---|
| Go | 1.21+ | [go.dev/dl](https://go.dev/dl/) |
| Node.js | 18+ | [nodejs.org](https://nodejs.org/) |
| Alchemy account | — | [alchemy.com](https://www.alchemy.com/) (free tier works) |

### Step 1 — Clone and configure environment

```bash
git clone https://github.com/<your-username>/EtherScope.git
cd EtherScope
```

Create or edit the `.env` file in the project root:

```env
# Alchemy API keys (create a free Sepolia app at alchemy.com)
ALCHEMY_HTTPS_URL=https://eth-sepolia.g.alchemy.com/v2/YOUR_API_KEY
ALCHEMY_WSS_URL=wss://eth-sepolia.g.alchemy.com/v2/YOUR_API_KEY

# Faucet wallet private key (optional — without this, the faucet UI is disabled)
FAUCET_PRIVATE_KEY=

# Server port
PORT=8080
```

> **Faucet setup (optional):** Generate a wallet using the app, fund it with free Sepolia ETH from [sepoliafaucet.com](https://sepoliafaucet.com), then paste the private key (without `0x` prefix) into `FAUCET_PRIVATE_KEY` and restart the backend.

### Step 2 — Start the backend

```bash
cd backend
go mod tidy
go run main.go
```

You should see:
```
Seeded block cache with blocks XXXXXXX-XXXXXXX
Subscribed to new block headers
Server starting on :8080
```

### Step 3 — Start the frontend

```bash
cd frontend
npm install
npm run dev
```

### Step 4 — Open the app

Navigate to [http://localhost:5173](http://localhost:5173). The Vite dev server automatically proxies all `/api/*` and `/ws/*` requests to the Go backend on port 8080.

You should see the dashboard with the Live Chain Feed already populated with recent blocks.

---

## How It Works — Under the Hood

### Wei-to-ETH Conversion
ETH balances are returned from the chain as raw **wei** strings (1 ETH = 10^18 wei). The frontend uses **pure string arithmetic** to split the wei string at the 18th digit from the right, avoiding JavaScript floating-point precision loss that would corrupt balances larger than `Number.MAX_SAFE_INTEGER`.

### Transaction Signing (Faucet)
When a user requests testnet ETH, the backend:
1. Retrieves the pending nonce for the faucet address (`PendingNonceAt`)
2. Fetches the current gas price suggestion (`SuggestGasPrice`)
3. Constructs a `LegacyTx` with a 21,000 gas limit (standard ETH transfer)
4. Signs with `EIP-155` replay protection using the faucet's private key
5. Broadcasts via `SendTransaction` and returns the tx hash

### HD Wallet Derivation
The HD wallet flow follows the BIP-39 → BIP-44 standard:
1. Generate 128 bits of cryptographic entropy
2. Encode as a 12-word mnemonic phrase (BIP-39 wordlist)
3. Derive a 512-bit seed from the mnemonic
4. Walk the BIP-44 derivation path `m/44'/60'/0'/0/0` (Ethereum standard)
5. Extract the secp256k1 private key and derive the public address

---
