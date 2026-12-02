const jwt = require("jsonwebtoken");
const env = require("../config/env");

function authenticateToken(req, res, next) {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

    if (!token) {
        return res.status(401).json({ error: "Thiếu token xác thực. Vui lòng đăng nhập lại." });
    }

    try {
        const decoded = jwt.verify(token, env.JWT_SECRET);
        req.user = decoded;
        next();
    } catch (err) {
        return res.status(401).json({ error: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn." });
    }
}

function requireRole(...allowedRoles) {
    return (req, res, next) => {
        if (!req.user || !allowedRoles.includes(req.user.vai_tro)) {
            return res.status(403).json({
                error: `Không đủ quyền truy cập. Yêu cầu vai trò: ${allowedRoles.join(", ")}.`
            });
        }
        next();
    };
}

module.exports = {
    authenticateToken,
    requireRole
};
