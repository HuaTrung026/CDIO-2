const express = require("express");
const ctrl = require("../controllers/analytics.controller");
const { authenticateToken, requireRole } = require("../middlewares/auth.middleware");

const router = express.Router();

router.get("/overview", authenticateToken, requireRole("GIANG_VIEN", "ADMIN"), ctrl.getOverview);
router.get("/export-csv", authenticateToken, requireRole("GIANG_VIEN", "ADMIN"), ctrl.exportCsv);

module.exports = router;
