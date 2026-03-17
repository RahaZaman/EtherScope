package handlers

import (
	"crypto/ecdsa"
	"encoding/json"
	"log"
	"math/big"
	"sync"
	"time"

	"github.com/ethereum/go-ethereum/common"
	"github.com/ethereum/go-ethereum/crypto"
	"github.com/gorilla/websocket"

	"eth-faucet-explorer/client"
)

type Handler struct {
	client     *client.EthereumClient
	blockFeed  *blockFeed
	faucetKey  *ecdsa.PrivateKey
	faucetAddr common.Address
}

type blockFeed struct {
	clients      map[*websocket.Conn]bool
	recentBlocks [][]byte
	mu           sync.Mutex
}

func NewHandler(c *client.EthereumClient, faucetKeyHex string) *Handler {
	h := &Handler{
		client: c,
		blockFeed: &blockFeed{
			clients:      make(map[*websocket.Conn]bool),
			recentBlocks: make([][]byte, 0, 15),
		},
	}

	if faucetKeyHex != "" {
		key, err := crypto.HexToECDSA(faucetKeyHex)
		if err != nil {
			log.Printf("Warning: invalid FAUCET_PRIVATE_KEY, send endpoint disabled: %v", err)
		} else {
			h.faucetKey = key
			h.faucetAddr = crypto.PubkeyToAddress(key.PublicKey)
			log.Printf("Faucet wallet loaded: %s", h.faucetAddr.Hex())
		}
	} else {
		log.Println("Warning: FAUCET_PRIVATE_KEY not set, send endpoint disabled")
	}

	go h.subscribeNewBlocks()
	return h
}

func (h *Handler) subscribeNewBlocks() {
	h.seedRecentBlocks()

	for {
		if err := h.runSubscription(); err != nil {
			log.Printf("Block subscription ended: %v", err)
		}
		log.Println("Reconnecting block subscription in 5s...")
		time.Sleep(5 * time.Second)
	}
}

func (h *Handler) runSubscription() error {
	headers, sub, err := h.client.SubscribeNewHead()
	if err != nil {
		return err
	}

	log.Println("Subscribed to new block headers")

	for {
		select {
		case err := <-sub.Err():
			return err
		case header := <-headers:
			h.processBlock(header.Number)
		}
	}
}

func (h *Handler) seedRecentBlocks() {
	latest, err := h.client.GetBlockByNumber(nil)
	if err != nil {
		log.Printf("Failed to seed recent blocks: %v", err)
		return
	}

	latestNum := latest.Number().Int64()
	start := latestNum - 9
	if start < 0 {
		start = 0
	}

	for i := start; i <= latestNum; i++ {
		h.processBlock(big.NewInt(i))
	}

	log.Printf("Seeded block cache with blocks %d-%d", start, latestNum)
}

func (h *Handler) processBlock(number *big.Int) {
	block, err := h.client.GetBlockByNumber(number)
	if err != nil {
		log.Printf("Failed to fetch block %s: %v", number.String(), err)
		return
	}

	txHashes := make([]string, 0, len(block.Transactions()))
	for _, tx := range block.Transactions() {
		txHashes = append(txHashes, tx.Hash().Hex())
	}

	blockData := map[string]interface{}{
		"number":       block.Number().String(),
		"hash":         block.Hash().Hex(),
		"parentHash":   block.ParentHash().Hex(),
		"timestamp":    block.Time(),
		"gasUsed":      block.GasUsed(),
		"gasLimit":     block.GasLimit(),
		"transactions": txHashes,
		"txCount":      len(txHashes),
	}

	data, err := json.Marshal(blockData)
	if err != nil {
		log.Printf("Failed to marshal block data: %v", err)
		return
	}

	h.blockFeed.mu.Lock()
	h.blockFeed.recentBlocks = append(h.blockFeed.recentBlocks, data)
	if len(h.blockFeed.recentBlocks) > 15 {
		h.blockFeed.recentBlocks = h.blockFeed.recentBlocks[len(h.blockFeed.recentBlocks)-15:]
	}
	h.blockFeed.mu.Unlock()

	h.broadcastBlock(data)
}

func (h *Handler) broadcastBlock(data []byte) {
	h.blockFeed.mu.Lock()
	defer h.blockFeed.mu.Unlock()

	for conn := range h.blockFeed.clients {
		if err := conn.WriteMessage(websocket.TextMessage, data); err != nil {
			log.Printf("Failed to send to WebSocket client: %v", err)
			conn.Close()
			delete(h.blockFeed.clients, conn)
		}
	}
}
