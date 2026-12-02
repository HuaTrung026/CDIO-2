const fs = require("fs");
const path = require("path");

const DATA_DIR = process.env.VERCEL ? "/tmp/edugrade-data" : path.resolve(__dirname, "../data");
const DB_FILE = path.join(DATA_DIR, "local-db.json");

function buildSampleSvgImage(presetType) {
    if (presetType === "python_hello") {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="260" viewBox="0 0 760 260">
            <rect width="760" height="260" rx="10" fill="#1e293b"/>
            <rect width="760" height="36" fill="#0f172a"/>
            <circle cx="22" cy="18" r="6" fill="#ff5f56"/>
            <circle cx="42" cy="18" r="6" fill="#ffbd2e"/>
            <circle cx="62" cy="18" r="6" fill="#27c93f"/>
            <text x="90" y="23" fill="#94a3b8" font-family="monospace" font-size="13">main.py - Bài nộp của Sinh viên</text>
            <text x="25" y="95" fill="#64748b" font-family="monospace" font-size="20">1</text>
            <text x="65" y="95" fill="#f8fafc" font-family="monospace" font-size="26" font-weight="bold">print(Hello World)</text>
            <text x="25" y="155" fill="#64748b" font-family="monospace" font-size="20">2</text>
            <text x="65" y="155" fill="#93c5fd" font-family="monospace" font-size="22">x = 10 / 0</text>
            <text x="25" y="215" fill="#64748b" font-family="monospace" font-size="16">3</text>
            <text x="65" y="215" fill="#6ee7b7" font-family="monospace" font-size="16"># Kết thúc chương trình</text>
        </svg>`;
        return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
    }

    if (presetType === "erd_diagram") {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="780" height="340" viewBox="0 0 780 340">
            <rect width="780" height="340" fill="#0f172a"/>
            <text x="24" y="34" fill="#94a3b8" font-family="monospace" font-size="15">// MÔ HÌNH ERD: QUẢN LÝ BÀI NỘP &amp; CHẤM ĐIỂM AI</text>
            <rect x="35" y="60" width="240" height="125" rx="8" fill="#1e293b" stroke="#38bdf8" stroke-width="2"/>
            <text x="95" y="88" fill="#38bdf8" font-family="sans-serif" font-weight="bold" font-size="16">SINH_VIEN</text>
            <text x="50" y="118" fill="#e2e8f0" font-family="monospace" font-size="14">* ma_sv : VARCHAR &lt;PK&gt;</text>
            <text x="50" y="145" fill="#e2e8f0" font-family="monospace" font-size="14">* ho_ten : VARCHAR</text>
            <line x1="275" y1="120" x2="415" y2="120" stroke="#94a3b8" stroke-width="2" stroke-dasharray="6,4"/>
            <rect x="415" y="60" width="320" height="125" rx="8" fill="#1e293b" stroke="#f43f5e" stroke-width="2"/>
            <text x="530" y="88" fill="#f43f5e" font-family="sans-serif" font-weight="bold" font-size="16">BAI_NOP</text>
            <text x="435" y="118" fill="#fca5a5" font-family="monospace" font-size="14">ma_bn : INT (Thiếu khóa chính PK)</text>
            <text x="435" y="148" fill="#fca5a5" font-family="monospace" font-size="14">ma_sv : INT (Sai kiểu dữ liệu FK)</text>
            <rect x="140" y="220" width="500" height="90" rx="8" fill="#1e293b" stroke="#a855f7" stroke-width="2"/>
            <text x="160" y="255" fill="#e9d5ff" font-family="monospace" font-size="15">SELECT * FROM BAI_NOP WHERE ma_sv = 202601;</text>
            <text x="160" y="285" fill="#fca5a5" font-family="monospace" font-size="14">-- Thiếu JOIN bảng KET_QUA_CHAM và LOI_BAI_NOP</text>
        </svg>`;
        return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
    }

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="780" height="320" viewBox="0 0 780 320">
        <rect width="780" height="320" fill="#0d1117"/>
        <text x="25" y="35" fill="#58a6ff" font-family="monospace" font-size="15">// GradingService.cs - Hàm chấm điểm và Lưu CSDL</text>
        <text x="25" y="75" fill="#d1d5db" font-family="monospace" font-size="15">01: public void LuuKetQuaCham(int maBn, double diemAi) {</text>
        <text x="25" y="115" fill="#fca5a5" font-family="monospace" font-size="15">02:     string sql = "SELECT * FROM BAI_NOP WHERE ma_bn = " + maBn;</text>
        <text x="25" y="155" fill="#d1d5db" font-family="monospace" font-size="15">03:     double diemCuoi = TinhDiemRubric(diemAi);</text>
        <text x="25" y="195" fill="#fca5a5" font-family="monospace" font-size="15">04:     if (diemCuoi &gt; 10) diemCuoi = 100; // Gán sai điểm tối đa</text>
        <text x="25" y="235" fill="#d1d5db" font-family="monospace" font-size="15">05:     Database.Execute(sql);</text>
        <text x="25" y="275" fill="#d1d5db" font-family="monospace" font-size="15">06: }</text>
    </svg>`;
    return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
}

function getSeedData() {
    return {
        classes: [
            { ma_lop: 1, ma_gv: "GV001", ten_lop: "SE101 - Kỹ thuật Lập trình", mon_hoc: "Nhập môn Lập trình & CSDL", hoc_ky: "HK1 - 2026-2027" },
            { ma_lop: 2, ma_gv: "GV001", ten_lop: "CS202 - Lập trình C# & CSDL", mon_hoc: "Cơ sở dữ liệu nâng cao", hoc_ky: "HK1 - 2026-2027" }
        ],
        accounts: [
            {
                ma_tk: 1,
                ten_dang_nhap: "admin",
                mat_khau_hash: "123",
                vai_tro: "ADMIN",
                trang_thai: true,
                ly_do_khoa: "",
                ma_qt: "QT01",
                ho_ten: "Quản Trị Viên Hệ Thống"
            },
            {
                ma_tk: 2,
                ten_dang_nhap: "gv01",
                mat_khau_hash: "123",
                vai_tro: "GIANG_VIEN",
                trang_thai: true,
                ly_do_khoa: "",
                ma_gv: "GV001",
                ho_ten: "TS. Nguyễn Văn Giảng",
                khoa: "Công nghệ Phần mềm"
            },
            {
                ma_tk: 3,
                ten_dang_nhap: "sv01",
                mat_khau_hash: "123",
                vai_tro: "SINH_VIEN",
                trang_thai: true,
                ly_do_khoa: "",
                ma_sv: "SV202601",
                ho_ten: "Võ Lê Duy Khánh",
                lop: "SE101"
            },
            {
                ma_tk: 4,
                ten_dang_nhap: "sv_khoa",
                mat_khau_hash: "123",
                vai_tro: "SINH_VIEN",
                trang_thai: false,
                ly_do_khoa: "Tài khoản bị khóa tạm thời do vi phạm quy chế nộp bài.",
                ma_sv: "SV202699",
                ho_ten: "Trần Văn Khoa (Bị khóa)",
                lop: "SE101"
            }
        ],
        assignments: [
            {
                ma_bt: 101,
                ma_lop: 1,
                tieu_de: "Bài tập 1: Kiểm tra Cú pháp Lập trình & Xử lý Ngoại lệ",
                han_nop: "2026-12-20T23:59",
                mo_ta: "Viết chương trình in chuỗi 'Hello World' chuẩn cú pháp và thực hiện phép chia an toàn. Có thể nộp ảnh chụp code hoặc nộp trực tiếp tệp mã nguồn.",
                dap_an_chuan: "print(\"Hello World\")\ntry:\n    x = 10 / b\nexcept ZeroDivisionError:\n    print(\"Không thể chia cho 0\")",
                diem_toi_da: 10,
                tieu_chi: [
                    { ma_tc: 1, ten_tieu_chi: "Đúng cú pháp chuỗi ký tự & Lệnh xuất (print/Console)", diem_toi_da: 4.0 },
                    { ma_tc: 2, ten_tieu_chi: "An toàn toán học & Xử lý ngoại lệ (ZeroDivision)", diem_toi_da: 4.0 },
                    { ma_tc: 3, ten_tieu_chi: "Trình bày code rõ ràng, có chú thích", diem_toi_da: 2.0 }
                ]
            },
            {
                ma_bt: 102,
                ma_lop: 1,
                tieu_de: "Bài tập 2: Thiết kế Sơ đồ ERD & Truy vấn SQL Hệ thống Chấm bài",
                han_nop: "2026-12-25T23:59",
                mo_ta: "Thiết kế sơ đồ ERD gồm bảng SINH_VIEN, BAI_NOP, KET_QUA_CHAM, LOI_BAI_NOP đồng bộ kiểu dữ liệu Khóa chính - Khóa ngoại.",
                dap_an_chuan: "SELECT bn.ma_bn, sv.ho_ten, kq.diem_ai, kq.diem_cuoi\nFROM BAI_NOP bn\nJOIN SINH_VIEN sv ON bn.ma_sv = sv.ma_sv\nLEFT JOIN KET_QUA_CHAM kq ON bn.ma_bn = kq.ma_bn;",
                diem_toi_da: 10,
                tieu_chi: [
                    { ma_tc: 4, ten_tieu_chi: "Khai báo đầy đủ Khóa chính (PK) & Khóa ngoại (FK)", diem_toi_da: 4.0 },
                    { ma_tc: 5, ten_tieu_chi: "Đồng bộ kiểu dữ liệu giữa các thực thể liên kết", diem_toi_da: 4.0 },
                    { ma_tc: 6, ten_tieu_chi: "Câu lệnh truy vấn JOIN đúng bảng kết quả", diem_toi_da: 2.0 }
                ]
            }
        ],
        submissions: [
            {
                ma_bn: 5001,
                ma_bt: 101,
                ma_sv: "SV202601",
                ho_ten_sv: "Võ Lê Duy Khánh",
                loai_bai_nop: "IMAGE",
                duong_dan_tep: buildSampleSvgImage("python_hello"),
                noi_dung_code: "",
                ngon_ngu: "python",
                thoi_gian_nop: "2026-12-01T09:30:00.000Z",
                ghi_chu_sv: "Bài tập 1 - phần in chuỗi và phép chia.",
                ket_qua_cham: {
                    ma_kq: 901,
                    diem_ai: 6.5,
                    diem_cuoi: 7.0,
                    nhan_xet_ai: "AI đã quét bức ảnh code:\n1. Dòng 1 (print(Hello World)): Thiếu dấu nháy kép bao quanh chuỗi gây SyntaxError.\n2. Dòng 2 (x = 10 / 0): Phép chia cho 0 gây ZeroDivisionError.",
                    nhan_xet_gv: "Giảng viên đã kiểm tra ảnh bài nộp và lưu trữ kết quả chính thức (7.0đ). Em xem kỹ khung lỗi đỏ số #1 để bổ sung dấu nháy kép nhé!",
                    code_goi_y_sua: "",
                    da_duyet: true,
                    nguoi_luu_tru: "TS. Nguyễn Văn Giảng",
                    ai_provider: "seed",
                    thoi_gian_luu: "2026-12-01T10:05:00.000Z"
                },
                diem_tieu_chi: [
                    { ma_tc: 1, ten_tieu_chi: "Đúng cú pháp chuỗi ký tự & Lệnh xuất (print/Console)", toi_da: 4.0, diem_ai: 2.0, diem_gv: 2.5 },
                    { ma_tc: 2, ten_tieu_chi: "An toàn toán học & Xử lý ngoại lệ (ZeroDivision)", toi_da: 4.0, diem_ai: 2.5, diem_gv: 2.5 },
                    { ma_tc: 3, ten_tieu_chi: "Trình bày code rõ ràng, có chú thích", toi_da: 2.0, diem_ai: 2.0, diem_gv: 2.0 }
                ],
                loi_bai_nop: [
                    {
                        ma_loi: 1,
                        loai_loi: "SyntaxError: Thiếu dấu nháy kép bao quanh chuỗi",
                        dong_loi: 1,
                        goi_y_sua: "Sửa print(Hello World) thành print(\"Hello World\").",
                        nguon: "AI",
                        box: { top: 27, left: 8, width: 41, height: 14 }
                    },
                    {
                        ma_loi: 2,
                        loai_loi: "ZeroDivisionError: Lỗi chia cho số 0",
                        dong_loi: 2,
                        goi_y_sua: "Kiểm tra mẫu số khác 0 trước khi chia hoặc dùng khối try...except.",
                        nguon: "AI",
                        box: { top: 51, left: 8, width: 20, height: 12 }
                    }
                ]
            },
            {
                ma_bn: 5002,
                ma_bt: 102,
                ma_sv: "SV202601",
                ho_ten_sv: "Võ Lê Duy Khánh",
                loai_bai_nop: "CODE",
                duong_dan_tep: "",
                noi_dung_code: "-- Truy vấn lấy danh sách bài nộp và điểm\nSELECT * FROM BAI_NOP\nWHERE ma_sv = 202601;\n-- Chưa JOIN bảng KET_QUA_CHAM",
                ngon_ngu: "sql",
                thoi_gian_nop: "2026-12-01T09:45:00.000Z",
                ghi_chu_sv: "Em nộp trực tiếp câu truy vấn SQL để hệ thống kiểm tra ạ.",
                ket_qua_cham: {
                    ma_kq: 902,
                    diem_ai: 7.0,
                    diem_cuoi: null,
                    nhan_xet_ai: "Câu truy vấn đã chọn đúng bảng BAI_NOP nhưng còn 2 lỗi:\n- Dòng 3: ma_sv là kiểu VARCHAR nên cần bọc trong dấu nháy đơn 'SV202601'.\n- Dòng 4: Chưa JOIN bảng KET_QUA_CHAM để lấy diem_ai và diem_cuoi.",
                    nhan_xet_gv: "",
                    code_goi_y_sua: "-- Truy vấn lấy danh sách bài nộp và điểm\nSELECT bn.ma_bn, bn.ma_sv, kq.diem_ai, kq.diem_cuoi\nFROM BAI_NOP bn\nLEFT JOIN KET_QUA_CHAM kq ON bn.ma_bn = kq.ma_bn\nWHERE bn.ma_sv = 'SV202601';",
                    da_duyet: false,
                    nguoi_luu_tru: "",
                    ai_provider: "seed",
                    thoi_gian_luu: null
                },
                diem_tieu_chi: [
                    { ma_tc: 4, ten_tieu_chi: "Khai báo đầy đủ Khóa chính (PK) & Khóa ngoại (FK)", toi_da: 4.0, diem_ai: 3.0, diem_gv: 3.0 },
                    { ma_tc: 5, ten_tieu_chi: "Đồng bộ kiểu dữ liệu giữa các thực thể liên kết", toi_da: 4.0, diem_ai: 2.5, diem_gv: 2.5 },
                    { ma_tc: 6, ten_tieu_chi: "Câu lệnh truy vấn JOIN đúng bảng kết quả", toi_da: 2.0, diem_ai: 1.5, diem_gv: 1.5 }
                ],
                loi_bai_nop: [
                    {
                        ma_loi: 3,
                        loai_loi: "Sai kiểu dữ liệu điều kiện WHERE ma_sv",
                        dong_loi: 3,
                        goi_y_sua: "Đổi ma_sv = 202601 thành ma_sv = 'SV202601' vì ma_sv là VARCHAR.",
                        nguon: "AI",
                        box: { top: 0, left: 0, width: 0, height: 0 }
                    },
                    {
                        ma_loi: 4,
                        loai_loi: "Thiếu JOIN bảng KET_QUA_CHAM",
                        dong_loi: 4,
                        goi_y_sua: "Thêm LEFT JOIN KET_QUA_CHAM kq ON bn.ma_bn = kq.ma_bn.",
                        nguon: "AI",
                        box: { top: 0, left: 0, width: 0, height: 0 }
                    }
                ]
            }
        ],
        sessions: [],
        chats: []
    };
}

function readDb() {
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DB_FILE)) {
        const seed = getSeedData();
        fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), "utf-8");
        return seed;
    }
    try {
        return JSON.parse(fs.readFileSync(DB_FILE, "utf-8"));
    } catch {
        const seed = getSeedData();
        fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), "utf-8");
        return seed;
    }
}

function writeDb(data) {
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), "utf-8");
}

function resetDb() {
    const seed = getSeedData();
    writeDb(seed);
    return seed;
}

module.exports = {
    readDb,
    writeDb,
    resetDb,
    buildSampleSvgImage
};
