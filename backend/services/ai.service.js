const env = require("../config/env");

// ============================================================================
// CHUYỂN ĐỔI CHUẨN TỌA ĐỘ BOUNDING BOX (Sửa dứt điểm lỗi lệch khung Gemini)
// Gemini 2.5 Flash trả native box_2d = [ymin, xmin, ymax, xmax] thang 0..1000
// ============================================================================
function normalizeBox2dToPercent(box2d) {
    if (!Array.isArray(box2d) || box2d.length < 4) {
        return { top: 20, left: 10, width: 45, height: 14 };
    }

    let [ymin, xmin, ymax, xmax] = box2d.map(Number);
    if ([ymin, xmin, ymax, xmax].some(v => Number.isNaN(v))) {
        return { top: 20, left: 10, width: 45, height: 14 };
    }

    // Tự động nhận diện thang đo: 0..1, 0..100, hoặc chuẩn Gemini 0..1000
    const maxVal = Math.max(ymin, xmin, ymax, xmax);
    let scale = 1000;
    if (maxVal <= 1.05) {
        scale = 1;
    } else if (maxVal <= 100.5) {
        scale = 100;
    }

    // Đảm bảo ymin < ymax và xmin < xmax
    if (ymin > ymax) [ymin, ymax] = [ymax, ymin];
    if (xmin > xmax) [xmin, xmax] = [xmax, xmin];

    const top = Math.max(0, Math.min(96, +((ymin / scale) * 100).toFixed(2)));
    const left = Math.max(0, Math.min(96, +((xmin / scale) * 100).toFixed(2)));
    const rawHeight = ((ymax - ymin) / scale) * 100;
    const rawWidth = ((xmax - xmin) / scale) * 100;

    const height = Math.max(3, Math.min(100 - top, +rawHeight.toFixed(2)));
    const width = Math.max(4, Math.min(100 - left, +rawWidth.toFixed(2)));

    return { top, left, width, height };
}

function parseDataUrl(dataUrl) {
    const match = /^data:([^;]+);base64,(.+)$/s.exec(dataUrl || "");
    if (!match) return null;
    return { mimeType: match[1], base64: match[2] };
}

function extractJsonFromText(rawText) {
    if (!rawText) throw new Error("AI trả về nội dung rỗng.");
    const cleaned = rawText.trim();
    try {
        return JSON.parse(cleaned);
    } catch {
        const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
        if (fenced) return JSON.parse(fenced[1].trim());
        const firstBrace = cleaned.indexOf("{");
        const lastBrace = cleaned.lastIndexOf("}");
        if (firstBrace >= 0 && lastBrace > firstBrace) {
            return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
        }
        throw new Error("Không thể phân tích JSON từ phản hồi của AI.");
    }
}

function buildGradingPrompt(assignment, studentNote) {
    const rubricLines = (assignment.tieu_chi || [])
        .map(tc => `- ma_tc=${tc.ma_tc}: "${tc.ten_tieu_chi}" (tối đa ${tc.diem_toi_da} điểm)`)
        .join("\n");

    return `Bạn là trợ lý chấm bài lập trình & cơ sở dữ liệu chuyên nghiệp (AI EduGrade).
Hãy phân tích KỸ bức ảnh bài làm của sinh viên và chấm điểm dựa trên đề bài + đáp án chuẩn + barem dưới đây.

ĐỀ BÀI: ${assignment.tieu_de}
YÊU CẦU: ${assignment.mo_ta}
ĐÁP ÁN CHUẨN THAM CHIẾU:
${assignment.dap_an_chuan || "Không có"}
GHI CHÚ SINH VIÊN: ${studentNote || "Không có"}

BAREM TIÊU CHÍ (RUBRIC):
${rubricLines}

QUY TẮC BẮT BUỘC VỀ TỌA ĐỘ KHOANH VÙNG LỖI (box_2d):
1. Mỗi lỗi tìm thấy phải kèm "box_2d": [ymin, xmin, ymax, xmax] theo chuẩn tọa độ 0 đến 1000 của toàn bộ bức ảnh (0 là mép trên/trái, 1000 là mép dưới/phải).
2. Khoanh SÁT đúng dòng code, đoạn cú pháp sai hoặc khối sơ đồ bị lỗi — KHÔNG khoanh toàn bộ ảnh, KHÔNG nhầm thứ tự [ymin, xmin, ymax, xmax].
3. Trả lời hoàn toàn bằng tiếng Việt rõ ràng, súc tích, có gợi ý sửa cụ thể.
4. Điểm từng tiêu chí không được vượt quá diem_toi_da của tiêu chí đó.

Hãy trả về ĐÚNG định dạng JSON sau (không kèm giải thích ngoài JSON):
{
  "nhan_xet_ai": "Nhận xét tổng quan về bài làm",
  "rubric_scores": [
    { "ma_tc": 1, "diem_ai": 3.0 }
  ],
  "errors": [
    {
      "loai_loi": "Tên ngắn gọn của lỗi",
      "dong_loi": 1,
      "goi_y_sua": "Cách sửa cụ thể",
      "box_2d": [250, 80, 390, 520]
    }
  ]
}`;
}

