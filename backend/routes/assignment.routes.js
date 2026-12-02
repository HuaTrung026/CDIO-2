const express = require("express");
const ctrl = require("../controllers/assignment.controller");
const { authenticateToken, requireRole } = require("../middlewares/auth.middleware");

const router = express.Router();

router.get("/classes", authenticateToken, ctrl.listClasses);
router.get("/", authenticateToken, ctrl.listAssignments);
router.post("/", authenticateToken, requireRole("GIANG_VIEN", "ADMIN"), ctrl.createAssignment);
router.post("/ai-generate", authenticateToken, requireRole("GIANG_VIEN", "ADMIN"), ctrl.generateWithAI);

module.exports = router;
