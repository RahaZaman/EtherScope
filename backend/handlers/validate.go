package handlers

import (
	"net/http"

	"github.com/ethereum/go-ethereum/common"
	"github.com/gin-gonic/gin"
)

func (h *Handler) ValidateAddress(c *gin.Context) {
	address := c.Param("address")
	isValid := common.IsHexAddress(address)

	response := gin.H{
		"address": address,
		"valid":   isValid,
	}

	if isValid {
		response["checksum"] = common.HexToAddress(address).Hex()
	}

	c.JSON(http.StatusOK, response)
}
