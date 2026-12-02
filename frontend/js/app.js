// ============================================================================
// EDUGRADE — SAKAI MINIMAL LMS FRONTEND (CONNECTED TO EXPRESS + GEMINI + SUPABASE)
// ============================================================================

const PINNED_KEY = "EDUGRADE_PINNED_SITES";

const state = {
    user: null,
    classes: [],
    assignments: [],
    submissions: [],
    currentSite: "HOME", // "HOME" hoặc số ma_lop
    currentTool: "overview",
    pinnedSites: JSON.parse(localStorage.getItem(PINNED_KEY) || "[1]"),
    calYear: new Date().getFullYear(),
    calMonth: new Date().getMonth(),
    currentBtId: null,
    currentGvSubId: null,
    pendingImageDataUrl: null,
    pendingPresetHint: null,
    submitMode: "IMAGE",
    showDiff: { sv: true, gv: true },
    codeFontSize: { sv: 12.5, gv: 12.5 },
    zoom: { sv: 1, gv: 1 },
    showBoxes: { sv: true, gv: true }
};

// ============================================================================
// UTILITIES
// ============================================================================
function showToast(msg, type = "default") {
    const container = document.getElementById("toast-container");
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3500);
}

function setLoading(visible, title, desc) {
    if (title) document.getElementById("loading-title").textContent = title;
    if (desc) document.getElementById("loading-desc").textContent = desc;
    document.getElementById("ai-loading-overlay").classList.toggle("hidden", !visible);
}

function escHtml(str) {
    return String(str ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function fmtDate(iso) {
    if (!iso) return "--";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso).replace("T", " ");
    return d.toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function toDateKey(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
}

function renderSubThumb(sub) {
    if (sub.loai_bai_nop === "CODE") {
        return `<div class="sub-thumb-code">${(sub.ngon_ngu || "CODE").toUpperCase().slice(0, 4)}</div>`;
    }
    return `<img src="${sub.duong_dan_tep}" class="sub-thumb" alt="Bài nộp">`;
}

function rasterizeToDataUrl(srcUrl, mime = "image/jpeg", quality = 0.9, maxW = 1280) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
            let w = img.naturalWidth || 780;
            let h = img.naturalHeight || 340;
            if (w > maxW) { h = Math.round((h * maxW) / w); w = maxW; }
            const canvas = document.createElement("canvas");
            canvas.width = w; canvas.height = h;
            const ctx = canvas.getContext("2d");
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            resolve(canvas.toDataURL(mime, quality));
        };
        img.onerror = () => reject(new Error("Không thể xử lý hình ảnh."));
        img.src = srcUrl;
    });
}

