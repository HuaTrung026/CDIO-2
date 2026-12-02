// ============================================================================
// REST API CLIENT CHO AI EDUGRADE PRO
// Tự động đính kèm JWT Bearer token và xử lý lỗi chuẩn
// ============================================================================

const ApiClient = (() => {
    const TOKEN_KEY = "AI_EDUGRADE_JWT";

    function getToken() {
        return localStorage.getItem(TOKEN_KEY) || "";
    }

    function setToken(token) {
        if (token) localStorage.setItem(TOKEN_KEY, token);
        else localStorage.removeItem(TOKEN_KEY);
    }

    async function request(path, options = {}) {
        const headers = {
            "Content-Type": "application/json",
            ...(options.headers || {})
        };
        const token = getToken();
        if (token) {
            headers.Authorization = `Bearer ${token}`;
        }

        const res = await fetch(`/api${path}`, {
            ...options,
            headers
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(data.error || `Yêu cầu thất bại (HTTP ${res.status})`);
        }
        return data;
    }

    return {
        getToken,
        setToken,
        health: () => request("/health"),
        login: (username, password, role) =>
            request("/auth/login", { method: "POST", body: JSON.stringify({ username, password, role }) }),
        me: () => request("/auth/me"),
        getClasses: () => request("/assignments/classes"),
        getAssignments: () => request("/assignments"),
        createAssignment: (payload) =>
            request("/assignments", { method: "POST", body: JSON.stringify(payload) }),
        generateAssignmentWithAI: (payload) =>
            request("/assignments/ai-generate", { method: "POST", body: JSON.stringify(payload) }),
        getAnalyticsOverview: () => request("/analytics/overview"),
        exportScoresCsv: async () => {
            const res = await fetch("/api/analytics/export-csv", {
                headers: { Authorization: `Bearer ${getToken()}` }
            });
            if (!res.ok) throw new Error("Không thể xuất file CSV.");
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = "bang-diem-edugrade.csv";
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
        },
        getSubmissions: (ma_bt) =>
            request(`/submissions${ma_bt && ma_bt !== "ALL" ? `?ma_bt=${ma_bt}` : ""}`),
        submitAssignment: (payload) =>
            request("/submissions", { method: "POST", body: JSON.stringify(payload) }),
        rescanSubmission: (ma_bn) =>
            request(`/submissions/${ma_bn}/rescan`, { method: "POST" }),
        approveGrading: (ma_bn, payload) =>
            request(`/submissions/${ma_bn}/grade`, { method: "PUT", body: JSON.stringify(payload) }),
        addErrorBox: (ma_bn, payload) =>
            request(`/submissions/${ma_bn}/errors`, { method: "POST", body: JSON.stringify(payload) }),
        deleteErrorBox: (ma_bn, ma_loi) =>
            request(`/submissions/${ma_bn}/errors/${ma_loi}`, { method: "DELETE" }),
        getAdminDashboard: () => request("/admin/dashboard"),
        createAccount: (payload) =>
            request("/admin/accounts", { method: "POST", body: JSON.stringify(payload) }),
        toggleAccountLock: (ma_tk) =>
            request(`/admin/accounts/${ma_tk}/toggle-lock`, { method: "PATCH" }),
        resetDemo: () => request("/admin/reset-demo", { method: "POST" }),
        getChatHistory: () => request("/chat/history"),
        sendChatMessage: (message, activeSubId) =>
            request("/chat/message", { method: "POST", body: JSON.stringify({ message, activeSubId }) }),
        clearChatHistory: () => request("/chat/history", { method: "DELETE" })
    };
})();
