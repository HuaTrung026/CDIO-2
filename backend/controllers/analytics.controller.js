const analyticsService = require("../services/analytics.service");

async function getOverview(req, res, next) {
    try {
        const data = await analyticsService.getOverview();
        res.json(data);
    } catch (err) {
        next(err);
    }
}

async function exportCsv(req, res, next) {
    try {
        const csv = await analyticsService.buildScoresCsv();
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader("Content-Disposition", "attachment; filename=\"bang-diem-edugrade.csv\"");
        res.send(csv);
    } catch (err) {
        next(err);
    }
}

module.exports = {
    getOverview,
    exportCsv
};
