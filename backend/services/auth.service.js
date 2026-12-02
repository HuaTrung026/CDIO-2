const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const env = require("../config/env");
const repo = require("../repositories/data.repository");

async function verifyPassword(rawPassword, storedHash) {
    if (!storedHash) return false;
    // Hỗ trợ cả mật khẩu bcrypt hash ($2a$/$2b$) lẫn mật khẩu mẫu plain-text ("123") khi seed
    if (storedHash.startsWith("$2a$") || storedHash.startsWith("$2b$")) {
        return bcrypt.compare(rawPassword, storedHash);
    }
    return rawPassword === storedHash;
}

async function login({ username, password, role }) {
    if (!username || !password) {
        const err = new Error("Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.");
        err.status = 400;
        throw err;
    }

    const account = await repo.findAccountByUsername(username.trim());
    if (!account) {
        const err = new Error("Sai thông tin: Tên đăng nhập hoặc mật khẩu không đúng!");
        err.status = 401;
        throw err;
    }

    const ok = await verifyPassword(password, account.mat_khau_hash);
    if (!ok) {
        const err = new Error("Sai thông tin: Tên đăng nhập hoặc mật khẩu không đúng!");
        err.status = 401;
        throw err;
    }

    if (role && account.vai_tro !== role) {
        const err = new Error(`Không đủ quyền: Tài khoản '${username}' thuộc vai trò [${account.vai_tro}], không thể đăng nhập với vai trò [${role}]!`);
        err.status = 403;
        throw err;
    }

    if (!account.trang_thai) {
        const err = new Error(`Tài khoản bị khóa! Lý do: ${account.ly_do_khoa || "Liên hệ quản trị viên."}`);
        err.status = 403;
        throw err;
    }

    const userPayload = {
        ma_tk: account.ma_tk,
        ten_dang_nhap: account.ten_dang_nhap,
        vai_tro: account.vai_tro,
        ho_ten: account.ho_ten,
        ma_sv: account.ma_sv,
        ma_gv: account.ma_gv,
        lop: account.lop,
        khoa: account.khoa
    };

    const token = jwt.sign(userPayload, env.JWT_SECRET, { expiresIn: "12h" });
    const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();

    await repo.createSession({
        ma_tk: account.ma_tk,
        token,
        user: account.ten_dang_nhap,
        role: account.vai_tro,
        het_han_luc: expiresAt
    });

    return { token, user: userPayload };
}

async function registerAccount({ ten_dang_nhap, mat_khau, vai_tro, ho_ten, lop, khoa }) {
    if (!ten_dang_nhap || !ho_ten) {
        const err = new Error("Thiếu tên đăng nhập hoặc họ tên.");
        err.status = 400;
        throw err;
    }
    const hashed = await bcrypt.hash(mat_khau || "123", 10);
    const created = await repo.createAccount({
        ten_dang_nhap: ten_dang_nhap.trim(),
        mat_khau_hash: hashed,
        vai_tro: vai_tro || "SINH_VIEN",
        ho_ten: ho_ten.trim(),
        lop,
        khoa
    });
    const { mat_khau_hash, ...safeAccount } = created;
    return safeAccount;
}

module.exports = {
    login,
    registerAccount
};