function normalizeGradingPayload(raw, assignment, providerName) {
    const rubricScores = (assignment.tieu_chi || []).map(tc => {
        const found = (raw.rubric_scores || []).find(r => Number(r.ma_tc) === Number(tc.ma_tc));
        const rawScore = found ? Number(found.diem_ai) : +(tc.diem_toi_da * 0.75).toFixed(2);
        const clamped = Math.max(0, Math.min(Number(tc.diem_toi_da), Number.isNaN(rawScore) ? 0 : rawScore));
        return {
            ma_tc: tc.ma_tc,
            ten_tieu_chi: tc.ten_tieu_chi,
            toi_da: Number(tc.diem_toi_da),
            diem_ai: +clamped.toFixed(2),
            diem_gv: +clamped.toFixed(2)
        };
    });

    const totalAi = Math.min(10, +rubricScores.reduce((s, r) => s + r.diem_ai, 0).toFixed(2));
    const errors = (raw.errors || []).slice(0, 8).map((err, idx) => ({
        loai_loi: String(err.loai_loi || `Lỗi #${idx + 1}`).slice(0, 240),
        dong_loi: Number(err.dong_loi) || (idx + 1),
        goi_y_sua: String(err.goi_y_sua || "Kiểm tra lại phần này theo yêu cầu đề bài."),
        nguon: "AI",
        box: normalizeBox2dToPercent(err.box_2d)
    }));

    return {
        diem_ai: totalAi,
        nhan_xet_ai: String(raw.nhan_xet_ai || "AI đã hoàn tất phân tích bài làm."),
        diem_tieu_chi: rubricScores,
        loi_bai_nop: errors,
        ai_provider: providerName
    };
}

