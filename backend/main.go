package main

import (
	"log"
	"os"
	"path/filepath"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"

	"eth-faucet-explorer/client"
	"eth-faucet-explorer/handlers"
)

func main() {
	envPath := filepath.Join("..", ".env")
	if err := godotenv.Load(envPath); err != nil {
		if err := godotenv.Load(); err != nil {
			log.Println("Warning: .env file not found, using environment variables")
		}
	}

	httpsURL := os.Getenv("ALCHEMY_HTTPS_URL")
	wssURL := os.Getenv("ALCHEMY_WSS_URL")

	if httpsURL == "" || wssURL == "" {
		log.Fatal("ALCHEMY_HTTPS_URL and ALCHEMY_WSS_URL must be set")
	}

	ethClient, err := client.NewEthereumClient(httpsURL, wssURL)
	if err != nil {
		log.Fatal("Failed to connect to Ethereum network: ", err)
	}
	defer ethClient.Close()

	r := gin.Default()

	r.Use(cors.New(cors.Config{
		AllowOrigins:     []string{"http://localhost:5173", "http://localhost:3000"},
		AllowMethods:     []string{"GET", "POST", "OPTIONS"},
		AllowHeaders:     []string{"Origin", "Content-Type", "Accept"},
		AllowCredentials: true,
	}))

	faucetKey := os.Getenv("FAUCET_PRIVATE_KEY")
	h := handlers.NewHandler(ethClient, faucetKey)

	api := r.Group("/api")
	{
		api.GET("/balance/:address", h.GetBalance)
		api.GET("/token-balance/:address", h.GetTokenBalance)
		api.GET("/validate/:address", h.ValidateAddress)
		api.GET("/wallet/generate", h.GenerateWallet)
		api.GET("/wallet/hd", h.GenerateHDWallet)
		api.GET("/block/:number", h.GetBlock)
		api.GET("/tx/:hash", h.GetTransaction)
		api.POST("/send", h.SendTransaction)
		api.GET("/faucet-info", h.GetFaucetInfo)
	}

	r.GET("/ws/blocks", h.WebSocketBlocks)

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	log.Printf("Server starting on :%s", port)
	if err := r.Run(":" + port); err != nil {
		log.Fatal("Server failed to start: ", err)
	}
}
