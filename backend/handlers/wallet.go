package handlers

import (
	"crypto/ecdsa"
	"encoding/hex"
	"net/http"

	"github.com/ethereum/go-ethereum/crypto"
	"github.com/gin-gonic/gin"
	hdwallet "github.com/miguelmota/go-ethereum-hdwallet"
	"github.com/tyler-smith/go-bip39"
)

func (h *Handler) GenerateWallet(c *gin.Context) {
	privateKey, err := crypto.GenerateKey()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate key pair"})
		return
	}

	privateKeyBytes := crypto.FromECDSA(privateKey)
	privateKeyHex := hex.EncodeToString(privateKeyBytes)

	publicKey := privateKey.Public()
	publicKeyECDSA, ok := publicKey.(*ecdsa.PublicKey)
	if !ok {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to derive public key"})
		return
	}

	address := crypto.PubkeyToAddress(*publicKeyECDSA)

	c.JSON(http.StatusOK, gin.H{
		"address":    address.Hex(),
		"privateKey": "0x" + privateKeyHex,
	})
}

func (h *Handler) GenerateHDWallet(c *gin.Context) {
	entropy, err := bip39.NewEntropy(128)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate entropy"})
		return
	}

	mnemonic, err := bip39.NewMnemonic(entropy)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate mnemonic"})
		return
	}

	seed := bip39.NewSeed(mnemonic, "")

	wallet, err := hdwallet.NewFromSeed(seed)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create HD wallet"})
		return
	}

	derivationPath := "m/44'/60'/0'/0/0"
	path := hdwallet.MustParseDerivationPath(derivationPath)
	account, err := wallet.Derive(path, false)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to derive account"})
		return
	}

	privateKeyHex, err := wallet.PrivateKeyHex(account)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to export private key"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"address":        account.Address.Hex(),
		"privateKey":     "0x" + privateKeyHex,
		"mnemonic":       mnemonic,
		"derivationPath": derivationPath,
	})
}
