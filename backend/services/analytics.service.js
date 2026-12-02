const repo = require("../repositories/data.repository");

async function getOverview() {
    const [assignments, submissions, accounts] = await Promise.all([
        repo.getAllAssignments(),
        repo.getAllSubmissions(),
        repo.getAllAccounts()
    ]);

    const students = accounts.filter(a => a.vai_tro === "SINH_VIEN");
    const approvedSubs = submissions.filter(s => s.ket_qua_cham.da_duyet);
    const activeScores = submissions.map(s =>
        s.ket_qua_cham.da_duyet && s.ket_qua_cham.diem_cuoi !== null
            ? Number(s.ket_qua_cham.diem_cuoi)
            : Number(s.ket_qua_cham.diem_ai || 0)
    );

    const avgScore = activeScores.length
        ? +(activeScores.reduce((a, b) => a + b, 0) / activeScores.length).toFixed(2)
        : 0;

    // Phân bố điểm theo 4 mức
    const buckets = [
        { label: "Dưới 5.0", min: 0, max: 4.99, count: 0 },
        { label: "5.0 – 6.9", min: 5, max: 6.99, count: 0 },
        { label: "7.0 – 8.4", min: 7, max: 8.49, count: 0 },
        { label: "8.5 – 10", min: 8.5, max: 10.1, count: 0 }
    ];
    activeScores.forEach(sc => {
        const b = buckets.find(x => sc >= x.min && sc <= x.max);
        if (b) b.count++;
    });

    // Top lỗi hay mắc nhất
    const errorCounts = new Map();
    let totalErrors = 0;
    submissions.forEach(sub => {
        (sub.loi_bai_nop || []).forEach(err => {
            totalErrors++;
            const key = (err.loai_loi || "Lỗi khác").trim();
            errorCounts.set(key, (errorCounts.get(key) || 0) + 1);
        });
    });

    const topErrors = Array.from(errorCounts.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 6);

    // Thống kê theo từng bài tập
    const perAssignment = assignments.map(bt => {
        const subs = submissions.filter(s => s.ma_bt === bt.ma_bt);
        const approved = subs.filter(s => s.ket_qua_cham.da_duyet);
        const scores = subs.map(s =>
            s.ket_qua_cham.da_duyet && s.ket_qua_cham.diem_cuoi !== null
                ? Number(s.ket_qua_cham.diem_cuoi)
                : Number(s.ket_qua_cham.diem_ai || 0)
        );
        const avg = scores.length ? +(scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2) : null;
        return {
            ma_bt: bt.ma_bt,
            tieu_de: bt.tieu_de,
            han_nop: bt.han_nop,
            so_bai_nop: subs.length,
            so_da_duyet: approved.length,
            diem_tb: avg
        };
    });

    const byType = {
        IMAGE: submissions.filter(s => (s.loai_bai_nop || "IMAGE") === "IMAGE").length,
        CODE: submissions.filter(s => s.loai_bai_nop === "CODE").length
    };

    return {
        kpis: {
            totalStudents: students.length,
            totalAssignments: assignments.length,
            totalSubmissions: submissions.length,
            approvedSubmissions: approvedSubs.length,
            approvalRate: submissions.length ? Math.round((approvedSubs.length / submissions.length) * 100) : 0,
            avgScore,
            totalErrors
        },
        scoreDistribution: buckets.map(({ label, count }) => ({ label, count })),
        topErrors,
        perAssignment,
        byType
    };
}

function escapeCsvCell(val) {
    const str = String(val ?? "").replace(/\r?\n/g, " ");
    if (/[",]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
}

async function buildScoresCsv() {
    const [assignments, submissions] = await Promise.all([
        repo.getAllAssignments(),
        repo.getAllSubmissions()
    ]);
    const btMap = new Map(assignments.map(a => [a.ma_bt, a.tieu_de]));

    const header = [
        "Ma_Bai_Nop",
        "Ma_SV",
        "Ho_Ten_SV",
        "Bai_Tap",
        "Hinh_Thuc",
        "Thoi_Gian_Nop",
        "Diem_AI",
        "Diem_Chinh_Thuc",
        "Trang_Thai",
        "So_Loi",
        "Nhan_Xet_GV"
    ];

    const rows = submissions.map(s => {
        const kq = s.ket_qua_cham;
        return [
            s.ma_bn,
            s.ma_sv,
            s.ho_ten_sv,
            btMap.get(s.ma_bt) || `BT #${s.ma_bt}`,
            s.loai_bai_nop === "CODE" ? `Code (${s.ngon_ngu || "text"})` : "Ảnh",
            s.thoi_gian_nop,
            kq.diem_ai,
            kq.da_duyet && kq.diem_cuoi !== null ? kq.diem_cuoi : "",
            kq.da_duyet ? "Đã duyệt" : "Chờ duyệt",
            (s.loi_bai_nop || []).length,
            kq.nhan_xet_gv || ""
        ].map(escapeCsvCell).join(",");
    });

    // UTF-8 BOM để mở trực tiếp trên Excel không bị lỗi font tiếng Việt
    return "\uFEFF" + [header.join(","), ...rows].join("\r\n");
}

module.exports = {
    getOverview,
    buildScoresCsv
};
