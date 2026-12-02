const repo = require("../repositories/data.repository");
const chatService = require("../services/chat.service");

async function getHistory(req, res, next) {
    try {
        const messages = await repo.getChatHistory(req.user.ma_tk, 40);
        res.json({ messages });
    } catch (err) {
        next(err);
    }
}

async function sendMessage(req, res, next) {
    try {
        const result = await chatService.sendMessage({
            user: req.user,
            message: req.body.message,
            activeSubId: req.body.activeSubId
        });
        res.json(result);
    } catch (err) {
        next(err);
    }
}

async function clearHistory(req, res, next) {
    try {
        await repo.clearChatHistory(req.user.ma_tk);
        res.json({ ok: true });
    } catch (err) {
        next(err);
    }
}

module.exports = {
    getHistory,
    sendMessage,
    clearHistory
};
