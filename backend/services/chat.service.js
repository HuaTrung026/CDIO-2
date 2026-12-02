const repo = require("../repositories/data.repository");
const aiService = require("./ai.service");

async function buildContextForUser(user, activeSubId) {
    const [assignments, submissions, accounts] = await Promise.all([
        repo.getAllAssignments(),
        user.vai_tro === "SINH_VIEN"
            ? repo.getAllSubmissions({ ma_sv: user.ma_sv })
            : repo.getAllSubmissions(),
        user.vai_tro === "ADMIN" ? repo.getAllAccounts() : Promise.resolve([])
    ]);

    const btMap = new Map(assignments.map(a => [a.ma_bt, a.tieu_de]));
    const activeSub = submissions.find(s => s.ma_bn === Number(activeSubId)) || submissions[0] || null;

    const summary = {
        nguoi_dung: {
            ho_ten: user.ho_ten,
            vai_tro: user.vai_tro,
            ma_sv: user.ma_sv,
            ma_gv: user.ma_gv
        },
        thoi_gian_hien_tai: new Date().toISOString(),
        danh_sach_bai_tap: assignments.map(b => {
            const mySub = user.vai_tro === "SINH_VIEN"
                ? submissions.find(s => s.ma_bt === b.ma_bt)
                : null;
            return {
                ma_bt: b.ma_bt,
                tieu_de: b.tieu_de,
                han_nop: b.han_nop,
                ...(user.vai_tro === "SINH_VIEN" ? {
                    trang_thai_sv: mySub
                        ? (mySub.ket_qua_cham.da_duyet ? `Đã duyệt (${mySub.ket_qua_cham.diem_cuoi}đ)` : `Đã nộp - Chờ duyệt (AI: ${mySub.ket_qua_cham.diem_ai}đ)`)
                        : "Chưa nộp"
                } : {
                    so_bai_nop: submissions.filter(s => s.ma_bt === b.ma_bt).length
                })
            };
        }),
        danh_sach_bai_nop: submissions.map(s => ({
            ma_bn: s.ma_bn,
            bai_tap: btMap.get(s.ma_bt) || `BT #${s.ma_bt}`,
            sinh_vien: `${s.ho_ten_sv} (${s.ma_sv})`,
            loai: s.loai_bai_nop || "IMAGE",
            diem_ai: s.ket_qua_cham.diem_ai,
            diem_cuoi: s.ket_qua_cham.diem_cuoi,
            da_duyet: s.ket_qua_cham.da_duyet,
            so_loi: (s.loi_bai_nop || []).length
        })),
        bai_nop_chi_tiet_dang_xem: activeSub ? {
            ma_bn: activeSub.ma_bn,
            bai_tap: btMap.get(activeSub.ma_bt) || `BT #${activeSub.ma_bt}`,
            sinh_vien: activeSub.ho_ten_sv,
            diem_ai: activeSub.ket_qua_cham.diem_ai,
            diem_cuoi: activeSub.ket_qua_cham.diem_cuoi,
            da_duyet: activeSub.ket_qua_cham.da_duyet,
            nhan_xet_ai: activeSub.ket_qua_cham.nhan_xet_ai,
            nhan_xet_gv: activeSub.ket_qua_cham.nhan_xet_gv,
            loi_bai_nop: (activeSub.loi_bai_nop || []).map(l => ({
                dong: l.dong_loi,
                loi: l.loai_loi,
                goi_y: l.goi_y_sua
            }))
        } : null
    };

    if (user.vai_tro === "ADMIN") {
        summary.tong_tai_khoan = accounts.length;
        summary.tai_khoan_bi_khoa = accounts
            .filter(a => !a.trang_thai)
            .map(a => `${a.ten_dang_nhap} (${a.ho_ten})`);
    }

    const systemContext = `Bạn là trợ lý học tập chính thức của hệ thống EduGrade LMS.
Nguyên tắc trả lời BẮT BUỘC:
1. PHẠM VI HỖ TRỢ (Guardrail): Chỉ trả lời các câu hỏi liên quan đến hệ thống EduGrade (điểm số, hạn nộp, bài tập, lỗi bài nộp) hoặc kiến thức lập trình / cơ sở dữ liệu (Python, C#, SQL, JavaScript, C++, ERD). Nếu người dùng hỏi chuyện ngoài lề không liên quan (VD: đố vui, tính toán vặt như 1+1, thời tiết, tán gẫu, tin tức...), hãy từ chối ngắn gọn, lịch sự trong 1 câu và nhắc họ đặt câu hỏi về bài tập hoặc lập trình.
2. KHÔNG làm hộ trọn vẹn bài tập cho sinh viên — chỉ giải thích lỗi sai và gợi ý hướng sửa.
3. Đi thẳng vào nội dung, KHÔNG chào lại tên/MSSV ở mỗi tin nhắn.
4. Trả lời ngắn gọn, tự nhiên; chỉ dùng gạch đầu dòng khi liệt kê từ 2 mục trở lên (câu trả lời 1 ý thì viết câu bình thường, không đặt dấu "-" ở đầu). Hạn chế emoji.
5. Khi tra cứu bài nộp, điểm, hạn nộp: chỉ dùng đúng dữ liệu thật trong JSON bên dưới, không bỏ sót và tuyệt đối không bịa.

DỮ LIỆU HỆ THỐNG HIỆN TẠI:
${JSON.stringify(summary)}`;

    return { systemContext };
}

