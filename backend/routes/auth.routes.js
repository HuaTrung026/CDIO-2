const express = require("express");
const authCtrl = require("../controllers/auth.controller");
const { authenticateToken } = require("../middlewares/auth.middleware");

const router = express.Router();

router.post("/login", authCtrl.login);
router.get("/me", authenticateToken, authCtrl.me);

module.exports = router;
