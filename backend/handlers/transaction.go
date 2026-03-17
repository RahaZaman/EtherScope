package handlers

import (
	"context"
	"math/big"
	"net/http"
	"strconv"

	"github.com/ethereum/go-ethereum/common"
	"github.com/ethereum/go-ethereum/core/types"
	"github.com/gin-gonic/gin"
)

func (h *Handler) GetBlock(c *gin.Context) {
	numberStr := c.Param("number")
	number, ok := new(big.Int).SetString(numberStr, 10)
	if !ok {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid block number"})
		return
	}

	block, err := h.client.GetBlockByNumber(number)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	txHashes := make([]string, 0, len(block.Transactions()))
	for _, tx := range block.Transactions() {
		txHashes = append(txHashes, tx.Hash().Hex())
	}

	c.JSON(http.StatusOK, gin.H{
		"number":       block.Number().String(),
		"hash":         block.Hash().Hex(),
		"parentHash":   block.ParentHash().Hex(),
		"timestamp":    block.Time(),
		"gasUsed":      block.GasUsed(),
		"gasLimit":     block.GasLimit(),
		"transactions": txHashes,
		"txCount":      len(txHashes),
	})
}

func (h *Handler) GetTransaction(c *gin.Context) {
	hashStr := c.Param("hash")
	txHash := common.HexToHash(hashStr)

	tx, isPending, err := h.client.GetTransactionByHash(txHash)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	chainID, err := h.client.HTTPClient.ChainID(context.Background())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	signer := types.LatestSignerForChainID(chainID)
	from, _ := types.Sender(signer, tx)

	toStr := ""
	if tx.To() != nil {
		toStr = tx.To().Hex()
	}

	c.JSON(http.StatusOK, gin.H{
		"hash":      tx.Hash().Hex(),
		"from":      from.Hex(),
		"to":        toStr,
		"value":     tx.Value().String(),
		"gas":       tx.Gas(),
		"gasPrice":  tx.GasPrice().String(),
		"nonce":     tx.Nonce(),
		"isPending": isPending,
	})
}

func (h *Handler) GetFaucetInfo(c *gin.Context) {
	if h.faucetKey == nil {
		c.JSON(http.StatusOK, gin.H{
			"configured": false,
		})
		return
	}

	balance, err := h.client.GetBalance(h.faucetAddr)
	if err != nil {
		c.JSON(http.StatusOK, gin.H{
			"configured": true,
			"address":    h.faucetAddr.Hex(),
			"balance":    "0",
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"configured": true,
		"address":    h.faucetAddr.Hex(),
		"balance":    balance.String(),
	})
}

type SendTxRequest struct {
	ToAddress string `json:"toAddress" binding:"required"`
	Amount    string `json:"amount" binding:"required"`
}

func (h *Handler) SendTransaction(c *gin.Context) {
	if h.faucetKey == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{
			"error": "Faucet wallet not configured. Set FAUCET_PRIVATE_KEY in .env",
		})
		return
	}

	var req SendTxRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if !common.IsHexAddress(req.ToAddress) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid recipient address"})
		return
	}

	toAddress := common.HexToAddress(req.ToAddress)

	amountFloat, err := strconv.ParseFloat(req.Amount, 64)
	if err != nil || amountFloat <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid amount"})
		return
	}

	amountWei := new(big.Float).Mul(
		big.NewFloat(amountFloat),
		new(big.Float).SetFloat64(1e18),
	)
	amountInt, _ := amountWei.Int(nil)

	nonce, err := h.client.HTTPClient.PendingNonceAt(context.Background(), h.faucetAddr)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get nonce: " + err.Error()})
		return
	}

	gasPrice, err := h.client.HTTPClient.SuggestGasPrice(context.Background())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get gas price: " + err.Error()})
		return
	}

	gasLimit := uint64(21000)
	tx := types.NewTx(&types.LegacyTx{
		Nonce:    nonce,
		GasPrice: gasPrice,
		Gas:      gasLimit,
		To:       &toAddress,
		Value:    amountInt,
	})

	chainID, err := h.client.HTTPClient.ChainID(context.Background())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get chain ID: " + err.Error()})
		return
	}

	signedTx, err := types.SignTx(tx, types.NewEIP155Signer(chainID), h.faucetKey)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to sign transaction: " + err.Error()})
		return
	}

	err = h.client.HTTPClient.SendTransaction(context.Background(), signedTx)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to send transaction: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"txHash": signedTx.Hash().Hex(),
		"from":   h.faucetAddr.Hex(),
	})
}
