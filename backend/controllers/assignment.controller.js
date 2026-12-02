const repo = require("../repositories/data.repository");
const aiService = require("../services/ai.service");

async function listClasses(req, res, next) {
    try {
        const classes = await repo.getAllClasses();
        res.json({ classes });
    } catch (err) {
        next(err);
    }
}

async function listAssignments(req, res, next) {
    try {
        const assignments = await repo.getAllAssignments();
        res.json({ assignments });
    } catch (err) {
        next(err);
    }
}

async function createAssignment(req, res, next) {
    try {
        const { ma_lop, tieu_de, mo_ta, dap_an_chuan, han_nop, tieu_chi } = req.body;
        if (!tieu_de || !han_nop) {
            return res.status(400).json({ error: "Vui lòng nhập tiêu đề và hạn nộp bài tập." });
        }
        const assignment = await repo.createAssignment({
            ma_lop,
            tieu_de: tieu_de.trim(),
            mo_ta: (mo_ta || "").trim(),
            dap_an_chuan: (dap_an_chuan || "").trim(),
            han_nop,
            tieu_chi: Array.isArray(tieu_chi) ? tieu_chi : []
        });
        res.status(201).json({ assignment });
    } catch (err) {
        next(err);
    }
}

async function generateWithAI(req, res, next) {
    try {
        const { topic, sourceMaterial, difficulty, language } = req.body;
        if (!topic && !sourceMaterial) {
            return res.status(400).json({ error: "Vui lòng nhập chủ đề hoặc dán nội dung tài liệu." });
        }
        const draft = await aiService.generateAssignmentFromData({
            topic,
            sourceMaterial,
            difficulty,
            language
        });
        res.json({ draft });
    } catch (err) {
        next(err);
    }
}

module.exports = {
    listClasses,
    listAssignments,
    createAssignment,
    generateWithAI
};
