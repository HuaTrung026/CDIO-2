const express = require("express");
const ctrl = require("../controllers/chat.controller");
const { authenticateToken } = require("../middlewares/auth.middleware");

const router = express.Router();

router.get("/history", authenticateToken, ctrl.getHistory);
router.post("/message", authenticateToken, ctrl.sendMessage);
router.delete("/history", authenticateToken, ctrl.clearHistory);

module.exports = router;