function normalizeVn(str) {
    return (str || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
}

function fmtVnDate(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso || "");
    return d.toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

// Fast-Path: Trả lời trực tiếp từ CSDL cho câu tra cứu dữ liệu thuần túy (không tốn quota Gemini)
async function tryFastDbReply(user, rawMsg) {
    const q = normalizeVn(rawMsg);

    // 1. SV xem điểm
    if (user.vai_tro === "SINH_VIEN" && (q === "xem diem cua toi" || q === "diem cua toi")) {
        const [assignments, subs] = await Promise.all([
            repo.getAllAssignments(),
            repo.getAllSubmissions({ ma_sv: user.ma_sv })
        ]);
        if (!subs.length) return "Bạn chưa nộp bài tập nào.";
        const btMap = new Map(assignments.map(a => [a.ma_bt, a.tieu_de]));
        const lines = subs.map(s => {
            const kq = s.ket_qua_cham;
            const st = kq.da_duyet ? `Chính thức **${kq.diem_cuoi}/10**` : `Chờ duyệt (AI: **${kq.diem_ai}/10**)`;
            return `- **${btMap.get(s.ma_bt) || "BT #" + s.ma_bt}** (\`#${s.ma_bn}\`): ${st}`;
        });
        return `**Bảng điểm của bạn:**\n${lines.join("\n")}`;
    }

    // 2. SV kiểm tra hạn nộp
    if (user.vai_tro === "SINH_VIEN" && (q === "kiem tra han nop bai tap" || q === "han nop" || q === "han nop bai tap")) {
        const [assignments, subs] = await Promise.all([
            repo.getAllAssignments(),
            repo.getAllSubmissions({ ma_sv: user.ma_sv })
        ]);
        if (!assignments.length) return "Hiện chưa có bài tập nào.";
        const lines = assignments.map(b => {
            const sub = subs.find(s => s.ma_bt === b.ma_bt);
            const st = sub ? (sub.ket_qua_cham.da_duyet ? "Đã duyệt" : "Đã nộp") : "Chưa nộp";
            return `- **${b.tieu_de}** — Hạn: \`${fmtVnDate(b.han_nop)}\` (${st})`;
        });
        return `**Hạn nộp bài tập:**\n${lines.join("\n")}`;
    }

    // 3. GV xem bài chưa duyệt
    if (user.vai_tro === "GIANG_VIEN" && (q === "bai nop nao chua duyet?" || q === "bai chua duyet")) {
        const [assignments, subs] = await Promise.all([
            repo.getAllAssignments(),
            repo.getAllSubmissions()
        ]);
        const pending = subs.filter(s => !s.ket_qua_cham.da_duyet);
        if (!pending.length) return "Tất cả bài nộp đều đã được duyệt.";
        const btMap = new Map(assignments.map(a => [a.ma_bt, a.tieu_de]));
        const lines = pending.map(s =>
            `- \`#${s.ma_bn}\` **${s.ho_ten_sv}** — ${btMap.get(s.ma_bt) || "BT #" + s.ma_bt} (AI: **${s.ket_qua_cham.diem_ai}đ**, ${(s.loi_bai_nop || []).length} lỗi)`
        );
        return `**Có ${pending.length} bài nộp chưa duyệt:**\n${lines.join("\n")}`;
    }

    // 4. GV thống kê điểm lớp
    if (user.vai_tro === "GIANG_VIEN" && (q === "thong ke diem lop" || q === "thong ke lop")) {
        const subs = await repo.getAllSubmissions();
        const approved = subs.filter(s => s.ket_qua_cham.da_duyet);
        const scores = subs.map(s => s.ket_qua_cham.da_duyet && s.ket_qua_cham.diem_cuoi !== null ? Number(s.ket_qua_cham.diem_cuoi) : Number(s.ket_qua_cham.diem_ai || 0));
        const avg = scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2) : "0.00";
        return `**Thống kê lớp học:**\n- Tổng bài nộp: **${subs.length}**\n- Đã duyệt: **${approved.length}** | Chờ duyệt: **${subs.length - approved.length}**\n- Điểm trung bình: **${avg} / 10**`;
    }

    // 5. Admin thống kê hệ thống
    if (user.vai_tro === "ADMIN" && (q === "thong ke he thong" || q === "thong ke he thong hien tai")) {
        const [accounts, assignments, subs] = await Promise.all([
            repo.getAllAccounts(),
            repo.getAllAssignments(),
            repo.getAllSubmissions()
        ]);
        const locked = accounts.filter(a => !a.trang_thai).length;
        return `**Tổng quan hệ thống:**\n- Tài khoản: **${accounts.length}** (Đang khóa: **${locked}**)\n- Bài tập: **${assignments.length}**\n- Bài nộp: **${subs.length}** (Đã duyệt: **${subs.filter(s => s.ket_qua_cham.da_duyet).length}**)`;
    }

    return null;
}

