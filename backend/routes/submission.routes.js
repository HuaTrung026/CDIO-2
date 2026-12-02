const express = require("express");
const ctrl = require("../controllers/submission.controller");
const { authenticateToken, requireRole } = require("../middlewares/auth.middleware");

const router = express.Router();

router.get("/", authenticateToken, ctrl.listSubmissions);
router.post("/", authenticateToken, requireRole("SINH_VIEN"), ctrl.submitAssignment);
router.post("/:ma_bn/rescan", authenticateToken, requireRole("GIANG_VIEN", "ADMIN"), ctrl.rescanWithAI);
router.put("/:ma_bn/grade", authenticateToken, requireRole("GIANG_VIEN", "ADMIN"), ctrl.approveGrading);
router.post("/:ma_bn/errors", authenticateToken, requireRole("GIANG_VIEN", "ADMIN"), ctrl.addErrorBox);
router.delete("/:ma_bn/errors/:ma_loi", authenticateToken, requireRole("GIANG_VIEN", "ADMIN"), ctrl.deleteErrorBox);

module.exports = router;
