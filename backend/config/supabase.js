const { createClient } = require("@supabase/supabase-js");
const env = require("./env");

let supabase = null;

if (env.IS_SUPABASE_CONFIGURED) {
    supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
        auth: {
            persistSession: false,
            autoRefreshToken: false
        }
    });
}

module.exports = {
    supabase,
    isSupabaseEnabled: () => Boolean(supabase)
};
