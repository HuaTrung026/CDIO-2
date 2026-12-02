const express = require("express");
const ctrl = require("../controllers/admin.controller");
const { authenticateToken, requireRole } = require("../middlewares/auth.middleware");

const router = express.Router();

router.get("/dashboard", authenticateToken, requireRole("ADMIN"), ctrl.getDashboard);
router.post("/accounts", authenticateToken, requireRole("ADMIN"), ctrl.createAccount);
router.patch("/accounts/:ma_tk/toggle-lock", authenticateToken, requireRole("ADMIN"), ctrl.toggleLock);
router.post("/reset-demo", authenticateToken, requireRole("GIANG_VIEN", "ADMIN"), ctrl.resetDemo);

module.exports = router;
