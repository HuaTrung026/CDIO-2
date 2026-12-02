const express = require("express");
const env = require("../config/env");
const { isSupabaseEnabled } = require("../config/supabase");
const aiService = require("../services/ai.service");

const authRoutes = require("./auth.routes");
const assignmentRoutes = require("./assignment.routes");
const submissionRoutes = require("./submission.routes");
const adminRoutes = require("./admin.routes");
const chatRoutes = require("./chat.routes");
const analyticsRoutes = require("./analytics.routes");

const router = express.Router();

router.get("/health", async (req, res) => {
    res.json({
        status: "ok",
        database: isSupabaseEnabled() ? "supabase-postgres" : "local-json-fallback",
        ai: {
            geminiConfigured: env.IS_GEMINI_CONFIGURED,
            geminiModel: env.GEMINI_MODEL,
            activePriority: env.IS_GEMINI_CONFIGURED
                ? `Gemini (${env.GEMINI_MODEL})`
                : "Chưa cấu hình GEMINI_API_KEY"
        }
    });
});

router.use("/auth", authRoutes);
router.use("/assignments", assignmentRoutes);
router.use("/submissions", submissionRoutes);
router.use("/admin", adminRoutes);
router.use("/chat", chatRoutes);
router.use("/analytics", analyticsRoutes);

module.exports = router;