// ============================================================================
// 1. GEMINI 2.5 FLASH (VISION + CHAT)
// ============================================================================
async function gradeWithGemini(imageDataUrl, assignment, studentNote) {
    if (!env.IS_GEMINI_CONFIGURED) {
        throw new Error("GEMINI_API_KEY chưa được cấu hình.");
    }

    const parsedImg = parseDataUrl(imageDataUrl);
    if (!parsedImg || parsedImg.mimeType.includes("svg")) {
        throw new Error("Ảnh phải ở định dạng PNG/JPEG base64 để Gemini Vision phân tích.");
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.GEMINI_MODEL)}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;

    const body = {
        contents: [
            {
                role: "user",
                parts: [
                    { text: buildGradingPrompt(assignment, studentNote) },
                    {
                        inlineData: {
                            mimeType: parsedImg.mimeType,
                            data: parsedImg.base64
                        }
                    }
                ]
            }
        ],
        generationConfig: {
            temperature: 0.15,
            responseMimeType: "application/json",
            responseSchema: {
                type: "OBJECT",
                properties: {
                    nhan_xet_ai: { type: "STRING" },
                    rubric_scores: {
                        type: "ARRAY",
                        items: {
                            type: "OBJECT",
                            properties: {
                                ma_tc: { type: "INTEGER" },
                                diem_ai: { type: "NUMBER" }
                            },
                            required: ["ma_tc", "diem_ai"]
                        }
                    },
                    errors: {
                        type: "ARRAY",
                        items: {
                            type: "OBJECT",
                            properties: {
                                loai_loi: { type: "STRING" },
                                dong_loi: { type: "INTEGER" },
                                goi_y_sua: { type: "STRING" },
                                box_2d: {
                                    type: "ARRAY",
                                    items: { type: "INTEGER" }
                                }
                            },
                            required: ["loai_loi", "dong_loi", "goi_y_sua", "box_2d"]
                        }
                    }
                },
                required: ["nhan_xet_ai", "rubric_scores", "errors"]
            }
        }
    };

    const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(45000)
    });

    if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Gemini API lỗi (${res.status}): ${errText.slice(0, 220)}`);
    }

    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const parsed = extractJsonFromText(text);
    return normalizeGradingPayload(parsed, assignment, `gemini:${env.GEMINI_MODEL}`);
}

async function chatWithGemini(systemContext, userMessage, history = []) {
    if (!env.IS_GEMINI_CONFIGURED) {
        throw new Error("GEMINI_API_KEY chưa được cấu hình.");
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.GEMINI_MODEL)}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;

    const contents = [
        ...history.slice(-8).map(h => ({
            role: h.vai_tro_gui === "user" ? "user" : "model",
            parts: [{ text: h.noi_dung }]
        })),
        { role: "user", parts: [{ text: userMessage }] }
    ];

    const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemContext }] },
            contents,
            generationConfig: { temperature: 0.4, maxOutputTokens: 700 }
        }),
        signal: AbortSignal.timeout(30000)
    });

    if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Gemini Chat lỗi (${res.status}): ${errText.slice(0, 180)}`);
    }

    const data = await res.json();
    const reply = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!reply) throw new Error("Gemini không trả về câu trả lời.");
    return { reply, provider: `gemini:${env.GEMINI_MODEL}` };
}

// ============================================================================
// 2. LM STUDIO LOCAL FALLBACK (OpenAI-compatible API tại http://127.0.0.1:1234/v1)
// ============================================================================
async function resolveLmStudioModel() {
    if (env.LM_STUDIO_MODEL && env.LM_STUDIO_MODEL !== "local-model") {
        return env.LM_STUDIO_MODEL;
    }
    try {
        const res = await fetch(`${env.LM_STUDIO_BASE_URL}/models`, {
            signal: AbortSignal.timeout(3000)
        });
        if (res.ok) {
            const json = await res.json();
            const first = json.data?.[0]?.id;
            if (first) return first;
        }
    } catch {
        // LM Studio chưa chạy
    }
    return env.LM_STUDIO_MODEL || "local-model";
}

async function checkLmStudioHealth() {
    try {
        const res = await fetch(`${env.LM_STUDIO_BASE_URL}/models`, {
            signal: AbortSignal.timeout(2000)
        });
        if (!res.ok) return { online: false, model: null };
        const json = await res.json();
        return {
            online: true,
            model: json.data?.[0]?.id || env.LM_STUDIO_MODEL
        };
    } catch {
        return { online: false, model: null };
    }
}

