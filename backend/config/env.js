const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });

const env = {
    PORT: Number(process.env.PORT) || 3000,
    JWT_SECRET: process.env.JWT_SECRET || "cdio347_dev_secret_key",
    SUPABASE_URL: (process.env.SUPABASE_URL || "").trim(),
    SUPABASE_SERVICE_ROLE_KEY: (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim(),
    GEMINI_API_KEY: (process.env.GEMINI_API_KEY || "").trim(),
    GEMINI_MODEL: (process.env.GEMINI_MODEL || "gemini-2.5-flash").trim(),
    LM_STUDIO_BASE_URL: (process.env.LM_STUDIO_BASE_URL || "http://127.0.0.1:1234/v1").trim().replace(/\/+$/, ""),
    LM_STUDIO_MODEL: (process.env.LM_STUDIO_MODEL || "local-model").trim(),
    LM_STUDIO_TIMEOUT_MS: Number(process.env.LM_STUDIO_TIMEOUT_MS) || 45000
};

env.IS_SUPABASE_CONFIGURED = Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY);
env.IS_GEMINI_CONFIGURED = Boolean(env.GEMINI_API_KEY);

module.exports = env;
