const path = require("path");
const express = require("express");
const cors = require("cors");
const env = require("./config/env");
const { isSupabaseEnabled } = require("./config/supabase");
const apiRoutes = require("./routes");

const app = express();

app.use(cors());
app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ extended: true, limit: "15mb" }));

// REST API
app.use("/api", apiRoutes);

// Phục vụ giao diện Frontend
const frontendDir = path.resolve(__dirname, "../frontend");
app.use(express.static(frontendDir));

app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api")) return next();
    res.sendFile(path.join(frontendDir, "index.html"));
});

// Middleware xử lý lỗi tập trung
app.use((err, req, res, next) => {
    const status = err.status || 500;
    console.error(`[API Error ${status}] ${req.method} ${req.originalUrl}:`, err.message);
    res.status(status).json({
        error: err.message || "Lỗi máy chủ nội bộ."
    });
});

if (require.main === module) {
    app.listen(env.PORT, () => {
        console.log("=========================================================");
        console.log(`🚀 AI EduGrade Pro đang chạy tại: http://localhost:${env.PORT}`);
        console.log(`🗄️  CSDL: ${isSupabaseEnabled() ? "Supabase PostgreSQL" : "Local JSON Fallback (chưa điền SUPABASE_URL)"}`);
        console.log(`🤖 AI: ${env.IS_GEMINI_CONFIGURED ? `Gemini (${env.GEMINI_MODEL})` : "Chưa cấu hình GEMINI_API_KEY"}`);
        console.log("=========================================================");
    });
}

module.exports = app;