async function gradeWithLmStudio(imageDataUrl, assignment, studentNote) {
    const model = await resolveLmStudioModel();
    const res = await fetch(`${env.LM_STUDIO_BASE_URL}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            model,
            temperature: 0.15,
            messages: [
                {
                    role: "user",
                    content: [
                        { type: "text", text: buildGradingPrompt(assignment, studentNote) },
                        { type: "image_url", image_url: { url: imageDataUrl } }
                    ]
                }
            ]
        }),
        signal: AbortSignal.timeout(env.LM_STUDIO_TIMEOUT_MS)
    });

    if (!res.ok) {
        const errText = await res.text();
        throw new Error(`LM Studio lỗi (${res.status}): ${errText.slice(0, 180)}`);
    }

    const data = await res.json();
    const text = data.choices?.[0]?.message?.content || "";
    const parsed = extractJsonFromText(text);
    return normalizeGradingPayload(parsed, assignment, `lmstudio:${model}`);
}

async function chatWithLmStudio(systemContext, userMessage, history = []) {
    const model = await resolveLmStudioModel();
    const messages = [
        { role: "system", content: systemContext },
        ...history.slice(-8).map(h => ({
            role: h.vai_tro_gui === "user" ? "user" : "assistant",
            content: h.noi_dung
        })),
        { role: "user", content: userMessage }
    ];

    const res = await fetch(`${env.LM_STUDIO_BASE_URL}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model, temperature: 0.4, messages }),
        signal: AbortSignal.timeout(env.LM_STUDIO_TIMEOUT_MS)
    });

    if (!res.ok) {
        const errText = await res.text();
        throw new Error(`LM Studio Chat lỗi (${res.status}): ${errText.slice(0, 180)}`);
    }

    const data = await res.json();
    const reply = data.choices?.[0]?.message?.content?.trim();
    if (!reply) throw new Error("LM Studio không trả về câu trả lời.");
    return { reply, provider: `lmstudio:${model}` };
}

// ============================================================================
// 3. FALLBACK AN TOÀN KHI CHƯA CÓ API KEY VÀ CHƯA BẬT LM STUDIO
// ============================================================================
function buildOfflineFallbackGrading(assignment, presetHint) {
    const rubricScores = (assignment.tieu_chi || []).map(tc => {
        const sc = +(Number(tc.diem_toi_da) * 0.75).toFixed(2);
        return {
            ma_tc: tc.ma_tc,
            ten_tieu_chi: tc.ten_tieu_chi,
            toi_da: Number(tc.diem_toi_da),
            diem_ai: sc,
            diem_gv: sc
        };
    });
    const total = +rubricScores.reduce((s, r) => s + r.diem_ai, 0).toFixed(2);

    let errors;
    let comment;
    if (presetHint === "erd_diagram") {
        errors = [
            {
                loai_loi: "Thiếu Khóa Chính (PK) & Sai kiểu dữ liệu FK",
                dong_loi: 4,
                goi_y_sua: "Thêm <PK> cho ma_bn và đổi ma_sv : INT thành VARCHAR để khớp SINH_VIEN.",
                nguon: "AI",
                box: { top: 28, left: 53, width: 41, height: 26 }
            },
            {
                loai_loi: "Truy vấn SQL chưa JOIN bảng KET_QUA_CHAM",
                dong_loi: 9,
                goi_y_sua: "Bổ sung LEFT JOIN KET_QUA_CHAM để lấy điểm AI và nhận xét.",
                nguon: "AI",
                box: { top: 65, left: 18, width: 64, height: 26 }
            }
        ];
        comment = "[Chế độ dự phòng — chưa cấu hình GEMINI_API_KEY & LM Studio chưa chạy]\nPhát hiện bảng BAI_NOP thiếu PK và câu truy vấn thiếu JOIN KET_QUA_CHAM.";
    } else if (presetHint === "csharp_sql") {
        errors = [
            {
                loai_loi: "Lỗ hổng SQL Injection do cộng chuỗi trực tiếp",
                dong_loi: 2,
                goi_y_sua: "Dùng Parameterized Query (@maBn) thay vì nối chuỗi trực tiếp.",
                nguon: "AI",
                box: { top: 30, left: 4, width: 78, height: 11 }
            },
            {
                loai_loi: "Gán sai giới hạn điểm tối đa (100 thay vì 10)",
                dong_loi: 4,
                goi_y_sua: "Sửa diemCuoi = 100 thành diemCuoi = 10.0.",
                nguon: "AI",
                box: { top: 55, left: 4, width: 74, height: 11 }
            }
        ];
        comment = "[Chế độ dự phòng — chưa cấu hình GEMINI_API_KEY & LM Studio chưa chạy]\nPhát hiện rủi ro SQL Injection tại dòng 2 và sai trần điểm tại dòng 4.";
    } else {
        errors = [
            {
                loai_loi: "SyntaxError: Thiếu dấu nháy kép bao quanh chuỗi",
                dong_loi: 1,
                goi_y_sua: "Sửa print(Hello World) thành print(\"Hello World\").",
                nguon: "AI",
                box: { top: 27, left: 8, width: 41, height: 14 }
            },
            {
                loai_loi: "ZeroDivisionError: Phép chia cho số 0 chưa được kiểm soát",
                dong_loi: 2,
                goi_y_sua: "Kiểm tra mẫu số khác 0 hoặc bọc trong khối try...except.",
                nguon: "AI",
                box: { top: 51, left: 8, width: 20, height: 12 }
            }
        ];
        comment = "[Chế độ dự phòng — chưa cấu hình GEMINI_API_KEY & LM Studio chưa chạy]\nHãy thêm GEMINI_API_KEY vào file .env hoặc bật LM Studio Server (port 1234) để chấm ảnh thật bằng AI Vision.";
    }

    return {
        diem_ai: total,
        nhan_xet_ai: comment,
        diem_tieu_chi: rubricScores,
        loi_bai_nop: errors,
        ai_provider: "offline-fallback"
    };
}

