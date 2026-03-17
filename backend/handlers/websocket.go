package handlers

import (
	"log"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool {
		return true
	},
}

func (h *Handler) WebSocketBlocks(c *gin.Context) {
	conn, err := upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		log.Printf("WebSocket upgrade failed: %v", err)
		return
	}
	defer conn.Close()

	h.blockFeed.mu.Lock()
	cached := make([][]byte, len(h.blockFeed.recentBlocks))
	copy(cached, h.blockFeed.recentBlocks)
	h.blockFeed.mu.Unlock()

	for _, block := range cached {
		if err := conn.WriteMessage(websocket.TextMessage, block); err != nil {
			log.Printf("Failed to send cached block: %v", err)
			return
		}
	}

	h.blockFeed.mu.Lock()
	h.blockFeed.clients[conn] = true
	h.blockFeed.mu.Unlock()

	log.Printf("WebSocket client connected, sent %d cached blocks", len(cached))

	defer func() {
		h.blockFeed.mu.Lock()
		delete(h.blockFeed.clients, conn)
		h.blockFeed.mu.Unlock()
	}()

	for {
		_, _, err := conn.ReadMessage()
		if err != nil {
			break
		}
	}
}