async function sendMessage({ user, message, activeSubId }) {
    if (!message || !message.trim()) {
        const err = new Error("Nội dung tin nhắn không được để trống.");
        err.status = 400;
        throw err;
    }

    const cleanMsg = message.trim();
    const history = await repo.getChatHistory(user.ma_tk, 16);
    await repo.appendChatMessage({
        ma_tk: user.ma_tk,
        vai_tro_gui: "user",
        noi_dung: cleanMsg
    });

    // Ưu tiên Fast-Path từ DB cho các câu tra cứu mẫu -> 0 tốn API Gemini
    const fastReply = await tryFastDbReply(user, cleanMsg);
    let reply;
    let provider;

    if (fastReply) {
        reply = fastReply;
        provider = "db-fast-path";
    } else {
        const { systemContext } = await buildContextForUser(user, activeSubId);
        const aiRes = await aiService.generateChatReply({
            systemContext,
            userMessage: cleanMsg,
            history
        });
        reply = aiRes.reply;
        provider = aiRes.provider;
    }

    const savedBot = await repo.appendChatMessage({
        ma_tk: user.ma_tk,
        vai_tro_gui: "bot",
        noi_dung: reply,
        ai_provider: provider
    });

    return {
        reply: savedBot.noi_dung,
        provider: savedBot.ai_provider,
        thoi_gian: savedBot.thoi_gian
    };
}

module.exports = {
    sendMessage
};