// ============================================================================
// ORCHESTRATOR: CHỈ DÙNG GEMINI API (Tạm loại bỏ fallback Local LLM)
// ============================================================================
async function analyzeSubmissionImage({ imageDataUrl, assignment, studentNote }) {
    if (!env.IS_GEMINI_CONFIGURED) {
        const err = new Error("Chưa cấu hình GEMINI_API_KEY trong file .env.");
        err.status = 500;
        throw err;
    }
    return gradeWithGemini(imageDataUrl, assignment, studentNote);
}

async function generateChatReply({ systemContext, userMessage, history }) {
    if (!env.IS_GEMINI_CONFIGURED) {
        const err = new Error("Chưa cấu hình GEMINI_API_KEY trong file .env.");
        err.status = 500;
        throw err;
    }
    return chatWithGemini(systemContext, userMessage, history);
}

// ============================================================================
// 4. AI SINH ĐỀ BÀI + BAREM RUBRIC + ĐÁP ÁN CHUẨN (Khớp Use Case)
// ============================================================================
function buildGenerateAssignmentPrompt({ topic, sourceMaterial, difficulty, language }) {
    return `Bạn là giảng viên Công nghệ Thông tin. Hãy tạo 1 bài tập thực hành hoàn chỉnh bằng tiếng Việt dựa trên thông tin sau:
- Chủ đề: ${topic || "Lập trình & Cơ sở dữ liệu"}
- Ngôn ngữ / Công nghệ: ${language || "Python / SQL"}
- Mức độ: ${difficulty || "Trung bình"}
- Tài liệu / Đề cương giảng viên cung cấp: ${sourceMaterial || "Không có"}

Yêu cầu:
1. Trả về JSON hợp lệ gồm: tieu_de, mo_ta (rõ ràng, có ví dụ input/output nếu phù hợp), dap_an_chuan (code hoặc SQL chuẩn), tieu_chi (mảng đúng 3 tiêu chí chấm điểm có tổng diem_toi_da đúng bằng 10).
2. Không kèm giải thích ngoài JSON.
Định dạng JSON:
{
  "tieu_de": "Tiêu đề ngắn gọn",
  "mo_ta": "Mô tả chi tiết yêu cầu bài tập",
  "dap_an_chuan": "Đoạn code/SQL đáp án chuẩn",
  "tieu_chi": [
    { "ten_tieu_chi": "Tiêu chí 1", "diem_toi_da": 4 },
    { "ten_tieu_chi": "Tiêu chí 2", "diem_toi_da": 4 },
    { "ten_tieu_chi": "Tiêu chí 3", "diem_toi_da": 2 }
  ]
}`;
}

