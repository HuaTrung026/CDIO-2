const repo = require("../repositories/data.repository");
const aiService = require("./ai.service");

async function submitAndGrade({ user, ma_bt, loai_bai_nop, imageDataUrl, noi_dung_code, ngon_ngu, ghi_chu_sv, presetHint }) {
    const assignment = await repo.getAssignmentById(ma_bt);
    if (!assignment) {
        const err = new Error("Không tìm thấy bài tập.");
        err.status = 404;
        throw err;
    }

    const mode = loai_bai_nop === "CODE" ? "CODE" : "IMAGE";
    let aiResult;

    if (mode === "CODE") {
        if (!noi_dung_code || !noi_dung_code.trim()) {
            const err = new Error("Vui lòng nhập hoặc tải lên mã nguồn bài làm.");
            err.status = 400;
            throw err;
        }
        aiResult = await aiService.analyzeCodeSubmission({
            codeContent: noi_dung_code,
            language: ngon_ngu || "python",
            assignment,
            studentNote: ghi_chu_sv
        });
    } else {
        if (!imageDataUrl) {
            const err = new Error("Vui lòng chọn hoặc tải lên hình ảnh bài làm.");
            err.status = 400;
            throw err;
        }
        aiResult = await aiService.analyzeSubmissionImage({
            imageDataUrl,
            assignment,
            studentNote: ghi_chu_sv,
            presetHint
        });
    }

    return repo.upsertSubmission({
        ma_bt: assignment.ma_bt,
        ma_sv: user.ma_sv || `SV_${user.ma_tk}`,
        ho_ten_sv: user.ho_ten,
        loai_bai_nop: mode,
        duong_dan_tep: mode === "IMAGE" ? imageDataUrl : "",
        noi_dung_code: mode === "CODE" ? noi_dung_code : "",
        ngon_ngu: ngon_ngu || "",
        ghi_chu_sv: ghi_chu_sv || "Em nộp bài làm nhờ hệ thống và giảng viên đánh giá.",
        diem_ai: aiResult.diem_ai,
        nhan_xet_ai: aiResult.nhan_xet_ai,
        code_goi_y_sua: aiResult.code_goi_y_sua || "",
        diem_tieu_chi: aiResult.diem_tieu_chi,
        loi_bai_nop: aiResult.loi_bai_nop,
        ai_provider: aiResult.ai_provider
    });
}

async function rescanSubmissionWithAI(ma_bn) {
    const sub = await repo.getSubmissionById(ma_bn);
    if (!sub) {
        const err = new Error("Không tìm thấy bài nộp.");
        err.status = 404;
        throw err;
    }
    const assignment = await repo.getAssignmentById(sub.ma_bt);

    const aiResult = sub.loai_bai_nop === "CODE"
        ? await aiService.analyzeCodeSubmission({
            codeContent: sub.noi_dung_code,
            language: sub.ngon_ngu,
            assignment,
            studentNote: sub.ghi_chu_sv
        })
        : await aiService.analyzeSubmissionImage({
            imageDataUrl: sub.duong_dan_tep,
            assignment,
            studentNote: sub.ghi_chu_sv
        });

    return repo.replaceSubmissionErrorsAndAi(ma_bn, aiResult);
}

async function approveAndSaveGrading(ma_bn, body, instructorUser) {
    const sub = await repo.getSubmissionById(ma_bn);
    if (!sub) {
        const err = new Error("Không tìm thấy bài nộp.");
        err.status = 404;
        throw err;
    }

    const diemCuoi = Math.max(0, Math.min(10, Number(body.diem_cuoi ?? sub.ket_qua_cham.diem_ai)));
    return repo.updateSubmissionGrading(ma_bn, {
        diem_cuoi: diemCuoi,
        nhan_xet_ai: body.nhan_xet_ai ?? sub.ket_qua_cham.nhan_xet_ai,
        nhan_xet_gv: body.nhan_xet_gv || "Giảng viên đã kiểm duyệt và lưu trữ kết quả chính thức.",
        diem_tieu_chi: body.diem_tieu_chi,
        nguoi_luu_tru: instructorUser.ho_ten
    });
}

module.exports = {
    submitAndGrade,
    rescanSubmissionWithAI,
    approveAndSaveGrading
};
