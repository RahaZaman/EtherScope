package client

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"math/big"
	"net/http"

	"github.com/ethereum/go-ethereum"
	"github.com/ethereum/go-ethereum/common"
	"github.com/ethereum/go-ethereum/core/types"
	"github.com/ethereum/go-ethereum/ethclient"
)

type EthereumClient struct {
	HTTPClient *ethclient.Client
	WSSClient  *ethclient.Client
	httpURL    string
}

func NewEthereumClient(httpURL, wssURL string) (*EthereumClient, error) {
	httpClient, err := ethclient.Dial(httpURL)
	if err != nil {
		return nil, fmt.Errorf("HTTPS connection failed: %w", err)
	}

	wssClient, err := ethclient.Dial(wssURL)
	if err != nil {
		httpClient.Close()
		return nil, fmt.Errorf("WSS connection failed: %w", err)
	}

	return &EthereumClient{
		HTTPClient: httpClient,
		WSSClient:  wssClient,
		httpURL:    httpURL,
	}, nil
}

func (ec *EthereumClient) Close() {
	ec.HTTPClient.Close()
	ec.WSSClient.Close()
}

func (ec *EthereumClient) GetBalance(address common.Address) (*big.Int, error) {
	return ec.HTTPClient.BalanceAt(context.Background(), address, nil)
}

func (ec *EthereumClient) GetBlockByNumber(number *big.Int) (*types.Block, error) {
	return ec.HTTPClient.BlockByNumber(context.Background(), number)
}

func (ec *EthereumClient) GetTransactionByHash(hash common.Hash) (*types.Transaction, bool, error) {
	return ec.HTTPClient.TransactionByHash(context.Background(), hash)
}

func (ec *EthereumClient) SubscribeNewHead() (chan *types.Header, ethereum.Subscription, error) {
	headers := make(chan *types.Header)
	sub, err := ec.WSSClient.SubscribeNewHead(context.Background(), headers)
	if err != nil {
		return nil, nil, err
	}
	return headers, sub, nil
}

// Token balance types for Alchemy's alchemy_getTokenBalances RPC

type TokenBalanceResult struct {
	Address       string         `json:"address"`
	TokenBalances []TokenBalance `json:"tokenBalances"`
}

type TokenBalance struct {
	ContractAddress string `json:"contractAddress"`
	TokenBalance    string `json:"tokenBalance"`
}

type jsonRPCRequest struct {
	JSONRPC string        `json:"jsonrpc"`
	Method  string        `json:"method"`
	Params  []interface{} `json:"params"`
	ID      int           `json:"id"`
}

type jsonRPCResponse struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      int             `json:"id"`
	Result  json.RawMessage `json:"result"`
	Error   *rpcError       `json:"error,omitempty"`
}

type rpcError struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

func (ec *EthereumClient) GetTokenBalances(address string) (*TokenBalanceResult, error) {
	reqBody := jsonRPCRequest{
		JSONRPC: "2.0",
		Method:  "alchemy_getTokenBalances",
		Params:  []interface{}{address, "erc20"},
		ID:      1,
	}

	body, err := json.Marshal(reqBody)
	if err != nil {
		return nil, fmt.Errorf("failed to marshal request: %w", err)
	}

	resp, err := http.Post(ec.httpURL, "application/json", bytes.NewReader(body))
	if err != nil {
		return nil, fmt.Errorf("RPC request failed: %w", err)
	}
	defer resp.Body.Close()

	var rpcResp jsonRPCResponse
	if err := json.NewDecoder(resp.Body).Decode(&rpcResp); err != nil {
		return nil, fmt.Errorf("failed to decode response: %w", err)
	}

	if rpcResp.Error != nil {
		return nil, fmt.Errorf("RPC error %d: %s", rpcResp.Error.Code, rpcResp.Error.Message)
	}

	var result TokenBalanceResult
	if err := json.Unmarshal(rpcResp.Result, &result); err != nil {
		return nil, fmt.Errorf("failed to unmarshal token balances: %w", err)
	}

	return &result, nil
}