function normalizeGeneratedAssignment(raw, topic, language, provider) {
    const tieuChi = Array.isArray(raw.tieu_chi) && raw.tieu_chi.length >= 3
        ? raw.tieu_chi.slice(0, 3).map((tc, i) => ({
            ten_tieu_chi: String(tc.ten_tieu_chi || `Tiêu chí ${i + 1}`),
            diem_toi_da: Number(tc.diem_toi_da) || (i < 2 ? 4 : 2)
        }))
        : [
            { ten_tieu_chi: "Đúng cú pháp & không có lỗi thực thi", diem_toi_da: 4 },
            { ten_tieu_chi: "Đúng logic thuật toán / yêu cầu nghiệp vụ", diem_toi_da: 4 },
            { ten_tieu_chi: "Trình bày mã nguồn sạch, có xử lý biên", diem_toi_da: 2 }
        ];

    return {
        tieu_de: String(raw.tieu_de || `Bài tập thực hành: ${topic || language}`),
        mo_ta: String(raw.mo_ta || `Viết chương trình giải quyết bài toán ${topic || language}.`),
        dap_an_chuan: String(raw.dap_an_chuan || ""),
        tieu_chi: tieuChi,
        ai_provider: provider
    };
}

function buildOfflineGeneratedAssignment({ topic, sourceMaterial, difficulty, language }) {
    const cleanTopic = (topic || "Xử lý dữ liệu & Ngoại lệ").trim();
    const lang = (language || "Python").trim();
    const diff = difficulty || "Trung bình";
    const snippet = sourceMaterial ? `\nTài liệu tham chiếu: ${sourceMaterial.slice(0, 180)}` : "";

    let sampleKey = `# Đáp án chuẩn (${lang})\ndef tinh_diem_trung_binh(ds_diem):\n    if not ds_diem:\n        return 0.0\n    hop_le = [d for d in ds_diem if 0 <= d <= 10]\n    return round(sum(hop_le) / len(hop_le), 2) if hop_le else 0.0`;
    if (lang.toLowerCase().includes("sql")) {
        sampleKey = `-- Đáp án chuẩn SQL\nSELECT sv.ma_sv, sv.ho_ten, ROUND(AVG(kq.diem_cuoi), 2) AS diem_tb\nFROM SINH_VIEN sv\nJOIN BAI_NOP bn ON sv.ma_sv = bn.ma_sv\nJOIN KET_QUA_CHAM kq ON bn.ma_bn = kq.ma_bn\nWHERE kq.da_duyet = TRUE\nGROUP BY sv.ma_sv, sv.ho_ten;`;
    } else if (lang.toLowerCase().includes("c#")) {
        sampleKey = `// Đáp án chuẩn C#\npublic double TinhDiemTrungBinh(List<double> dsDiem)\n{\n    if (dsDiem == null || dsDiem.Count == 0) return 0;\n    return Math.Round(dsDiem.Where(d => d >= 0 && d <= 10).DefaultIfEmpty(0).Average(), 2);\n}`;
    }

    return {
        tieu_de: `Bài tập (${diff}): ${cleanTopic} (${lang})`,
        mo_ta: `Yêu cầu áp dụng kiến thức về "${cleanTopic}" bằng ${lang}. Chương trình cần kiểm tra dữ liệu đầu vào, xử lý ngoại lệ an toàn và trình bày mã nguồn rõ ràng.${snippet}`,
        dap_an_chuan: sampleKey,
        tieu_chi: [
            { ten_tieu_chi: `Đúng cú pháp ${lang} và chạy không lỗi biên dịch`, diem_toi_da: 4 },
            { ten_tieu_chi: `Giải quyết đúng nghiệp vụ "${cleanTopic}" & xử lý trường hợp biên`, diem_toi_da: 4 },
            { ten_tieu_chi: "Cấu trúc mã nguồn rõ ràng, đặt tên biến có ý nghĩa", diem_toi_da: 2 }
        ],
        ai_provider: "offline-generator"
    };
}

