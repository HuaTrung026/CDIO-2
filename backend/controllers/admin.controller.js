const repo = require("../repositories/data.repository");
const authService = require("../services/auth.service");

async function getDashboard(req, res, next) {
    try {
        const [accounts, assignments, submissions, sessions] = await Promise.all([
            repo.getAllAccounts(),
            repo.getAllAssignments(),
            repo.getAllSubmissions(),
            repo.getRecentSessions(25)
        ]);
        const safeAccounts = accounts.map(({ mat_khau_hash, ...rest }) => rest);
        res.json({
            stats: {
                users: safeAccounts.length,
                assignments: assignments.length,
                submissions: submissions.length,
                approved: submissions.filter(s => s.ket_qua_cham.da_duyet).length
            },
            accounts: safeAccounts,
            sessions
        });
    } catch (err) {
        next(err);
    }
}

async function createAccount(req, res, next) {
    try {
        const account = await authService.registerAccount(req.body);
        res.status(201).json({ account });
    } catch (err) {
        next(err);
    }
}

async function toggleLock(req, res, next) {
    try {
        const account = await repo.toggleAccountLock(req.params.ma_tk, req.body?.ly_do_khoa);
        const { mat_khau_hash, ...safe } = account;
        res.json({ account: safe });
    } catch (err) {
        next(err);
    }
}

async function resetDemo(req, res, next) {
    try {
        repo.resetLocalDemoData();
        res.json({ ok: true, message: "Đã khôi phục dữ liệu mẫu cục bộ thành công." });
    } catch (err) {
        next(err);
    }
}

module.exports = {
    getDashboard,
    createAccount,
    toggleLock,
    resetDemo
};
