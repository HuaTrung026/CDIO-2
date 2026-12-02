const repo = require("../repositories/data.repository");
const submissionService = require("../services/submission.service");

async function listSubmissions(req, res, next) {
    try {
        const filter = {};
        if (req.user.vai_tro === "SINH_VIEN") {
            filter.ma_sv = req.user.ma_sv;
        }
        if (req.query.ma_bt) {
            filter.ma_bt = Number(req.query.ma_bt);
        }
        const submissions = await repo.getAllSubmissions(filter);
        res.json({ submissions });
    } catch (err) {
        next(err);
    }
}

async function submitAssignment(req, res, next) {
    try {
        const { ma_bt, loai_bai_nop, imageDataUrl, noi_dung_code, ngon_ngu, ghi_chu_sv, presetHint } = req.body;
        const submission = await submissionService.submitAndGrade({
            user: req.user,
            ma_bt,
            loai_bai_nop,
            imageDataUrl,
            noi_dung_code,
            ngon_ngu,
            ghi_chu_sv,
            presetHint
        });
        res.status(201).json({ submission });
    } catch (err) {
        next(err);
    }
}

async function rescanWithAI(req, res, next) {
    try {
        const submission = await submissionService.rescanSubmissionWithAI(req.params.ma_bn);
        res.json({ submission });
    } catch (err) {
        next(err);
    }
}

async function approveGrading(req, res, next) {
    try {
        const submission = await submissionService.approveAndSaveGrading(
            req.params.ma_bn,
            req.body,
            req.user
        );
        res.json({ submission });
    } catch (err) {
        next(err);
    }
}

async function addErrorBox(req, res, next) {
    try {
        const { loai_loi, dong_loi, goi_y_sua, box } = req.body;
        if (!loai_loi || !box) {
            return res.status(400).json({ error: "Thiếu mô tả lỗi hoặc tọa độ khung lỗi." });
        }
        const submission = await repo.addManualError(req.params.ma_bn, {
            loai_loi,
            dong_loi,
            goi_y_sua,
            box
        });
        res.status(201).json({ submission });
    } catch (err) {
        next(err);
    }
}

async function deleteErrorBox(req, res, next) {
    try {
        const submission = await repo.removeError(req.params.ma_bn, req.params.ma_loi);
        res.json({ submission });
    } catch (err) {
        next(err);
    }
}

module.exports = {
    listSubmissions,
    submitAssignment,
    rescanWithAI,
    approveGrading,
    addErrorBox,
    deleteErrorBox
};