async function generateAssignmentFromData(params) {
    if (!env.IS_GEMINI_CONFIGURED) {
        const err = new Error("Chưa cấu hình GEMINI_API_KEY trong file .env.");
        err.status = 500;
        throw err;
    }

    const prompt = buildGenerateAssignmentPrompt(params);
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.GEMINI_MODEL)}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;
    const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.4, responseMimeType: "application/json" }
        }),
        signal: AbortSignal.timeout(30000)
    });

    if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Gemini API lỗi (${res.status}): ${errText.slice(0, 220)}`);
    }

    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
    return normalizeGeneratedAssignment(extractJsonFromText(text), params.topic, params.language, `gemini:${env.GEMINI_MODEL}`);
}

// ============================================================================
// 5. AI CHẤM BÀI DẠNG MÃ NGUỒN (CODE + HIGHLIGHT DÒNG LỖI + CODE DIFF)
// ============================================================================
function buildCodeGradingPrompt({ codeContent, language, assignment, studentNote }) {
    const numbered = codeContent
        .split(/\r?\n/)
        .map((line, i) => `${i + 1}: ${line}`)
        .join("\n");
    const rubricLines = (assignment.tieu_chi || [])
        .map(tc => `- ma_tc=${tc.ma_tc}: "${tc.ten_tieu_chi}" (tối đa ${tc.diem_toi_da} điểm)`)
        .join("\n");

    return `Bạn là giảng viên chấm bài lập trình & SQL. Hãy chấm bài mã nguồn (${language || "text"}) dưới đây theo đúng đề bài, đáp án chuẩn và barem.

ĐỀ BÀI: ${assignment.tieu_de}
YÊU CẦU: ${assignment.mo_ta}
ĐÁP ÁN CHUẨN THAM CHIẾU:
${assignment.dap_an_chuan || "Không có"}
GHI CHÚ SINH VIÊN: ${studentNote || "Không có"}

BAREM TIÊU CHÍ:
${rubricLines}

MÃ NGUỒN SINH VIÊN (đã đánh số dòng):
${numbered}