function buildPresetSvg(preset) {
    if (preset === "python_hello") {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="260" viewBox="0 0 760 260">
            <rect width="760" height="260" fill="#1e293b"/>
            <rect width="760" height="36" fill="#0f172a"/>
            <circle cx="22" cy="18" r="6" fill="#ff5f56"/><circle cx="42" cy="18" r="6" fill="#ffbd2e"/><circle cx="62" cy="18" r="6" fill="#27c93f"/>
            <text x="90" y="23" fill="#94a3b8" font-family="monospace" font-size="13">main.py</text>
            <text x="25" y="95" fill="#64748b" font-family="monospace" font-size="20">1</text>
            <text x="65" y="95" fill="#f8fafc" font-family="monospace" font-size="26" font-weight="bold">print(Hello World)</text>
            <text x="25" y="155" fill="#64748b" font-family="monospace" font-size="20">2</text>
            <text x="65" y="155" fill="#93c5fd" font-family="monospace" font-size="22">x = 10 / 0</text>
            <text x="25" y="215" fill="#64748b" font-family="monospace" font-size="16">3</text>
            <text x="65" y="215" fill="#6ee7b7" font-family="monospace" font-size="16"># Ket thuc</text>
        </svg>`;
        return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
    }
    if (preset === "erd_diagram") {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="780" height="340" viewBox="0 0 780 340">
            <rect width="780" height="340" fill="#0f172a"/>
            <text x="24" y="34" fill="#94a3b8" font-family="monospace" font-size="15">// ERD: QUAN LY BAI NOP</text>
            <rect x="35" y="60" width="240" height="125" rx="8" fill="#1e293b" stroke="#38bdf8" stroke-width="2"/>
            <text x="95" y="88" fill="#38bdf8" font-family="sans-serif" font-weight="bold" font-size="16">SINH_VIEN</text>
            <text x="50" y="118" fill="#e2e8f0" font-family="monospace" font-size="14">* ma_sv : VARCHAR &lt;PK&gt;</text>
            <text x="50" y="145" fill="#e2e8f0" font-family="monospace" font-size="14">* ho_ten : VARCHAR</text>
            <line x1="275" y1="120" x2="415" y2="120" stroke="#94a3b8" stroke-width="2" stroke-dasharray="6,4"/>
            <rect x="415" y="60" width="320" height="125" rx="8" fill="#1e293b" stroke="#f43f5e" stroke-width="2"/>
            <text x="530" y="88" fill="#f43f5e" font-family="sans-serif" font-weight="bold" font-size="16">BAI_NOP</text>
            <text x="435" y="118" fill="#fca5a5" font-family="monospace" font-size="14">ma_bn : INT (Thieu PK)</text>
            <text x="435" y="148" fill="#fca5a5" font-family="monospace" font-size="14">ma_sv : INT (Sai kieu FK)</text>
            <rect x="140" y="220" width="500" height="90" rx="8" fill="#1e293b" stroke="#a855f7" stroke-width="2"/>
            <text x="160" y="255" fill="#e9d5ff" font-family="monospace" font-size="15">SELECT * FROM BAI_NOP WHERE ma_sv = 202601;</text>
            <text x="160" y="285" fill="#fca5a5" font-family="monospace" font-size="14">-- Thieu JOIN bang KET_QUA_CHAM</text>
        </svg>`;
        return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="780" height="320" viewBox="0 0 780 320">
        <rect width="780" height="320" fill="#0d1117"/>
        <text x="25" y="35" fill="#58a6ff" font-family="monospace" font-size="15">// GradingService.cs</text>
        <text x="25" y="75" fill="#d1d5db" font-family="monospace" font-size="15">01: public void LuuKetQuaCham(int maBn, double diemAi) {</text>
        <text x="25" y="115" fill="#fca5a5" font-family="monospace" font-size="15">02:     string sql = "SELECT * FROM BAI_NOP WHERE ma_bn = " + maBn;</text>
        <text x="25" y="155" fill="#d1d5db" font-family="monospace" font-size="15">03:     double diemCuoi = TinhDiemRubric(diemAi);</text>
        <text x="25" y="195" fill="#fca5a5" font-family="monospace" font-size="15">04:     if (diemCuoi &gt; 10) diemCuoi = 100;</text>
        <text x="25" y="235" fill="#d1d5db" font-family="monospace" font-size="15">05:     Database.Execute(sql);</text>
        <text x="25" y="275" fill="#d1d5db" font-family="monospace" font-size="15">06: }</text>
    </svg>`;
    return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
}

// ============================================================================
// BOOTSTRAP & AUTH
// ============================================================================
async function initApp() {
    try {
        const h = await ApiClient.health();
        const dbLabel = h.database === "supabase-postgres" ? "Supabase Postgres" : "Local JSON DB";
        const el = document.getElementById("login-sys-status");
        if (el) el.textContent = `Máy chủ sẵn sàng • ${dbLabel}`;
    } catch {
        const el = document.getElementById("login-sys-status");
        if (el) el.textContent = "Không kết nối được máy chủ";
    }

    if (ApiClient.getToken()) {
        try {
            const { user } = await ApiClient.me();
            await enterApp(user);
        } catch {
            ApiClient.setToken("");
        }
    }
}

document.getElementById("login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    await doLogin(
        document.getElementById("login-username").value.trim(),
        document.getElementById("login-password").value
    );
});

async function quickLogin(username, password) {
    document.getElementById("login-username").value = username;
    document.getElementById("login-password").value = password;
    await doLogin(username, password);
}

async function doLogin(username, password) {
    const alertBox = document.getElementById("login-alert");
    alertBox.classList.add("hidden");
    try {
        const { token, user } = await ApiClient.login(username, password);
        ApiClient.setToken(token);
        await enterApp(user);
        showToast(`Xin chào ${user.ho_ten}`, "success");
    } catch (err) {
        alertBox.textContent = err.message;
        alertBox.classList.remove("hidden");
    }
}

document.getElementById("btn-logout").addEventListener("click", () => {
    ApiClient.setToken("");
    state.user = null;
    document.getElementById("app-shell").classList.add("hidden");
    document.getElementById("chatbot-panel").classList.add("hidden");
    document.getElementById("login-screen").classList.remove("hidden");
});

async function enterApp(user) {
    state.user = user;
    const roleNames = { SINH_VIEN: "Sinh viên", GIANG_VIEN: "Giảng viên", ADMIN: "Quản trị viên" };

    document.getElementById("login-screen").classList.add("hidden");
    document.getElementById("app-shell").classList.remove("hidden");
    document.getElementById("sb-fullname").textContent = user.ho_ten;
    document.getElementById("sb-role-tag").textContent = roleNames[user.vai_tro] || user.vai_tro;
    document.getElementById("sb-avatar").textContent =
        user.vai_tro === "SINH_VIEN" ? "SV" : user.vai_tro === "GIANG_VIEN" ? "GV" : "AD";
    document.getElementById("cb-role-label").textContent = user.ho_ten;

    await refreshCoreData();
    state.currentSite = "HOME";
    state.currentTool = user.vai_tro === "ADMIN" ? "admin" : "overview";

    renderSakaiSidebar();
    renderSitesDrawer();
    navigateTool(state.currentTool);
    await initChatbot();
}

async function refreshCoreData() {
    const [cRes, aRes, sRes] = await Promise.all([
        ApiClient.getClasses(),
        ApiClient.getAssignments(),
        ApiClient.getSubmissions()
    ]);
    state.classes = cRes.classes || [];
    state.assignments = aRes.assignments || [];
    state.submissions = sRes.submissions || [];

    const clsSel = document.getElementById("new-bt-class");
    if (clsSel) {
        clsSel.innerHTML = state.classes.map(c => `<option value="${c.ma_lop}">${escHtml(c.ten_lop)}</option>`).join("");
    }
}

// ============================================================================
// SAKAI NAVIGATION: SITES, SIDEBAR, BREADCRUMB, DRAWER
// ============================================================================
function getClassById(ma_lop) {
    return state.classes.find(c => Number(c.ma_lop) === Number(ma_lop)) || null;
}

function getScopedAssignments() {
    if (state.currentSite === "HOME") return state.assignments;
    return state.assignments.filter(a => Number(a.ma_lop) === Number(state.currentSite));
}

function getScopedSubmissions() {
    if (state.currentSite === "HOME") return state.submissions;
    const btIds = new Set(getScopedAssignments().map(a => a.ma_bt));
    return state.submissions.filter(s => btIds.has(s.ma_bt));
}

function selectSite(siteId, targetTool) {
    state.currentSite = siteId;
    toggleSitesDrawer(false);
    const defaultTool = state.user?.vai_tro === "ADMIN" ? "admin" : (targetTool || "overview");
    renderSakaiSidebar();
    navigateTool(defaultTool);
}

function togglePinCurrentSite() {
    if (state.currentSite === "HOME") return;
    togglePinSite(Number(state.currentSite));
}

function togglePinSite(ma_lop, ev) {
    if (ev) ev.stopPropagation();
    const id = Number(ma_lop);
    if (state.pinnedSites.includes(id)) {
        state.pinnedSites = state.pinnedSites.filter(x => x !== id);
    } else {
        state.pinnedSites.push(id);
    }
    localStorage.setItem(PINNED_KEY, JSON.stringify(state.pinnedSites));
    renderSakaiSidebar();
    renderSitesDrawer();
}

function renderSakaiSidebar() {
    const role = state.user?.vai_tro;
    const isHome = state.currentSite === "HOME";
    const cls = isHome ? null : getClassById(state.currentSite);

    document.getElementById("sakai-site-title").textContent = isHome ? "Home" : (cls ? cls.ten_lop : `Lớp #${state.currentSite}`);
    const pinBtn = document.getElementById("sakai-site-pin-btn");
    pinBtn.classList.toggle("hidden", isHome);
    if (!isHome) {
        pinBtn.classList.toggle("pinned", state.pinnedSites.includes(Number(state.currentSite)));
    }

    let tools = [];
    if (role === "ADMIN") {
        tools = [
            { id: "admin", icon: "fa-users-gear", label: "Quản trị tài khoản" },
            { id: "overview", icon: "fa-house", label: "Tổng quan & Lịch" },
            { id: "assignments", icon: "fa-list-check", label: "Danh sách bài tập" },
            { id: "analytics", icon: "fa-chart-column", label: "Thống kê hệ thống" }
        ];
    } else if (role === "GIANG_VIEN") {
        tools = [
            { id: "overview", icon: "fa-house", label: "Tổng quan" },
            { id: "assignments", icon: "fa-list-check", label: "Bài tập" },
            { id: "grading", icon: "fa-pen-ruler", label: "Chấm bài" },
            { id: "gradebook", icon: "fa-table", label: "Bảng điểm" },
            { id: "analytics", icon: "fa-chart-column", label: "Thống kê" },
            { id: "create", icon: "fa-plus", label: "Giao bài mới" }
        ];
    } else {
        tools = [
            { id: "overview", icon: "fa-house", label: "Tổng quan" },
            { id: "assignments", icon: "fa-list-check", label: "Bài tập" },
            { id: "gradebook", icon: "fa-table", label: "Bảng điểm" }
        ];
    }

    const activeToolId = state.currentTool === "sv-detail" ? "assignments" : state.currentTool;
    document.getElementById("sakai-tool-nav").innerHTML = tools.map(t => `
        <button type="button" class="tool-nav-item ${t.id === activeToolId ? "active" : ""}" onclick="navigateTool('${t.id}')">
            <i class="fa-solid ${t.icon}"></i>
            <span>${t.label}</span>
        </button>
    `).join("");

    // Pinned & Recent Sites
    const pinned = state.classes.filter(c => state.pinnedSites.includes(Number(c.ma_lop)));
    const recent = state.classes.filter(c => !state.pinnedSites.includes(Number(c.ma_lop)));

    const renderSiteChips = (list, isPinned) => list.length
        ? list.map(c => `
            <div class="sakai-site-chip" onclick="selectSite(${c.ma_lop}, 'assignments')">
                <span title="${escHtml(c.ten_lop)}">${escHtml(c.ten_lop)}</span>
                <button type="button" class="pin-btn ${isPinned ? "pinned" : ""}" onclick="togglePinSite(${c.ma_lop}, event)" title="${isPinned ? "Bỏ ghim" : "Ghim lớp"}">
                    <i class="fa-solid fa-thumbtack"></i>
                </button>
            </div>
        `).join("")
        : `<div class="muted" style="padding:2px 4px; font-size:12px;">Chưa có lớp</div>`;

    document.getElementById("sakai-pinned-list").innerHTML = renderSiteChips(pinned, true);
    document.getElementById("sakai-recent-list").innerHTML = renderSiteChips(recent, false);
}

function renderBreadcrumb(extraLabel) {
    const bc = document.getElementById("sakai-breadcrumb");
    const isHome = state.currentSite === "HOME";
    const cls = isHome ? null : getClassById(state.currentSite);
    const siteName = isHome ? "Home" : (cls ? cls.ten_lop : `Lớp #${state.currentSite}`);

    const toolNames = {
        overview: "Tổng quan",
        assignments: "Bài tập",
        "sv-detail": "Bài tập",
        grading: "Chấm bài",
        gradebook: "Bảng điểm",
        analytics: "Thống kê",
        create: "Giao bài mới",
        admin: "Quản trị tài khoản"
    };

    const parts = [
        `<button type="button" onclick="selectSite('${state.currentSite}', 'overview')">${escHtml(siteName)}</button>`,
        `<span class="bc-sep">›</span>`
    ];

    if (extraLabel) {
        parts.push(`<button type="button" onclick="navigateTool('assignments')">${toolNames[state.currentTool] || "Chi tiết"}</button>`);
        parts.push(`<span class="bc-sep">›</span>`);
        parts.push(`<span class="bc-current">${escHtml(extraLabel)}</span>`);
    } else {
        parts.push(`<span class="bc-current">${toolNames[state.currentTool] || "Tổng quan"}</span>`);
    }
    bc.innerHTML = parts.join("");
}

function toggleSitesDrawer(open) {
    document.getElementById("sites-drawer-backdrop").classList.toggle("hidden", !open);
    document.getElementById("sites-drawer").classList.toggle("hidden", !open);
    if (open) renderSitesDrawer();
}

function renderSitesDrawer() {
    const q = (document.getElementById("drawer-site-filter")?.value || "").trim().toLowerCase();
    const filtered = state.classes.filter(c =>
        !q || `${c.ten_lop} ${c.mon_hoc} ${c.hoc_ky}`.toLowerCase().includes(q)
    );

    const groups = new Map();
    filtered.forEach(c => {
        const term = c.hoc_ky || "Học kỳ hiện tại";
        if (!groups.has(term)) groups.set(term, []);
        groups.get(term).push(c);
    });

    const container = document.getElementById("drawer-sites-groups");
    let html = `
        <div class="site-term-group">
            <h4>Không gian chung</h4>
            <div class="site-drawer-item" onclick="selectSite('HOME', 'overview')">
                <span><i class="fa-solid fa-house"></i> Home (Tất cả lớp học)</span>
            </div>
        </div>
    `;

    groups.forEach((items, term) => {
        html += `
            <div class="site-term-group">
                <h4>${escHtml(term)}</h4>
                ${items.map(c => {
                    const isPinned = state.pinnedSites.includes(Number(c.ma_lop));
                    return `
                        <div class="site-drawer-item" onclick="selectSite(${c.ma_lop}, 'assignments')">
                            <div>
                                <div>${escHtml(c.ten_lop)}</div>
                                <small class="muted">${escHtml(c.mon_hoc || "")}</small>
                            </div>
                            <button type="button" class="pin-btn ${isPinned ? "pinned" : ""}" onclick="togglePinSite(${c.ma_lop}, event)" title="Ghim lớp">
                                <i class="fa-solid fa-thumbtack"></i>
                            </button>
                        </div>
                    `;
                }).join("")}
            </div>
        `;
    });

    container.innerHTML = html;
}

// ============================================================================
// PAGE ROUTER
// ============================================================================
function navigateTool(tool) {
    state.currentTool = tool;
    ["overview", "assignments", "sv-detail", "grading", "gradebook", "analytics", "create", "admin"].forEach(id => {
        document.getElementById(`page-${id}`).classList.toggle("hidden", id !== tool);
    });

    renderSakaiSidebar();
    renderBreadcrumb();

    if (tool === "overview") renderOverviewPage();
    if (tool === "assignments") renderAssignmentsTable();
    if (tool === "grading") initGradingPage();
    if (tool === "gradebook") renderGradebookTable();
    if (tool === "analytics") loadAnalyticsDashboard();
    if (tool === "create") {
        const clsSel = document.getElementById("new-bt-class");
        if (clsSel && state.currentSite !== "HOME") clsSel.value = String(state.currentSite);
    }
    if (tool === "admin") loadAdminWorkspace();
}

// ============================================================================
// 1. OVERVIEW + MINI CALENDAR (NHẤN NGÀY -> LỌC BÀI TẬP THEO NGÀY ĐÓ)
// ============================================================================
function renderOverviewPage() {
    const roleNames = { SINH_VIEN: "Sinh viên", GIANG_VIEN: "Giảng viên", ADMIN: "Quản trị viên" };
    const cls = state.currentSite === "HOME" ? null : getClassById(state.currentSite);
    document.getElementById("overview-role-strip").innerHTML =
        `<i class="fa-regular fa-user"></i> Vai trò của bạn: <strong>${roleNames[state.user.vai_tro]}</strong>` +
        (cls ? ` • Lớp: <strong>${escHtml(cls.ten_lop)}</strong> (${escHtml(cls.mon_hoc)})` : "");

    const scopedBt = getScopedAssignments();
    const scopedSub = getScopedSubmissions();

    const upBox = document.getElementById("overview-upcoming-list");
    upBox.innerHTML = scopedBt.length ? scopedBt.map(bt => {
        const sub = scopedSub.find(s => s.ma_bt === bt.ma_bt);
        const clsItem = getClassById(bt.ma_lop);
        let tag = `<span class="tag amber">Chưa nộp</span>`;
        if (state.user.vai_tro === "SINH_VIEN") {
            if (sub?.ket_qua_cham.da_duyet) tag = `<span class="tag green">${sub.ket_qua_cham.diem_cuoi}đ</span>`;
            else if (sub) tag = `<span class="tag blue">AI ${sub.ket_qua_cham.diem_ai}đ</span>`;
        } else {
            const cnt = scopedSub.filter(s => s.ma_bt === bt.ma_bt).length;
            tag = `<span class="tag blue">${cnt} bài nộp</span>`;
        }
        return `
            <div class="compact-item" onclick="openAssignmentFromList(${bt.ma_bt})">
                <div>
                    <strong>${escHtml(bt.tieu_de)}</strong>
                    <small>${clsItem ? escHtml(clsItem.ten_lop) + " • " : ""}Hạn: ${fmtDate(bt.han_nop)}</small>
                </div>
                ${tag}
            </div>
        `;
    }).join("") : `<p class="muted">Chưa có bài tập nào trong không gian này.</p>`;

    const actBox = document.getElementById("overview-recent-activity");
    actBox.innerHTML = scopedSub.length ? scopedSub.slice(0, 5).map(s => {
        const bt = state.assignments.find(a => a.ma_bt === s.ma_bt);
        const kq = s.ket_qua_cham;
        return `
            <div class="compact-item" onclick="${state.user.vai_tro === "SINH_VIEN" ? `openStudentAssignmentDetail(${s.ma_bt}, 'result')` : `openGvGradingForSubmission(${s.ma_bn})`}">
                <div>
                    <strong>${escHtml(bt ? bt.tieu_de : "Bài tập #" + s.ma_bt)}</strong>
                    <small>${escHtml(s.ho_ten_sv)} • ${fmtDate(s.thoi_gian_nop)}</small>
                </div>
                <span class="tag ${kq.da_duyet ? "green" : "amber"}">${kq.da_duyet ? kq.diem_cuoi + "đ" : "Chờ duyệt"}</span>
            </div>
        `;
    }).join("") : `<p class="muted">Chưa có hoạt động nộp bài gần đây.</p>`;

    renderMiniCalendar();
}

function shiftCalendarMonth(delta) {
    state.calMonth += delta;
    if (state.calMonth < 0) { state.calMonth = 11; state.calYear--; }
    if (state.calMonth > 11) { state.calMonth = 0; state.calYear++; }
    renderMiniCalendar();
}

function resetCalendarToday() {
    const now = new Date();
    state.calYear = now.getFullYear();
    state.calMonth = now.getMonth();
    renderMiniCalendar();
}

function renderMiniCalendar() {
    const monthNames = ["Tháng 1", "Tháng 2", "Tháng 3", "Tháng 4", "Tháng 5", "Tháng 6",
        "Tháng 7", "Tháng 8", "Tháng 9", "Tháng 10", "Tháng 11", "Tháng 12"];
    document.getElementById("cal-month-label").textContent = `${monthNames[state.calMonth]} ${state.calYear}`;

    const dueDates = new Set(getScopedAssignments().map(a => toDateKey(a.han_nop)));
    const firstDay = new Date(state.calYear, state.calMonth, 1);
    const startOffset = firstDay.getDay();
    const daysInMonth = new Date(state.calYear, state.calMonth + 1, 0).getDate();
    const todayKey = toDateKey(new Date().toISOString());

    const cells = [];
    for (let i = 0; i < startOffset; i++) {
        cells.push(`<span class="cal-day other-month"></span>`);
    }
    for (let d = 1; d <= daysInMonth; d++) {
        const key = `${state.calYear}-${String(state.calMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        const cls = [
            "cal-day",
            key === todayKey ? "is-today" : "",
            dueDates.has(key) ? "has-due" : ""
        ].filter(Boolean).join(" ");
        cells.push(`<button type="button" class="${cls}" onclick="filterAssignmentsByCalendarDay('${key}')">${d}</button>`);
    }
    document.getElementById("cal-days-grid").innerHTML = cells.join("");
}

function filterAssignmentsByCalendarDay(dateKey) {
    document.getElementById("filter-bt-date-preset").value = "EXACT";
    document.getElementById("filter-bt-date-exact").value = dateKey;
    navigateTool("assignments");
    showToast(`Đang lọc bài tập có hạn nộp ngày ${dateKey.split("-").reverse().join("/")}`);
}

// ============================================================================
// 2. ASSIGNMENTS TABLE + LỌC THEO NGÀY (CHỊU ĐƯỢC 100+ BÀI)
// ============================================================================
function onDatePresetChange() {
    const preset = document.getElementById("filter-bt-date-preset").value;
    const exactInput = document.getElementById("filter-bt-date-exact");
    if (preset !== "EXACT") exactInput.value = "";
    renderAssignmentsTable();
}

function onExactDateChange() {
    const val = document.getElementById("filter-bt-date-exact").value;
    document.getElementById("filter-bt-date-preset").value = val ? "EXACT" : "ALL";
    renderAssignmentsTable();
}

function clearAssignmentFilters() {
    document.getElementById("filter-bt-search").value = "";
    document.getElementById("filter-bt-status").value = "ALL";
    document.getElementById("filter-bt-date-preset").value = "ALL";
    document.getElementById("filter-bt-date-exact").value = "";
    renderAssignmentsTable();
}

function renderAssignmentsTable() {
    const isGv = state.user.vai_tro === "GIANG_VIEN" || state.user.vai_tro === "ADMIN";
    document.getElementById("btn-goto-create-bt").classList.toggle("hidden", !isGv);

    const search = (document.getElementById("filter-bt-search").value || "").trim().toLowerCase();
    const statusFilter = document.getElementById("filter-bt-status").value;
    const datePreset = document.getElementById("filter-bt-date-preset").value;
    const exactDate = document.getElementById("filter-bt-date-exact").value;

    const now = new Date();
    const todayKey = toDateKey(now.toISOString());
    const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const scoped = getScopedAssignments();
    const filtered = scoped.filter(bt => {
        if (search && !bt.tieu_de.toLowerCase().includes(search)) return false;

        // Lọc theo ngày hạn nộp
        const due = new Date(bt.han_nop);
        const dueKey = toDateKey(bt.han_nop);
        if (datePreset === "TODAY" && dueKey !== todayKey) return false;
        if (datePreset === "NEXT7" && (due < now || due > in7Days)) return false;
        if (datePreset === "OVERDUE" && due >= now) return false;
        if (datePreset === "EXACT" && exactDate && dueKey !== exactDate) return false;

        // Lọc theo trạng thái
        if (statusFilter !== "ALL") {
            const sub = state.submissions.find(s => s.ma_bt === bt.ma_bt);
            if (statusFilter === "UNSUBMITTED" && sub) return false;
            if (statusFilter === "PENDING" && !(sub && !sub.ket_qua_cham.da_duyet)) return false;
            if (statusFilter === "APPROVED" && !(sub && sub.ket_qua_cham.da_duyet)) return false;
        }
        return true;
    });

    document.getElementById("assign-table-sub").textContent = `Hiển thị ${filtered.length} / ${scoped.length} bài tập`;

    const tbody = document.getElementById("assignments-table-tbody");
    if (!filtered.length) {
        tbody.innerHTML = `<tr><td colspan="6" class="muted" style="text-align:center; padding:24px;">Không tìm thấy bài tập phù hợp với bộ lọc hiện tại.</td></tr>`;
        return;
    }

    tbody.innerHTML = filtered.map(bt => {
        const cls = getClassById(bt.ma_lop);
        const subsForBt = state.submissions.filter(s => s.ma_bt === bt.ma_bt);
        const mySub = subsForBt[0];

        let statusHtml = "";
        let scoreHtml = "--";
        let actionHtml = "";

        if (state.user.vai_tro === "SINH_VIEN") {
            if (mySub?.ket_qua_cham.da_duyet) {
                statusHtml = `<span class="tag green">Đã duyệt</span>`;
                scoreHtml = `<strong>${mySub.ket_qua_cham.diem_cuoi} / 10</strong>`;
            } else if (mySub) {
                statusHtml = `<span class="tag blue">Chờ duyệt</span>`;
                scoreHtml = `AI: ${mySub.ket_qua_cham.diem_ai}đ`;
            } else {
                statusHtml = `<span class="tag amber">Chưa nộp</span>`;
            }
            actionHtml = `<button type="button" class="btn btn-outline btn-sm" onclick="openStudentAssignmentDetail(${bt.ma_bt}, 'work')">${mySub ? "Xem / Nộp lại" : "Làm bài"}</button>`;
        } else {
            const approvedCnt = subsForBt.filter(s => s.ket_qua_cham.da_duyet).length;
            statusHtml = `<span class="tag ${subsForBt.length ? "blue" : "amber"}">${subsForBt.length} bài nộp (${approvedCnt} duyệt)</span>`;
            scoreHtml = `${bt.diem_toi_da || 10}đ`;
            actionHtml = `<button type="button" class="btn btn-outline btn-sm" onclick="openGvGradingForAssignment(${bt.ma_bt})">Chấm bài</button>`;
        }

        return `
            <tr>
                <td>
                    <button type="button" class="table-title-link" onclick="openAssignmentFromList(${bt.ma_bt})">${escHtml(bt.tieu_de)}</button>
                </td>
                <td><span class="muted">${cls ? escHtml(cls.ten_lop) : "#" + bt.ma_lop}</span></td>
                <td>${fmtDate(bt.han_nop)}</td>
                <td>${statusHtml}</td>
                <td>${scoreHtml}</td>
                <td class="text-right">${actionHtml}</td>
            </tr>
        `;
    }).join("");
}

function openAssignmentFromList(ma_bt) {
    if (state.user.vai_tro === "SINH_VIEN") {
        openStudentAssignmentDetail(ma_bt, "work");
    } else {
        openGvGradingForAssignment(ma_bt);
    }
}

// ============================================================================
// 3. STUDENT DETAIL (ĐỀ BÀI + NỘP ẢNH/CODE + KẾT QUẢ)
// ============================================================================
function openStudentAssignmentDetail(ma_bt, tab = "work") {
    state.currentBtId = Number(ma_bt);
    const bt = state.assignments.find(a => a.ma_bt === state.currentBtId);
    if (!bt) return;

    navigateTool("sv-detail");
    renderBreadcrumb(bt.tieu_de);

    document.getElementById("sv-selected-bt-code").textContent = `#${bt.ma_bt}`;
    document.getElementById("sv-selected-bt-title").textContent = bt.tieu_de;
    document.getElementById("sv-selected-bt-deadline").textContent = `Hạn nộp: ${fmtDate(bt.han_nop)}`;
    document.getElementById("sv-selected-bt-desc").textContent = bt.mo_ta;
    document.getElementById("sv-bt-criteria-tbody").innerHTML = bt.tieu_chi.map(tc => `
        <tr><td>${escHtml(tc.ten_tieu_chi)}</td><td class="text-right"><strong>${tc.diem_toi_da} điểm</strong></td></tr>
    `).join("");

    const existing = state.submissions.find(s => s.ma_bt === bt.ma_bt);
    const banner = document.getElementById("sv-already-submitted-banner");
    if (existing) {
        banner.classList.remove("hidden");
        document.getElementById("sv-submit-note").value = existing.ghi_chu_sv || "";
        if (existing.loai_bai_nop === "CODE") {
            switchSubmitMode("CODE");
            document.getElementById("sv-code-editor").value = existing.noi_dung_code || "";
            if (existing.ngon_ngu) document.getElementById("sv-code-lang").value = existing.ngon_ngu;
        } else {
            switchSubmitMode("IMAGE");
            state.pendingImageDataUrl = existing.duong_dan_tep;
            document.getElementById("sv-upload-preview").src = existing.duong_dan_tep;
            document.getElementById("sv-upload-preview-wrap").classList.remove("hidden");
            document.getElementById("sv-upload-empty").classList.add("hidden");
        }
    } else {
        banner.classList.add("hidden");
        state.pendingImageDataUrl = null;
        state.pendingPresetHint = null;
        document.getElementById("sv-upload-preview-wrap").classList.add("hidden");
        document.getElementById("sv-upload-empty").classList.remove("hidden");
        document.getElementById("sv-code-editor").value = "";
        document.getElementById("sv-submit-note").value = "";
    }

    switchSvDetailTab(tab);
}

function switchSvDetailTab(tab) {
    const isWork = tab === "work";
    document.getElementById("sv-detail-work").classList.toggle("hidden", !isWork);
    document.getElementById("sv-detail-result").classList.toggle("hidden", isWork);
    document.getElementById("sv-detail-tab-work").classList.toggle("active", isWork);
    document.getElementById("sv-detail-tab-result").classList.toggle("active", !isWork);

    if (!isWork) renderStudentResultPanel();
}

function switchSubmitMode(mode) {
    state.submitMode = mode;
    const isCode = mode === "CODE";
    document.getElementById("sv-mode-image").classList.toggle("active", !isCode);
    document.getElementById("sv-mode-code").classList.toggle("active", isCode);
    document.getElementById("sv-input-image-wrap").classList.toggle("hidden", isCode);
    document.getElementById("sv-input-code-wrap").classList.toggle("hidden", !isCode);
}

async function onStudentSelectImage(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
        try {
            state.pendingImageDataUrl = await rasterizeToDataUrl(e.target.result, "image/jpeg", 0.9, 1280);
            state.pendingPresetHint = "custom_upload";
            document.getElementById("sv-upload-preview").src = state.pendingImageDataUrl;
            document.getElementById("sv-upload-preview-wrap").classList.remove("hidden");
            document.getElementById("sv-upload-empty").classList.add("hidden");
        } catch (err) {
            showToast(err.message, "error");
        }
    };
    reader.readAsDataURL(file);
}

async function usePresetSample(preset) {
    const svgUrl = buildPresetSvg(preset);
    state.pendingImageDataUrl = await rasterizeToDataUrl(svgUrl, "image/png", 1, 900);
    state.pendingPresetHint = preset;
    document.getElementById("sv-upload-preview").src = state.pendingImageDataUrl;
    document.getElementById("sv-upload-preview-wrap").classList.remove("hidden");
    document.getElementById("sv-upload-empty").classList.add("hidden");
}

function onStudentSelectCodeFile(event) {
    const file = event.target.files[0];
    if (!file) return;
    const ext = file.name.split(".").pop().toLowerCase();
    const extMap = { py: "python", sql: "sql", cs: "csharp", js: "javascript", ts: "javascript", cpp: "cpp", c: "cpp" };
    if (extMap[ext]) document.getElementById("sv-code-lang").value = extMap[ext];
    const reader = new FileReader();
    reader.onload = (e) => {
        document.getElementById("sv-code-editor").value = e.target.result || "";
        showToast(`Đã nạp tệp ${file.name}`, "success");
    };
    reader.readAsText(file, "UTF-8");
}

async function studentSubmitAssignment() {
    const note = document.getElementById("sv-submit-note").value.trim();
    if (state.submitMode === "CODE") {
        const code = document.getElementById("sv-code-editor").value;
        const lang = document.getElementById("sv-code-lang").value;
        if (!code.trim()) { showToast("Vui lòng nhập hoặc tải mã nguồn.", "error"); return; }

        setLoading(true, "Đang chấm mã nguồn...", "Đang kiểm tra lỗi từng dòng và tạo đề xuất sửa.");
        try {
            await ApiClient.submitAssignment({
                ma_bt: state.currentBtId, loai_bai_nop: "CODE",
                noi_dung_code: code, ngon_ngu: lang, ghi_chu_sv: note
            });
            await refreshCoreData();
            openStudentAssignmentDetail(state.currentBtId, "result");
            showToast("Đã nộp và chấm bài thành công!", "success");
        } catch (err) { showToast(err.message, "error"); }
        finally { setLoading(false); }
        return;
    }

    if (!state.pendingImageDataUrl) await usePresetSample("python_hello");
    setLoading(true, "Đang phân tích hình ảnh...", "Hệ thống đang chấm điểm theo Barem và khoanh vùng lỗi.");
    try {
        await ApiClient.submitAssignment({
            ma_bt: state.currentBtId, loai_bai_nop: "IMAGE",
            imageDataUrl: state.pendingImageDataUrl, ghi_chu_sv: note, presetHint: state.pendingPresetHint
        });
        await refreshCoreData();
        openStudentAssignmentDetail(state.currentBtId, "result");
        showToast("Đã nộp ảnh và hoàn tất phân tích!", "success");
    } catch (err) { showToast(err.message, "error"); }
    finally { setLoading(false); }
}

function renderStudentResultPanel() {
    const sub = state.submissions.find(s => s.ma_bt === state.currentBtId);
    const noMsg = document.getElementById("sv-no-submission-msg");
    const content = document.getElementById("sv-result-content");
    if (!sub) {
        noMsg.classList.remove("hidden");
        content.classList.add("hidden");
        return;
    }
    noMsg.classList.add("hidden");
    content.classList.remove("hidden");

    const bt = state.assignments.find(a => a.ma_bt === sub.ma_bt);
    const kq = sub.ket_qua_cham;

    document.getElementById("sv-res-title").textContent = bt ? bt.tieu_de : `Bài nộp #${sub.ma_bn}`;
    document.getElementById("sv-res-meta").textContent = `Mã nộp #${sub.ma_bn} • Nộp lúc ${fmtDate(sub.thoi_gian_nop)}`;
    document.getElementById("sv-res-score-ai").textContent = `${Number(kq.diem_ai).toFixed(1)} / 10`;
    document.getElementById("sv-res-provider").textContent = "Đánh giá tự động theo tiêu chí";
    document.getElementById("sv-res-score-final").textContent =
        kq.da_duyet && kq.diem_cuoi !== null ? `${Number(kq.diem_cuoi).toFixed(1)} / 10` : "Chờ duyệt";
    document.getElementById("sv-res-approver-note").textContent = kq.da_duyet
        ? `Duyệt bởi ${kq.nguoi_luu_tru || "Giảng viên"} (${fmtDate(kq.thoi_gian_luu)})`
        : "Đang chờ giảng viên duyệt chính thức";

    const badge = document.getElementById("sv-res-status-badge");
    badge.className = kq.da_duyet ? "tag green" : "tag amber";
    badge.textContent = kq.da_duyet ? "Đã duyệt" : "Chờ duyệt";

    const isCode = sub.loai_bai_nop === "CODE";
    document.getElementById("sv-image-inspector").classList.toggle("hidden", isCode);
    document.getElementById("sv-code-inspector").classList.toggle("hidden", !isCode);
    if (isCode) {
        renderCodeInspector("sv", sub);
    } else {
        document.getElementById("sv-result-img").src = sub.duong_dan_tep;
        resetZoom("sv");
        renderMarkers("sv-marker-overlay", sub.loi_bai_nop, "sv");
    }

    const errBox = document.getElementById("sv-error-cards");
    errBox.innerHTML = sub.loi_bai_nop.length ? "" : `<p class="muted">Không phát hiện lỗi sai.</p>`;
    sub.loi_bai_nop.forEach((err, idx) => {
        const card = document.createElement("div");
        card.className = "err-card";
        card.id = `sv-err-card-${idx}`;
        card.onmouseenter = () => highlightMarker("sv", idx, true);
        card.onmouseleave = () => highlightMarker("sv", idx, false);
        card.innerHTML = `
            <div class="err-top">
                <span>Lỗi #${idx + 1}: ${escHtml(err.loai_loi)}</span>
                <span class="tag red">Dòng ${err.dong_loi || idx + 1}</span>
            </div>
            <div class="err-fix"><strong>Gợi ý:</strong> ${escHtml(err.goi_y_sua)}</div>
        `;
        errBox.appendChild(card);
    });

    document.getElementById("sv-rubric-table").innerHTML = sub.diem_tieu_chi.map(tc => `
        <tr>
            <td>${escHtml(tc.ten_tieu_chi)}</td>
            <td>${tc.toi_da}đ</td>
            <td><strong>${tc.diem_ai}đ</strong></td>
            <td style="color:var(--green); font-weight:700;">${kq.da_duyet ? tc.diem_gv + "đ" : "--"}</td>
        </tr>
    `).join("");

    document.getElementById("sv-ai-feedback-text").textContent = kq.nhan_xet_ai || "Chưa có nhận xét.";
    document.getElementById("sv-gv-feedback-text").textContent = kq.nhan_xet_gv || "Giảng viên chưa nhập nhận xét.";
}

// ============================================================================
// IMAGE & CODE INSPECTORS
// ============================================================================
function renderMarkers(overlayId, errors, prefix) {
    const overlay = document.getElementById(overlayId);
    overlay.innerHTML = "";
    (errors || []).forEach((err, idx) => {
        const b = err.box || { top: 20, left: 10, width: 35, height: 12 };
        const el = document.createElement("div");
        el.className = `error-box-marker ${err.nguon === "GIANG_VIEN" ? "gv-source" : ""}`;
        el.id = `${prefix}-marker-${idx}`;
        el.style.top = `${b.top}%`; el.style.left = `${b.left}%`;
        el.style.width = `${b.width}%`; el.style.height = `${b.height}%`;
        el.onmouseenter = () => highlightMarker(prefix, idx, true);
        el.onmouseleave = () => highlightMarker(prefix, idx, false);
        el.innerHTML = `<span class="marker-tag">#${idx + 1}${err.nguon === "GIANG_VIEN" ? " (GV)" : ""}</span>`;
        overlay.appendChild(el);
    });
}

function renderCodeInspector(prefix, sub) {
    const meta = document.getElementById(`${prefix}-code-meta`);
    const lineCount = (sub.noi_dung_code || "").split(/\r?\n/).length;
    if (meta) {
        meta.textContent = prefix === "gv"
            ? `Mã nguồn (${(sub.ngon_ngu || "code").toUpperCase()}) • ${lineCount} dòng — Nhấn vào dòng để ghim lỗi`
            : `Mã nguồn (${(sub.ngon_ngu || "code").toUpperCase()}) • ${lineCount} dòng`;
    }

    const errLineMap = new Map();
    (sub.loi_bai_nop || []).forEach((err, idx) => {
        const ln = Number(err.dong_loi) || 1;
        if (!errLineMap.has(ln)) errLineMap.set(ln, []);
        errLineMap.get(ln).push({ err, idx });
    });

    const origLines = (sub.noi_dung_code || "").split(/\r?\n/);
    const fixedLines = (sub.ket_qua_cham?.code_goi_y_sua || sub.noi_dung_code || "").split(/\r?\n/);

    const buildHtml = (lines, mode) => lines.map((line, i) => {
        const ln = i + 1;
        const lineErrs = mode === "orig" ? (errLineMap.get(ln) || []) : [];
        let cls = "code-line";
        let idAttr = "";
        let clickAttr = "";
        let rightBadge = "";

        if (mode === "orig") {
            if (prefix === "gv") {
                cls += " gv-clickable";
                clickAttr = `onclick="gvPinErrorOnCodeLine(${ln})"`;
            }
            if (lineErrs.length > 0) {
                const isGvOnly = lineErrs.every(x => x.err.nguon === "GIANG_VIEN");
                cls += isGvOnly ? " has-error gv-err" : " has-error";
                idAttr = `id="${prefix}-codeline-${lineErrs[0].idx}"`;
                rightBadge = lineErrs.map(x =>
                    `<span class="code-inline-tag ${x.err.nguon === "GIANG_VIEN" ? "gv" : ""}">#${x.idx + 1}${x.err.nguon === "GIANG_VIEN" ? " (GV)" : ""}</span>`
                ).join(" ");
            } else if (prefix === "gv") {
                rightBadge = `<span class="code-add-hint">+ Ghim lỗi</span>`;
            }
        } else if (mode === "fixed" && (origLines[i] ?? "") !== line) {
            cls += " is-fixed";
        }
        return `<div class="${cls}" ${idAttr} ${clickAttr}><span class="ln">${ln}</span><pre>${escHtml(line) || " "}</pre><span>${rightBadge}</span></div>`;
    }).join("");

    document.getElementById(`${prefix}-code-single`).innerHTML = buildHtml(origLines, "orig");
    document.getElementById(`${prefix}-code-orig`).innerHTML = buildHtml(origLines, "orig");
    document.getElementById(`${prefix}-code-fixed`).innerHTML = buildHtml(fixedLines, "fixed");

    applyCodeFontSize(prefix);

    const showDiff = state.showDiff[prefix];
    document.getElementById(`${prefix}-code-diff`).classList.toggle("hidden", !showDiff);
    document.getElementById(`${prefix}-code-single`).classList.toggle("hidden", showDiff);
    document.getElementById(`${prefix}-diff-btn`)?.classList.toggle("active", showDiff);
}

function adjustCodeFont(prefix, delta) {
    state.codeFontSize[prefix] = Math.min(18, Math.max(10.5, +(state.codeFontSize[prefix] + delta).toFixed(1)));
    applyCodeFontSize(prefix);
}

function applyCodeFontSize(prefix) {
    const size = `${state.codeFontSize[prefix]}px`;
    ["single", "orig", "fixed"].forEach(k => {
        const el = document.getElementById(`${prefix}-code-${k}`);
        if (el) el.style.fontSize = size;
    });
}

async function copySuggestedCode(prefix) {
    const sub = prefix === "gv"
        ? state.submissions.find(s => s.ma_bn === state.currentGvSubId)
        : state.submissions.find(s => s.ma_bt === state.currentBtId);
    const text = sub?.ket_qua_cham?.code_goi_y_sua || sub?.noi_dung_code || "";
    if (!text) return;
    try {
        await navigator.clipboard.writeText(text);
        showToast("Đã sao chép mã nguồn đề xuất!", "success");
    } catch {
        showToast("Không thể sao chép tự động.", "error");
    }
}

async function gvPinErrorOnCodeLine(lineNumber) {
    if (!state.currentGvSubId) return;
    const loai_loi = prompt(`Nhập tên lỗi / nhận xét tại Dòng ${lineNumber}:`, `Lỗi tại dòng ${lineNumber}`);
    if (!loai_loi) return;
    const goi_y_sua = prompt("Gợi ý sửa cho sinh viên:", "") || "";

    try {
        const { submission } = await ApiClient.addErrorBox(state.currentGvSubId, {
            loai_loi,
            dong_loi: lineNumber,
            goi_y_sua,
            box: { top: 0, left: 0, width: 0, height: 0 }
        });
        const idx = state.submissions.findIndex(s => s.ma_bn === submission.ma_bn);
        if (idx >= 0) state.submissions[idx] = submission;
        selectGvSubmission(submission.ma_bn);
        showToast(`Đã ghim lỗi tại dòng ${lineNumber}.`, "success");
    } catch (err) {
        showToast(err.message, "error");
    }
}

function toggleCodeDiff(prefix) {
    state.showDiff[prefix] = !state.showDiff[prefix];
    const showDiff = state.showDiff[prefix];
    document.getElementById(`${prefix}-code-diff`).classList.toggle("hidden", !showDiff);
    document.getElementById(`${prefix}-code-single`).classList.toggle("hidden", showDiff);
    document.getElementById(`${prefix}-diff-btn`)?.classList.toggle("active", showDiff);
}

function highlightMarker(prefix, idx, active) {
    document.getElementById(`${prefix}-marker-${idx}`)?.classList.toggle("active-highlight", active);
    document.getElementById(`${prefix}-err-card-${idx}`)?.classList.toggle("active-highlight", active);
    document.getElementById(`${prefix}-codeline-${idx}`)?.classList.toggle("active-highlight", active);
}

function adjustZoom(prefix, delta) {
    state.zoom[prefix] = Math.min(1.8, Math.max(0.6, +(state.zoom[prefix] + delta).toFixed(2)));
    document.getElementById(`${prefix}-image-stage`).style.transform = `scale(${state.zoom[prefix]})`;
    document.getElementById(`${prefix}-zoom-label`).textContent = `${Math.round(state.zoom[prefix] * 100)}%`;
}

function resetZoom(prefix) {
    state.zoom[prefix] = 1;
    const st = document.getElementById(`${prefix}-image-stage`);
    if (st) st.style.transform = "scale(1)";
    const lbl = document.getElementById(`${prefix}-zoom-label`);
    if (lbl) lbl.textContent = "100%";
}

function toggleBoxes(prefix) {
    state.showBoxes[prefix] = !state.showBoxes[prefix];
    document.getElementById(`${prefix}-marker-overlay`)?.classList.toggle("hidden", !state.showBoxes[prefix]);
    document.getElementById(`${prefix}-toggle-box-btn`)?.classList.toggle("active", state.showBoxes[prefix]);
}

// ============================================================================
// 4. INSTRUCTOR GRADING
// ============================================================================
function openGvGradingForAssignment(ma_bt) {
    navigateTool("grading");
    document.getElementById("gv-filter-assignment").value = String(ma_bt);
    renderGvSubmissionList();
    const first = getScopedSubmissions().find(s => s.ma_bt === Number(ma_bt));
    if (first) selectGvSubmission(first.ma_bn);
}

function openGvGradingForSubmission(ma_bn) {
    state.currentGvSubId = Number(ma_bn);
    navigateTool("grading");
    selectGvSubmission(ma_bn);
}

function initGradingPage() {
    const scopedBt = getScopedAssignments();
    const filterSel = document.getElementById("gv-filter-assignment");
    const prevVal = filterSel.value;
    filterSel.innerHTML = `<option value="ALL">Tất cả bài tập (${scopedBt.length})</option>` +
        scopedBt.map(a => `<option value="${a.ma_bt}">${escHtml(a.tieu_de)}</option>`).join("");
    if (scopedBt.some(a => String(a.ma_bt) === prevVal)) filterSel.value = prevVal;

    renderGvSubmissionList();
    const scopedSubs = getScopedSubmissions();
    if (scopedSubs.length > 0) {
        const target = scopedSubs.find(s => s.ma_bn === state.currentGvSubId) || scopedSubs[0];
        selectGvSubmission(target.ma_bn);
    }
}

function renderGvSubmissionList() {
    const filterVal = document.getElementById("gv-filter-assignment").value;
    const statusVal = document.getElementById("gv-filter-status").value;
    const searchVal = (document.getElementById("gv-sub-search").value || "").trim().toLowerCase();

    const filtered = getScopedSubmissions().filter(s => {
        if (filterVal !== "ALL" && s.ma_bt !== Number(filterVal)) return false;
        if (statusVal === "PENDING" && s.ket_qua_cham.da_duyet) return false;
        if (statusVal === "APPROVED" && !s.ket_qua_cham.da_duyet) return false;
        if (searchVal && !`${s.ho_ten_sv} ${s.ma_sv} #${s.ma_bn}`.toLowerCase().includes(searchVal)) return false;
        return true;
    });

    document.getElementById("gv-sub-count").textContent = filtered.length;
    const list = document.getElementById("gv-submission-items");
    list.innerHTML = filtered.length ? "" : `<p class="muted">Không có bài nộp phù hợp.</p>`;

    filtered.forEach(sub => {
        const bt = state.assignments.find(a => a.ma_bt === sub.ma_bt);
        const kq = sub.ket_qua_cham;
        const badge = kq.da_duyet
            ? `<span class="tag green">${kq.diem_cuoi}đ</span>`
            : `<span class="tag amber">AI ${kq.diem_ai}đ</span>`;

        const el = document.createElement("div");
        el.className = `sub-item ${sub.ma_bn === state.currentGvSubId ? "active" : ""}`;
        el.onclick = () => selectGvSubmission(sub.ma_bn);
        el.innerHTML = `
            ${renderSubThumb(sub)}
            <div class="sub-meta">
                <strong>${escHtml(sub.ho_ten_sv)}</strong>
                <small>${escHtml(bt ? bt.tieu_de : "BT #" + sub.ma_bt)}</small>
                <div style="margin-top:4px;">${badge}</div>
            </div>
        `;
        list.appendChild(el);
    });
}

function selectGvSubmission(ma_bn) {
    state.currentGvSubId = Number(ma_bn);
    renderGvSubmissionList();
    const sub = state.submissions.find(s => s.ma_bn === state.currentGvSubId);
    if (!sub) return;

    const bt = state.assignments.find(a => a.ma_bt === sub.ma_bt);
    const kq = sub.ket_qua_cham;

    document.getElementById("gv-active-title").textContent = `${sub.ho_ten_sv} (${sub.ma_sv}) — #${sub.ma_bn}`;
    document.getElementById("gv-active-meta").textContent = `${bt ? bt.tieu_de : ""} • ${fmtDate(sub.thoi_gian_nop)}`;

    const st = document.getElementById("gv-storage-badge");
    st.className = kq.da_duyet ? "tag green" : "tag amber";
    st.textContent = kq.da_duyet ? "Đã duyệt" : "Chờ duyệt";

    const isCode = sub.loai_bai_nop === "CODE";
    document.getElementById("gv-image-inspector").classList.toggle("hidden", isCode);
    document.getElementById("gv-code-inspector").classList.toggle("hidden", !isCode);
    if (isCode) {
        renderCodeInspector("gv", sub);
    } else {
        document.getElementById("gv-result-img").src = sub.duong_dan_tep;
        resetZoom("gv");
        renderMarkers("gv-marker-overlay", sub.loi_bai_nop, "gv");
    }

    document.getElementById("gv-rubric-tbody").innerHTML = sub.diem_tieu_chi.map((tc, idx) => `
        <tr>
            <td>${escHtml(tc.ten_tieu_chi)}</td>
            <td>${tc.toi_da}đ</td>
            <td><strong>${tc.diem_ai}đ</strong></td>
            <td><input type="number" step="0.25" min="0" max="${tc.toi_da}" value="${tc.diem_gv}" style="width:70px; padding:4px; text-align:center; font-weight:700;" onchange="gvUpdateRubricLocal(${idx}, this.value)"></td>
        </tr>
    `).join("");

    const errBox = document.getElementById("gv-error-cards");
    errBox.innerHTML = sub.loi_bai_nop.length ? "" : `<p class="muted">Chưa có lỗi nào.</p>`;
    sub.loi_bai_nop.forEach((err, idx) => {
        const card = document.createElement("div");
        card.className = "err-card";
        card.id = `gv-err-card-${idx}`;
        card.onmouseenter = () => highlightMarker("gv", idx, true);
        card.onmouseleave = () => highlightMarker("gv", idx, false);
        card.innerHTML = `
            <div class="err-top">
                <span>Lỗi #${idx + 1}: ${escHtml(err.loai_loi)} (Dòng ${err.dong_loi || idx + 1})</span>
                <button type="button" class="btn-danger-ghost" onclick="gvDeleteError(${err.ma_loi})"><i class="fa-solid fa-trash"></i></button>
            </div>
            <div class="err-fix"><strong>Gợi ý:</strong> ${escHtml(err.goi_y_sua)}</div>
        `;
        errBox.appendChild(card);
    });

    document.getElementById("gv-ai-comment").value = kq.nhan_xet_ai || "";
    document.getElementById("gv-teacher-comment").value = kq.nhan_xet_gv || "";
    document.getElementById("gv-ai-total-lbl").textContent = `${Number(kq.diem_ai).toFixed(1)} / 10`;
    document.getElementById("gv-final-score-input").value = kq.diem_cuoi !== null ? kq.diem_cuoi : kq.diem_ai;
}

function gvUpdateRubricLocal(idx, val) {
    const sub = state.submissions.find(s => s.ma_bn === state.currentGvSubId);
    if (!sub) return;
    sub.diem_tieu_chi[idx].diem_gv = Math.max(0, Math.min(sub.diem_tieu_chi[idx].toi_da, parseFloat(val) || 0));
    const total = sub.diem_tieu_chi.reduce((s, i) => s + Number(i.diem_gv), 0);
    document.getElementById("gv-final-score-input").value = total.toFixed(2);
}

function gvKeepAiScore() {
    const sub = state.submissions.find(s => s.ma_bn === state.currentGvSubId);
    if (!sub) return;
    sub.diem_tieu_chi.forEach(tc => { tc.diem_gv = tc.diem_ai; });
    document.getElementById("gv-final-score-input").value = sub.ket_qua_cham.diem_ai;
    selectGvSubmission(state.currentGvSubId);
}

async function gvApproveAndSave() {
    const sub = state.submissions.find(s => s.ma_bn === state.currentGvSubId);
    if (!sub) return;
    try {
        const { submission } = await ApiClient.approveGrading(sub.ma_bn, {
            diem_cuoi: parseFloat(document.getElementById("gv-final-score-input").value) || 0,
            nhan_xet_ai: document.getElementById("gv-ai-comment").value.trim(),
            nhan_xet_gv: document.getElementById("gv-teacher-comment").value.trim(),
            diem_tieu_chi: sub.diem_tieu_chi
        });
        const idx = state.submissions.findIndex(s => s.ma_bn === submission.ma_bn);
        if (idx >= 0) state.submissions[idx] = submission;
        selectGvSubmission(submission.ma_bn);
        showToast(`Đã lưu & công bố điểm (${submission.ket_qua_cham.diem_cuoi}đ)`, "success");
    } catch (err) { showToast(err.message, "error"); }
}

async function gvRescanWithAI() {
    if (!state.currentGvSubId) return;
    setLoading(true, "Đang phân tích lại bài nộp...", "Đang cập nhật điểm và vị trí lỗi.");
    try {
        const { submission } = await ApiClient.rescanSubmission(state.currentGvSubId);
        const idx = state.submissions.findIndex(s => s.ma_bn === submission.ma_bn);
        if (idx >= 0) state.submissions[idx] = submission;
        selectGvSubmission(submission.ma_bn);
        showToast("Đã quét lại hoàn tất!", "success");
    } catch (err) { showToast(err.message, "error"); }
    finally { setLoading(false); }
}

async function gvPinErrorOnImage(event) {
    if (!state.currentGvSubId) return;
    const stage = document.getElementById("gv-image-stage");
    const rect = stage.getBoundingClientRect();
    const clickX = ((event.clientX - rect.left) / rect.width) * 100;
    const clickY = ((event.clientY - rect.top) / rect.height) * 100;

    const loai_loi = prompt("Nhập tên lỗi tại vị trí vừa chọn:", "Lỗi do giảng viên bổ sung");
    if (!loai_loi) return;
    const goi_y_sua = prompt("Gợi ý sửa lỗi:", "") || "";

    try {
        const { submission } = await ApiClient.addErrorBox(state.currentGvSubId, {
            loai_loi, goi_y_sua,
            box: { top: Math.max(1, Math.min(84, +(clickY - 6).toFixed(2))), left: Math.max(1, Math.min(68, +(clickX - 15).toFixed(2))), width: 30, height: 12 }
        });
        const idx = state.submissions.findIndex(s => s.ma_bn === submission.ma_bn);
        if (idx >= 0) state.submissions[idx] = submission;
        selectGvSubmission(submission.ma_bn);
        showToast("Đã ghim lỗi mới.", "success");
    } catch (err) { showToast(err.message, "error"); }
}

async function gvDeleteError(ma_loi) {
    try {
        const { submission } = await ApiClient.deleteErrorBox(state.currentGvSubId, ma_loi);
        const idx = state.submissions.findIndex(s => s.ma_bn === submission.ma_bn);
        if (idx >= 0) state.submissions[idx] = submission;
        selectGvSubmission(submission.ma_bn);
        showToast("Đã xóa lỗi.", "success");
    } catch (err) { showToast(err.message, "error"); }
}

// ============================================================================
// 5. GRADEBOOK, ANALYTICS, CREATE ASSIGNMENT, ADMIN
// ============================================================================
function renderGradebookTable() {
    const isGv = state.user.vai_tro === "GIANG_VIEN" || state.user.vai_tro === "ADMIN";
    document.getElementById("gradebook-gv-actions").classList.toggle("hidden", !isGv);

    const subs = getScopedSubmissions();
    const tbody = document.getElementById("gradebook-tbody");
    if (!subs.length) {
        tbody.innerHTML = `<tr><td colspan="8" class="muted" style="text-align:center; padding:24px;">Chưa có dữ liệu điểm.</td></tr>`;
        return;
    }

    tbody.innerHTML = subs.map(sub => {
        const bt = state.assignments.find(a => a.ma_bt === sub.ma_bt);
        const kq = sub.ket_qua_cham;
        const openFn = state.user.vai_tro === "SINH_VIEN"
            ? `openStudentAssignmentDetail(${sub.ma_bt}, 'result')`
            : `openGvGradingForSubmission(${sub.ma_bn})`;
        return `
            <tr>
                <td><strong>#${sub.ma_bn}</strong></td>
                <td>${renderSubThumb(sub)}</td>
                <td><strong>${escHtml(sub.ho_ten_sv)}</strong><br><small class="muted">${escHtml(sub.ma_sv)}</small></td>
                <td>${escHtml(bt ? bt.tieu_de : "BT #" + sub.ma_bt)}</td>
                <td><strong>${kq.diem_ai}đ</strong></td>
                <td style="color:var(--green); font-weight:700;">${kq.da_duyet ? kq.diem_cuoi + "đ" : "--"}</td>
                <td><span class="tag ${kq.da_duyet ? "green" : "amber"}">${kq.da_duyet ? "Đã duyệt" : "Chờ duyệt"}</span></td>
                <td class="text-right"><button type="button" class="btn btn-outline btn-sm" onclick="${openFn}">Chi tiết</button></td>
            </tr>
        `;
    }).join("");
}

async function loadAnalyticsDashboard() {
    try {
        const data = await ApiClient.getAnalyticsOverview();
        const k = data.kpis;
        document.getElementById("an-total-sub").textContent = k.totalSubmissions;
        document.getElementById("an-approval-rate").textContent = `${k.approvalRate}%`;
        document.getElementById("an-avg-score").textContent = `${k.avgScore}`;
        document.getElementById("an-total-errors").textContent = k.totalErrors;
        document.getElementById("an-type-summary").textContent = `Ảnh: ${data.byType.IMAGE} • Mã nguồn: ${data.byType.CODE}`;

        const maxBucket = Math.max(1, ...data.scoreDistribution.map(b => b.count));
        document.getElementById("an-score-chart").innerHTML = data.scoreDistribution.map(b => `
            <div class="bar-row">
                <span>${b.label}</span>
                <div class="bar-track"><div class="bar-fill" style="width:${Math.round((b.count / maxBucket) * 100)}%"></div></div>
                <strong class="text-right">${b.count}</strong>
            </div>
        `).join("");

        const maxErr = Math.max(1, ...data.topErrors.map(e => e.count));
        document.getElementById("an-top-errors").innerHTML = data.topErrors.length
            ? data.topErrors.map(e => `
                <div class="bar-row wide-label">
                    <span title="${escHtml(e.name)}" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(e.name)}</span>
                    <div class="bar-track"><div class="bar-fill red" style="width:${Math.round((e.count / maxErr) * 100)}%"></div></div>
                    <strong class="text-right">${e.count}</strong>
                </div>
            `).join("")
            : `<p class="muted">Chưa có dữ liệu lỗi.</p>`;

        document.getElementById("an-per-assignment-tbody").innerHTML = data.perAssignment.map(a => `
            <tr>
                <td><strong>${escHtml(a.tieu_de)}</strong></td>
                <td>${fmtDate(a.han_nop)}</td>
                <td>${a.so_bai_nop}</td>
                <td>${a.so_da_duyet}</td>
                <td><strong>${a.diem_tb !== null ? a.diem_tb + " / 10" : "--"}</strong></td>
            </tr>
        `).join("");
    } catch (err) { showToast(err.message, "error"); }
}

async function exportScoresCsv() {
    try {
        await ApiClient.exportScoresCsv();
        showToast("Đã tải xuống bang-diem-edugrade.csv", "success");
    } catch (err) { showToast(err.message, "error"); }
}

async function gvGenerateAssignmentWithAI() {
    const topic = document.getElementById("ai-gen-topic").value.trim();
    const language = document.getElementById("ai-gen-lang").value;
    const difficulty = document.getElementById("ai-gen-diff").value;
    const sourceMaterial = document.getElementById("ai-gen-material").value.trim();
    if (!topic && !sourceMaterial) { showToast("Vui lòng nhập chủ đề hoặc nội dung tài liệu.", "error"); return; }

    setLoading(true, "Đang tạo đề bài...", "Hệ thống đang soạn đề, đáp án tham khảo và thang điểm 10.");
    try {
        const { draft } = await ApiClient.generateAssignmentWithAI({ topic, language, difficulty, sourceMaterial });
        document.getElementById("new-bt-title").value = draft.tieu_de || "";
        document.getElementById("new-bt-desc").value = draft.mo_ta || "";
        document.getElementById("new-bt-answer").value = draft.dap_an_chuan || "";
        if (Array.isArray(draft.tieu_chi)) {
            draft.tieu_chi.slice(0, 3).forEach((tc, i) => {
                document.getElementById(`r-name-${i + 1}`).value = tc.ten_tieu_chi;
                document.getElementById(`r-max-${i + 1}`).value = tc.diem_toi_da;
            });
        }
        showToast("Đã điền đề bài gợi ý. Bạn có thể chỉnh sửa trước khi phát hành.", "success");
    } catch (err) { showToast(err.message, "error"); }
    finally { setLoading(false); }
}

async function gvCreateAssignment(e) {
    e.preventDefault();
    try {
        await ApiClient.createAssignment({
            ma_lop: Number(document.getElementById("new-bt-class").value),
            tieu_de: document.getElementById("new-bt-title").value.trim(),
            mo_ta: document.getElementById("new-bt-desc").value.trim(),
            dap_an_chuan: document.getElementById("new-bt-answer").value.trim(),
            han_nop: document.getElementById("new-bt-deadline").value,
            tieu_chi: [
                { ten_tieu_chi: document.getElementById("r-name-1").value, diem_toi_da: Number(document.getElementById("r-max-1").value) },
                { ten_tieu_chi: document.getElementById("r-name-2").value, diem_toi_da: Number(document.getElementById("r-max-2").value) },
                { ten_tieu_chi: document.getElementById("r-name-3").value, diem_toi_da: Number(document.getElementById("r-max-3").value) }
            ]
        });
        document.getElementById("new-bt-title").value = "";
        document.getElementById("new-bt-desc").value = "";
        document.getElementById("new-bt-answer").value = "";
        await refreshCoreData();
        navigateTool("assignments");
        showToast("Đã phát hành bài tập mới!", "success");
    } catch (err) { showToast(err.message, "error"); }
}

async function resetDemoDatabase() {
    if (!confirm("Khôi phục dữ liệu mẫu cục bộ?")) return;
    try {
        const res = await ApiClient.resetDemo();
        await refreshCoreData();
        renderGradebookTable();
        showToast(res.message, "success");
    } catch (err) { showToast(err.message, "error"); }
}

async function loadAdminWorkspace() {
    const data = await ApiClient.getAdminDashboard();
    document.getElementById("adm-stat-users").textContent = data.stats.users;
    document.getElementById("adm-stat-bt").textContent = data.stats.assignments;
    document.getElementById("adm-stat-sub").textContent = data.stats.submissions;
    document.getElementById("adm-stat-approved").textContent = data.stats.approved;

    document.getElementById("admin-user-tbody").innerHTML = data.accounts.map(acc => `
        <tr>
            <td>#${acc.ma_tk}</td>
            <td><strong>${escHtml(acc.ten_dang_nhap)}</strong></td>
            <td>${escHtml(acc.ho_ten)}</td>
            <td><span class="tag blue">${acc.vai_tro}</span></td>
            <td><span class="tag ${acc.trang_thai ? "green" : "red"}">${acc.trang_thai ? "Hoạt động" : "Đã khóa"}</span></td>
            <td><button type="button" class="btn btn-outline btn-sm" onclick="adminToggleLock(${acc.ma_tk})" ${acc.ten_dang_nhap === "admin" ? "disabled" : ""}>${acc.trang_thai ? "Khóa" : "Mở khóa"}</button></td>
        </tr>
    `).join("");

    document.getElementById("admin-session-list").innerHTML = data.sessions.length
        ? data.sessions.map(s => `<div class="session-item"><strong>${escHtml(s.user)}</strong> <span class="tag blue">${s.role}</span><br><small class="muted">${fmtDate(s.time)}</small></div>`).join("")
        : `<p class="muted">Chưa có phiên đăng nhập.</p>`;
}

async function adminCreateAccount(e) {
    e.preventDefault();
    try {
        await ApiClient.createAccount({
            ten_dang_nhap: document.getElementById("adm-user").value.trim(),
            ho_ten: document.getElementById("adm-name").value.trim(),
            vai_tro: document.getElementById("adm-role").value,
            mat_khau: "123"
        });
        document.getElementById("adm-user").value = "";
        document.getElementById("adm-name").value = "";
        await loadAdminWorkspace();
        showToast("Đã tạo tài khoản mới (mật khẩu: 123)", "success");
    } catch (err) { showToast(err.message, "error"); }
}

async function adminToggleLock(ma_tk) {
    try {
        await ApiClient.toggleAccountLock(ma_tk);
        await loadAdminWorkspace();
        showToast("Đã cập nhật trạng thái tài khoản.", "success");
    } catch (err) { showToast(err.message, "error"); }
}

// ============================================================================
// 6. CHATBOT
// ============================================================================
async function initChatbot() {
    const chips = document.getElementById("cb-chips");
    const role = state.user?.vai_tro;
    if (role === "SINH_VIEN") {
        chips.innerHTML = `
            <button onclick="askQuick('Xem điểm của tôi')">Điểm của tôi</button>
            <button onclick="askQuick('Giải thích lỗi trên bài nộp gần nhất')">Giải thích lỗi</button>
            <button onclick="askQuick('Kiểm tra hạn nộp bài tập')">Hạn nộp</button>
        `;
    } else if (role === "GIANG_VIEN") {
        chips.innerHTML = `
            <button onclick="askQuick('Bài nộp nào chưa duyệt?')">Bài chưa duyệt</button>
            <button onclick="askQuick('Thống kê điểm lớp')">Thống kê lớp</button>
        `;
    } else {
        chips.innerHTML = `<button onclick="askQuick('Thống kê hệ thống')">Thống kê hệ thống</button>`;
    }

    try {
        const { messages } = await ApiClient.getChatHistory();
        const box = document.getElementById("cb-messages");
        if (!messages.length) {
            box.innerHTML = `<div class="cb-msg bot"><div class="cb-bubble">Xin chào ${escHtml(state.user.ho_ten)}. Bạn cần tra cứu điểm, hạn nộp hay giải thích lỗi bài làm?</div></div>`;
        } else {
            box.innerHTML = "";
            messages.forEach(m => appendChatBubble(m.vai_tro_gui, m.noi_dung, m.ai_provider));
        }
    } catch { /* ignore */ }
}

function toggleChatbot() {
    const panel = document.getElementById("chatbot-panel");
    panel.classList.toggle("hidden");
    if (!panel.classList.contains("hidden")) {
        const box = document.getElementById("cb-messages");
        box.scrollTop = box.scrollHeight;
    }
}

function renderChatMarkdown(raw) {
    let html = escHtml(raw || "");
    // Code blocks ```lang\n...\n```
    html = html.replace(/```(?:\w+)?\n([\s\S]*?)```/g, (_, code) =>
        `<pre class="cb-code-block">${code.trim()}</pre>`
    );
    // Inline code `...`
    html = html.replace(/`([^`]+)`/g, '<code class="cb-inline-code">$1</code>');
    // Bold **...**
    html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    // Line breaks
    html = html.replace(/\n/g, "<br>");
    return html;
}

function appendChatBubble(who, text) {
    const box = document.getElementById("cb-messages");
    const wrap = document.createElement("div");
    wrap.className = `cb-msg ${who}`;
    const bubble = document.createElement("div");
    bubble.className = "cb-bubble";
    if (who === "bot") {
        bubble.innerHTML = renderChatMarkdown(text);
    } else {
        bubble.textContent = text;
    }
    wrap.appendChild(bubble);
    box.appendChild(wrap);
    box.scrollTop = box.scrollHeight;
    return wrap;
}

function askQuick(q) {
    document.getElementById("cb-input").value = q;
    submitChatMessage({ preventDefault() {} });
}

async function submitChatMessage(e) {
    e.preventDefault();
    const input = document.getElementById("cb-input");
    const text = input.value.trim();
    if (!text) return;

    input.value = "";
    appendChatBubble("user", text);

    const box = document.getElementById("cb-messages");
    const typing = document.createElement("div");
    typing.className = "cb-msg bot";
    typing.innerHTML = `<div class="cb-bubble cb-typing">Đang trả lời...</div>`;
    box.appendChild(typing);
    box.scrollTop = box.scrollHeight;

    const activeSubId = state.user?.vai_tro === "GIANG_VIEN"
        ? state.currentGvSubId
        : (state.submissions.find(s => s.ma_bt === state.currentBtId)?.ma_bn || null);

    try {
        const res = await ApiClient.sendChatMessage(text, activeSubId);
        typing.remove();
        appendChatBubble("bot", res.reply);
    } catch (err) {
        typing.remove();
        appendChatBubble("bot", `Lỗi: ${err.message}`);
    }
}

async function clearChatHistory() {
    await ApiClient.clearChatHistory();
    await initChatbot();
    showToast("Đã xóa lịch sử trò chuyện.", "success");
}

initApp();