Yêu cầu trả về ĐÚNG JSON sau bằng tiếng Việt:
{
  "nhan_xet_ai": "Nhận xét tổng quan rõ ràng",
  "code_goi_y_sua": "Toàn bộ đoạn mã nguồn đã được sửa lỗi sạch sẽ để sinh viên đối chiếu (Code Diff)",
  "rubric_scores": [
    { "ma_tc": 1, "diem_ai": 3.0 }
  ],
  "errors": [
    { "loai_loi": "Tên lỗi", "dong_loi": 2, "goi_y_sua": "Cách sửa cụ thể" }
  ]
}`;
}

function buildOfflineCodeGrading({ codeContent, language, assignment }) {
    const lines = (codeContent || "").split(/\r?\n/);
    const errors = [];
    const fixedLines = [...lines];

    lines.forEach((line, idx) => {
        const lineNo = idx + 1;
        const t = line.trim();
        if (/print\s*\(\s*[^"'`)\s][^)]*\s+[^)]*\)/.test(t) && !t.includes("\"") && !t.includes("'")) {
            errors.push({
                loai_loi: "SyntaxError: Thiếu dấu nháy bao quanh chuỗi trong print()",
                dong_loi: lineNo,
                goi_y_sua: "Đặt nội dung chuỗi bên trong cặp dấu nháy kép \"...\".",
                nguon: "AI",
                box: { top: 0, left: 0, width: 0, height: 0 }
            });
            fixedLines[idx] = line.replace(/print\s*\(([^)]+)\)/, 'print("$1")');
        }
        if (/\/\s*0(\b|\s|;|$)/.test(t)) {
            errors.push({
                loai_loi: "ZeroDivisionError: Phép chia trực tiếp cho số 0",
                dong_loi: lineNo,
                goi_y_sua: "Kiểm tra mẫu số khác 0 hoặc bọc trong khối try...except.",
                nguon: "AI",
                box: { top: 0, left: 0, width: 0, height: 0 }
            });
            fixedLines[idx] = `try:\n    ${t.replace(/\/\s*0/, "/ b")}\nexcept ZeroDivisionError:\n    print("Lỗi chia cho 0")`;
        }
        if (/SELECT\s+\*\s+FROM/i.test(t) && /"\s*\+\s*\w+/.test(t)) {
            errors.push({
                loai_loi: "SQL Injection: Nối chuỗi trực tiếp vào câu truy vấn",
                dong_loi: lineNo,
                goi_y_sua: "Sử dụng tham số hóa (@param) thay vì cộng chuỗi trực tiếp.",
                nguon: "AI",
                box: { top: 0, left: 0, width: 0, height: 0 }
            });
            fixedLines[idx] = line.replace(/"\s*\+\s*(\w+)/, "@$1\" // Dùng Parameterized Query");
        }
        if (/WHERE\s+ma_sv\s*=\s*\d+/i.test(t)) {
            errors.push({
                loai_loi: "Sai kiểu dữ liệu điều kiện WHERE ma_sv",
                dong_loi: lineNo,
                goi_y_sua: "Bọc mã sinh viên trong dấu nháy đơn vì ma_sv là kiểu VARCHAR.",
                nguon: "AI",
                box: { top: 0, left: 0, width: 0, height: 0 }
            });
            fixedLines[idx] = line.replace(/ma_sv\s*=\s*(\d+)/i, "ma_sv = 'SV$1'");
        }
    });

    if (errors.length === 0) {
        errors.push({
            loai_loi: "Gợi ý tối ưu xử lý đầu vào & chú thích",
            dong_loi: Math.min(2, Math.max(1, lines.length)),
            goi_y_sua: "Nên bổ sung kiểm tra giá trị null/rỗng và thêm chú thích cho các bước chính.",
            nguon: "AI",
            box: { top: 0, left: 0, width: 0, height: 0 }
        });
    }

    const ratio = Math.max(0.55, 0.92 - errors.length * 0.12);
    const rubricScores = (assignment.tieu_chi || []).map(tc => {
        const sc = +(Number(tc.diem_toi_da) * ratio).toFixed(2);
        return {
            ma_tc: tc.ma_tc,
            ten_tieu_chi: tc.ten_tieu_chi,
            toi_da: Number(tc.diem_toi_da),
            diem_ai: sc,
            diem_gv: sc
        };
    });

    return {
        diem_ai: +rubricScores.reduce((s, r) => s + r.diem_ai, 0).toFixed(2),
        nhan_xet_ai: `Đã phân tích ${lines.length} dòng mã nguồn (${language || "code"}) và phát hiện ${errors.length} điểm cần chỉnh sửa.\nXem mục So sánh bản sửa (Code Diff) để đối chiếu trực tiếp với bài làm.`,
        code_goi_y_sua: fixedLines.join("\n"),
        diem_tieu_chi: rubricScores,
        loi_bai_nop: errors,
        ai_provider: "offline-code-analyzer"
    };
}

async function analyzeCodeSubmission({ codeContent, language, assignment, studentNote }) {
    if (!env.IS_GEMINI_CONFIGURED) {
        const err = new Error("Chưa cấu hình GEMINI_API_KEY trong file .env.");
        err.status = 500;
        throw err;
    }

    const prompt = buildCodeGradingPrompt({ codeContent, language, assignment, studentNote });
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.GEMINI_MODEL)}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;
    const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.15, responseMimeType: "application/json" }
        }),
        signal: AbortSignal.timeout(40000)
    });

    if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Gemini API lỗi (${res.status}): ${errText.slice(0, 220)}`);
    }

    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const parsed = extractJsonFromText(text);
    const normalized = normalizeGradingPayload(parsed, assignment, `gemini:${env.GEMINI_MODEL}`);
    normalized.code_goi_y_sua = String(parsed.code_goi_y_sua || codeContent);
    return normalized;
}

module.exports = {
    analyzeSubmissionImage,
    analyzeCodeSubmission,
    generateAssignmentFromData,
    generateChatReply,
    checkLmStudioHealth,
    normalizeBox2dToPercent
};
