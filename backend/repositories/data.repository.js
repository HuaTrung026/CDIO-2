const { supabase, isSupabaseEnabled } = require("../config/supabase");
const localStore = require("./local-store");

const ROLE_TO_ID = { ADMIN: 1, GIANG_VIEN: 2, SINH_VIEN: 3 };
const ID_TO_ROLE = { 1: "ADMIN", 2: "GIANG_VIEN", 3: "SINH_VIEN" };

// ============================================================================
// HELPER MAPPER CHO SUPABASE
// ============================================================================
function mapSupabaseAccount(row, gvMap, svMap) {
    const vaiTro = row.vai_tro?.ma_code || ID_TO_ROLE[row.ma_vai_tro] || "SINH_VIEN";
    const gv = gvMap.get(row.ma_tk);
    const sv = svMap.get(row.ma_tk);
    return {
        ma_tk: row.ma_tk,
        ten_dang_nhap: row.ten_dang_nhap,
        mat_khau_hash: row.mat_khau_hash,
        vai_tro: vaiTro,
        trang_thai: Boolean(row.trang_thai),
        ly_do_khoa: row.ly_do_khoa || "",
        ho_ten: gv?.ho_ten || sv?.ho_ten || (vaiTro === "ADMIN" ? "Quản Trị Viên Hệ Thống" : row.ten_dang_nhap),
        ma_gv: gv?.ma_gv,
        khoa: gv?.khoa,
        ma_sv: sv?.ma_sv,
        lop: sv?.lop,
        ma_qt: vaiTro === "ADMIN" ? `QT${row.ma_tk}` : undefined
    };
}

// ============================================================================
// 1. ACCOUNTS & SESSIONS
// ============================================================================
async function getAllAccounts() {
    if (!isSupabaseEnabled()) {
        return localStore.readDb().accounts;
    }

    const [{ data: accounts, error }, { data: gvs }, { data: svs }] = await Promise.all([
        supabase.from("tai_khoan").select("*, vai_tro(ma_code)").order("ma_tk", { ascending: true }),
        supabase.from("giang_vien").select("*"),
        supabase.from("sinh_vien").select("*")
    ]);
    if (error) throw new Error(error.message);

    const gvMap = new Map((gvs || []).map(g => [g.ma_tk, g]));
    const svMap = new Map((svs || []).map(s => [s.ma_tk, s]));
    return (accounts || []).map(row => mapSupabaseAccount(row, gvMap, svMap));
}

async function findAccountByUsername(username) {
    const accounts = await getAllAccounts();
    return accounts.find(a => a.ten_dang_nhap === username) || null;
}

async function createAccount({ ten_dang_nhap, mat_khau_hash, vai_tro, ho_ten, lop, khoa }) {
    if (!isSupabaseEnabled()) {
        const db = localStore.readDb();
        if (db.accounts.some(a => a.ten_dang_nhap === ten_dang_nhap)) {
            throw new Error("Tên đăng nhập đã tồn tại.");
        }
        const nextId = Math.max(0, ...db.accounts.map(a => a.ma_tk)) + 1;
        const acc = {
            ma_tk: nextId,
            ten_dang_nhap,
            mat_khau_hash,
            vai_tro,
            trang_thai: true,
            ly_do_khoa: "",
            ho_ten,
            ma_sv: vai_tro === "SINH_VIEN" ? `SV2026${String(nextId).padStart(2, "0")}` : undefined,
            lop: vai_tro === "SINH_VIEN" ? (lop || "SE101") : undefined,
            ma_gv: vai_tro === "GIANG_VIEN" ? `GV${String(nextId).padStart(3, "0")}` : undefined,
            khoa: vai_tro === "GIANG_VIEN" ? (khoa || "Công nghệ Phần mềm") : undefined,
            ma_qt: vai_tro === "ADMIN" ? `QT${nextId}` : undefined
        };
        db.accounts.push(acc);
        localStore.writeDb(db);
        return acc;
    }

    const ma_vai_tro = ROLE_TO_ID[vai_tro] || 3;
    const { data: tk, error } = await supabase
        .from("tai_khoan")
        .insert({ ten_dang_nhap, mat_khau_hash, ma_vai_tro, trang_thai: true })
        .select()
        .single();
    if (error) throw new Error(error.message);

    if (vai_tro === "SINH_VIEN") {
        const ma_sv = `SV2026${String(tk.ma_tk).padStart(2, "0")}`;
        await supabase.from("sinh_vien").insert({ ma_sv, ma_tk: tk.ma_tk, ho_ten, lop: lop || "SE101" });
    } else if (vai_tro === "GIANG_VIEN") {
        const ma_gv = `GV${String(tk.ma_tk).padStart(3, "0")}`;
        await supabase.from("giang_vien").insert({ ma_gv, ma_tk: tk.ma_tk, ho_ten, khoa: khoa || "Công nghệ Phần mềm" });
    }

    return findAccountByUsername(ten_dang_nhap);
}

async function toggleAccountLock(ma_tk, ly_do_khoa) {
    if (!isSupabaseEnabled()) {
        const db = localStore.readDb();
        const acc = db.accounts.find(a => a.ma_tk === Number(ma_tk));
        if (!acc) throw new Error("Không tìm thấy tài khoản.");
        if (acc.ten_dang_nhap === "admin") throw new Error("Không thể khóa tài khoản quản trị mặc định.");
        acc.trang_thai = !acc.trang_thai;
        acc.ly_do_khoa = acc.trang_thai ? "" : (ly_do_khoa || "Quản trị viên khóa tài khoản.");
        localStore.writeDb(db);
        return acc;
    }

    const { data: tk, error } = await supabase.from("tai_khoan").select("*").eq("ma_tk", Number(ma_tk)).single();
    if (error || !tk) throw new Error("Không tìm thấy tài khoản.");
    if (tk.ten_dang_nhap === "admin") throw new Error("Không thể khóa tài khoản quản trị mặc định.");

    const newStatus = !tk.trang_thai;
    const { error: upErr } = await supabase
        .from("tai_khoan")
        .update({ trang_thai: newStatus, ly_do_khoa: newStatus ? null : (ly_do_khoa || "Quản trị viên khóa tài khoản.") })
        .eq("ma_tk", Number(ma_tk));
    if (upErr) throw new Error(upErr.message);

    return findAccountByUsername(tk.ten_dang_nhap);
}

async function createSession({ ma_tk, token, user, role, het_han_luc }) {
    if (!isSupabaseEnabled()) {
        const db = localStore.readDb();
        const sess = {
            token: token.slice(0, 18) + "...",
            user,
            role,
            time: new Date().toISOString()
        };
        db.sessions.unshift(sess);
        db.sessions = db.sessions.slice(0, 50);
        localStore.writeDb(db);
        return sess;
    }

    await supabase.from("phien_dang_nhap").insert({
        ma_tk,
        token,
        het_han_luc
    });
    return { token: token.slice(0, 18) + "...", user, role, time: new Date().toISOString() };
}

async function getRecentSessions(limit = 20) {
    if (!isSupabaseEnabled()) {
        return localStore.readDb().sessions.slice(0, limit);
    }

    const { data, error } = await supabase
        .from("phien_dang_nhap")
        .select("token, thoi_gian_tao, tai_khoan(ten_dang_nhap, vai_tro(ma_code))")
        .order("thoi_gian_tao", { ascending: false })
        .limit(limit);
    if (error) throw new Error(error.message);

    return (data || []).map(row => ({
        token: row.token.slice(0, 18) + "...",
        user: row.tai_khoan?.ten_dang_nhap || "unknown",
        role: row.tai_khoan?.vai_tro?.ma_code || "USER",
        time: row.thoi_gian_tao
    }));
}

// ============================================================================
// 2. CLASSES & ASSIGNMENTS
// ============================================================================
async function getAllClasses() {
    if (!isSupabaseEnabled()) {
        return localStore.readDb().classes;
    }
    const { data, error } = await supabase.from("lop_hoc").select("*").order("ma_lop", { ascending: true });
    if (error) throw new Error(error.message);
    return data || [];
}

async function getAllAssignments() {
    if (!isSupabaseEnabled()) {
        return localStore.readDb().assignments;
    }
    const { data, error } = await supabase
        .from("bai_tap")
        .select("*, tieu_chi_cham(*)")
        .order("ma_bt", { ascending: true });
    if (error) throw new Error(error.message);

    return (data || []).map(bt => ({
        ma_bt: bt.ma_bt,
        ma_lop: bt.ma_lop,
        tieu_de: bt.tieu_de,
        mo_ta: bt.mo_ta || "",
        dap_an_chuan: bt.dap_an_chuan || "",
        han_nop: bt.han_nop,
        diem_toi_da: Number(bt.diem_toi_da || 10),
        tieu_chi: (bt.tieu_chi_cham || [])
            .sort((a, b) => a.ma_tc - b.ma_tc)
            .map(tc => ({
                ma_tc: tc.ma_tc,
                ten_tieu_chi: tc.ten_tieu_chi,
                diem_toi_da: Number(tc.diem_toi_da)
            }))
    }));
}

async function getAssignmentById(ma_bt) {
    const all = await getAllAssignments();
    return all.find(a => a.ma_bt === Number(ma_bt)) || null;
}

async function createAssignment({ ma_lop, tieu_de, mo_ta, dap_an_chuan, han_nop, tieu_chi }) {
    if (!isSupabaseEnabled()) {
        const db = localStore.readDb();
        const nextBtId = Math.max(100, ...db.assignments.map(a => a.ma_bt)) + 1;
        let nextTcId = Date.now();
        const newBt = {
            ma_bt: nextBtId,
            ma_lop: Number(ma_lop) || 1,
            tieu_de,
            mo_ta,
            dap_an_chuan: dap_an_chuan || "",
            han_nop,
            diem_toi_da: tieu_chi.reduce((s, t) => s + Number(t.diem_toi_da || 0), 0) || 10,
            tieu_chi: tieu_chi.map(tc => ({
                ma_tc: ++nextTcId,
                ten_tieu_chi: tc.ten_tieu_chi,
                diem_toi_da: Number(tc.diem_toi_da)
            }))
        };
        db.assignments.push(newBt);
        localStore.writeDb(db);
        return newBt;
    }

    const totalMax = tieu_chi.reduce((s, t) => s + Number(t.diem_toi_da || 0), 0) || 10;
    const { data: bt, error } = await supabase
        .from("bai_tap")
        .insert({ ma_lop: Number(ma_lop) || 1, tieu_de, mo_ta, dap_an_chuan: dap_an_chuan || null, han_nop, diem_toi_da: totalMax })
        .select()
        .single();
    if (error) throw new Error(error.message);

    if (tieu_chi.length > 0) {
        const { error: tcErr } = await supabase.from("tieu_chi_cham").insert(
            tieu_chi.map(tc => ({
                ma_bt: bt.ma_bt,
                ten_tieu_chi: tc.ten_tieu_chi,
                diem_toi_da: Number(tc.diem_toi_da)
            }))
        );
        if (tcErr) throw new Error(tcErr.message);
    }

    return getAssignmentById(bt.ma_bt);
}

// ============================================================================
// 3. SUBMISSIONS, GRADING RESULTS, RUBRIC SCORES & BOUNDING-BOX ERRORS
// ============================================================================
async function getAllSubmissions(filter = {}) {
    if (!isSupabaseEnabled()) {
        let list = localStore.readDb().submissions;
        if (filter.ma_sv) list = list.filter(s => s.ma_sv === filter.ma_sv);
        if (filter.ma_bt) list = list.filter(s => s.ma_bt === Number(filter.ma_bt));
        return list;
    }

    let query = supabase
        .from("bai_nop")
        .select(`
            *,
            sinh_vien(ho_ten, lop),
            ket_qua_cham(*, diem_tieu_chi(*, tieu_chi_cham(ten_tieu_chi, diem_toi_da))),
            loi_bai_nop(*)
        `)
        .order("thoi_gian_nop", { ascending: false });

    if (filter.ma_sv) query = query.eq("ma_sv", filter.ma_sv);
    if (filter.ma_bt) query = query.eq("ma_bt", Number(filter.ma_bt));

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    return (data || []).map(row => {
        const kq = Array.isArray(row.ket_qua_cham) ? row.ket_qua_cham[0] : row.ket_qua_cham;
        return {
            ma_bn: row.ma_bn,
            ma_bt: row.ma_bt,
            ma_sv: row.ma_sv,
            ho_ten_sv: row.sinh_vien?.ho_ten || row.ma_sv,
            loai_bai_nop: row.loai_bai_nop || "IMAGE",
            duong_dan_tep: row.duong_dan_tep || "",
            noi_dung_code: row.noi_dung_code || "",
            ngon_ngu: row.ngon_ngu || "",
            thoi_gian_nop: row.thoi_gian_nop,
            ghi_chu_sv: row.ghi_chu_sv || "",
            ket_qua_cham: kq ? {
                ma_kq: kq.ma_kq,
                diem_ai: Number(kq.diem_ai || 0),
                diem_cuoi: kq.diem_cuoi !== null ? Number(kq.diem_cuoi) : null,
                nhan_xet_ai: kq.nhan_xet_ai || "",
                nhan_xet_gv: kq.nhan_xet || "",
                code_goi_y_sua: kq.code_goi_y_sua || "",
                da_duyet: Boolean(kq.da_duyet),
                nguoi_luu_tru: kq.nguoi_luu_tru || "",
                ai_provider: kq.ai_provider || "gemini",
                thoi_gian_luu: kq.thoi_gian_luu
            } : {
                ma_kq: null,
                diem_ai: 0,
                diem_cuoi: null,
                nhan_xet_ai: "",
                nhan_xet_gv: "",
                code_goi_y_sua: "",
                da_duyet: false,
                nguoi_luu_tru: "",
                ai_provider: "unknown",
                thoi_gian_luu: null
            },
            diem_tieu_chi: (kq?.diem_tieu_chi || []).map(d => ({
                ma_tc: d.ma_tc,
                ten_tieu_chi: d.tieu_chi_cham?.ten_tieu_chi || `Tiêu chí #${d.ma_tc}`,
                toi_da: Number(d.tieu_chi_cham?.diem_toi_da || 0),
                diem_ai: Number(d.diem_ai || 0),
                diem_gv: Number(d.diem_gv || 0)
            })),
            loi_bai_nop: (row.loi_bai_nop || []).map(l => ({
                ma_loi: l.ma_loi,
                loai_loi: l.loai_loi,
                dong_loi: l.dong_loi,
                goi_y_sua: l.goi_y_sua || "",
                nguon: l.nguon || "AI",
                box: {
                    top: Number(l.box_top || 0),
                    left: Number(l.box_left || 0),
                    width: Number(l.box_width || 20),
                    height: Number(l.box_height || 10)
                }
            }))
        };
    });
}

async function getSubmissionById(ma_bn) {
    const all = await getAllSubmissions();
    return all.find(s => s.ma_bn === Number(ma_bn)) || null;
}

async function upsertSubmission(payload) {
    if (!isSupabaseEnabled()) {
        const db = localStore.readDb();
        const existIdx = db.submissions.findIndex(
            s => s.ma_bt === Number(payload.ma_bt) && s.ma_sv === payload.ma_sv
        );
        const ma_bn = existIdx >= 0 ? db.submissions[existIdx].ma_bn : Math.max(5000, ...db.submissions.map(s => s.ma_bn)) + 1;
        const ma_kq = existIdx >= 0 ? db.submissions[existIdx].ket_qua_cham.ma_kq : Math.max(900, ...db.submissions.map(s => s.ket_qua_cham?.ma_kq || 900)) + 1;

        const record = {
            ma_bn,
            ma_bt: Number(payload.ma_bt),
            ma_sv: payload.ma_sv,
            ho_ten_sv: payload.ho_ten_sv,
            loai_bai_nop: payload.loai_bai_nop || "IMAGE",
            duong_dan_tep: payload.duong_dan_tep || "",
            noi_dung_code: payload.noi_dung_code || "",
            ngon_ngu: payload.ngon_ngu || "",
            thoi_gian_nop: new Date().toISOString(),
            ghi_chu_sv: payload.ghi_chu_sv || "",
            ket_qua_cham: {
                ma_kq,
                diem_ai: payload.diem_ai,
                diem_cuoi: null,
                nhan_xet_ai: payload.nhan_xet_ai,
                nhan_xet_gv: "",
                code_goi_y_sua: payload.code_goi_y_sua || "",
                da_duyet: false,
                nguoi_luu_tru: "",
                ai_provider: payload.ai_provider,
                thoi_gian_luu: null
            },
            diem_tieu_chi: payload.diem_tieu_chi,
            loi_bai_nop: payload.loi_bai_nop.map((e, i) => ({
                ma_loi: Date.now() + i,
                ...e
            }))
        };

        if (existIdx >= 0) {
            db.submissions[existIdx] = record;
        } else {
            db.submissions.unshift(record);
        }
        localStore.writeDb(db);
        return record;
    }

    // Supabase: tìm xem SV đã nộp bài tập này chưa
    const { data: existing } = await supabase
        .from("bai_nop")
        .select("ma_bn")
        .eq("ma_bt", Number(payload.ma_bt))
        .eq("ma_sv", payload.ma_sv)
        .maybeSingle();

    let ma_bn;
    if (existing) {
        ma_bn = existing.ma_bn;
        await supabase
            .from("bai_nop")
            .update({
                loai_bai_nop: payload.loai_bai_nop || "IMAGE",
                duong_dan_tep: payload.duong_dan_tep || null,
                noi_dung_code: payload.noi_dung_code || null,
                ngon_ngu: payload.ngon_ngu || null,
                ghi_chu_sv: payload.ghi_chu_sv,
                thoi_gian_nop: new Date().toISOString()
            })
            .eq("ma_bn", ma_bn);
        await supabase.from("loi_bai_nop").delete().eq("ma_bn", ma_bn);
        await supabase.from("ket_qua_cham").delete().eq("ma_bn", ma_bn);
    } else {
        const { data: inserted, error } = await supabase
            .from("bai_nop")
            .insert({
                ma_bt: Number(payload.ma_bt),
                ma_sv: payload.ma_sv,
                loai_bai_nop: payload.loai_bai_nop || "IMAGE",
                duong_dan_tep: payload.duong_dan_tep || null,
                noi_dung_code: payload.noi_dung_code || null,
                ngon_ngu: payload.ngon_ngu || null,
                ghi_chu_sv: payload.ghi_chu_sv
            })
            .select()
            .single();
        if (error) throw new Error(error.message);
        ma_bn = inserted.ma_bn;
    }

    const { data: kq, error: kqErr } = await supabase
        .from("ket_qua_cham")
        .insert({
            ma_bn,
            diem_ai: payload.diem_ai,
            diem_cuoi: null,
            nhan_xet_ai: payload.nhan_xet_ai,
            nhan_xet: null,
            code_goi_y_sua: payload.code_goi_y_sua || null,
            da_duyet: false,
            ai_provider: payload.ai_provider
        })
        .select()
        .single();
    if (kqErr) throw new Error(kqErr.message);

    if (payload.diem_tieu_chi.length > 0) {
        await supabase.from("diem_tieu_chi").insert(
            payload.diem_tieu_chi.map(tc => ({
                ma_kq: kq.ma_kq,
                ma_tc: tc.ma_tc,
                diem_ai: tc.diem_ai,
                diem_gv: tc.diem_gv
            }))
        );
    }

    if (payload.loi_bai_nop.length > 0) {
        await supabase.from("loi_bai_nop").insert(
            payload.loi_bai_nop.map(err => ({
                ma_bn,
                loai_loi: err.loai_loi,
                dong_loi: err.dong_loi || 1,
                goi_y_sua: err.goi_y_sua,
                box_top: err.box.top,
                box_left: err.box.left,
                box_width: err.box.width,
                box_height: err.box.height,
                nguon: err.nguon || "AI"
            }))
        );
    }

    return getSubmissionById(ma_bn);
}

async function updateSubmissionGrading(ma_bn, { diem_cuoi, nhan_xet_ai, nhan_xet_gv, diem_tieu_chi, nguoi_luu_tru }) {
    if (!isSupabaseEnabled()) {
        const db = localStore.readDb();
        const sub = db.submissions.find(s => s.ma_bn === Number(ma_bn));
        if (!sub) throw new Error("Không tìm thấy bài nộp.");
        sub.ket_qua_cham.diem_cuoi = Number(diem_cuoi);
        sub.ket_qua_cham.nhan_xet_ai = nhan_xet_ai;
        sub.ket_qua_cham.nhan_xet_gv = nhan_xet_gv;
        sub.ket_qua_cham.da_duyet = true;
        sub.ket_qua_cham.nguoi_luu_tru = nguoi_luu_tru;
        sub.ket_qua_cham.thoi_gian_luu = new Date().toISOString();
        if (Array.isArray(diem_tieu_chi)) {
            sub.diem_tieu_chi = sub.diem_tieu_chi.map(tc => {
                const updated = diem_tieu_chi.find(u => Number(u.ma_tc) === Number(tc.ma_tc));
                return updated ? { ...tc, diem_gv: Number(updated.diem_gv) } : tc;
            });
        }
        localStore.writeDb(db);
        return sub;
    }

    const { data: kq, error } = await supabase
        .from("ket_qua_cham")
        .update({
            diem_cuoi: Number(diem_cuoi),
            nhan_xet_ai,
            nhan_xet: nhan_xet_gv,
            da_duyet: true,
            nguoi_luu_tru,
            thoi_gian_luu: new Date().toISOString()
        })
        .eq("ma_bn", Number(ma_bn))
        .select()
        .single();
    if (error) throw new Error(error.message);

    if (Array.isArray(diem_tieu_chi)) {
        for (const tc of diem_tieu_chi) {
            await supabase
                .from("diem_tieu_chi")
                .update({ diem_gv: Number(tc.diem_gv) })
                .eq("ma_kq", kq.ma_kq)
                .eq("ma_tc", Number(tc.ma_tc));
        }
    }

    return getSubmissionById(ma_bn);
}

async function replaceSubmissionErrorsAndAi(ma_bn, { diem_ai, nhan_xet_ai, code_goi_y_sua, diem_tieu_chi, loi_bai_nop, ai_provider }) {
    if (!isSupabaseEnabled()) {
        const db = localStore.readDb();
        const sub = db.submissions.find(s => s.ma_bn === Number(ma_bn));
        if (!sub) throw new Error("Không tìm thấy bài nộp.");
        sub.ket_qua_cham.diem_ai = diem_ai;
        sub.ket_qua_cham.nhan_xet_ai = nhan_xet_ai;
        if (code_goi_y_sua !== undefined) sub.ket_qua_cham.code_goi_y_sua = code_goi_y_sua;
        sub.ket_qua_cham.ai_provider = ai_provider;
        sub.diem_tieu_chi = diem_tieu_chi;
        sub.loi_bai_nop = loi_bai_nop.map((e, i) => ({ ma_loi: Date.now() + i, ...e }));
        localStore.writeDb(db);
        return sub;
    }

    const { data: kq } = await supabase
        .from("ket_qua_cham")
        .update({ diem_ai, nhan_xet_ai, code_goi_y_sua: code_goi_y_sua || null, ai_provider })
        .eq("ma_bn", Number(ma_bn))
        .select()
        .single();

    if (kq && diem_tieu_chi.length > 0) {
        await supabase.from("diem_tieu_chi").delete().eq("ma_kq", kq.ma_kq);
        await supabase.from("diem_tieu_chi").insert(
            diem_tieu_chi.map(tc => ({
                ma_kq: kq.ma_kq,
                ma_tc: tc.ma_tc,
                diem_ai: tc.diem_ai,
                diem_gv: tc.diem_gv
            }))
        );
    }

    await supabase.from("loi_bai_nop").delete().eq("ma_bn", Number(ma_bn));
    if (loi_bai_nop.length > 0) {
        await supabase.from("loi_bai_nop").insert(
            loi_bai_nop.map(err => ({
                ma_bn: Number(ma_bn),
                loai_loi: err.loai_loi,
                dong_loi: err.dong_loi || 1,
                goi_y_sua: err.goi_y_sua,
                box_top: err.box.top,
                box_left: err.box.left,
                box_width: err.box.width,
                box_height: err.box.height,
                nguon: err.nguon || "AI"
            }))
        );
    }

    return getSubmissionById(ma_bn);
}

async function addManualError(ma_bn, errorPayload) {
    if (!isSupabaseEnabled()) {
        const db = localStore.readDb();
        const sub = db.submissions.find(s => s.ma_bn === Number(ma_bn));
        if (!sub) throw new Error("Không tìm thấy bài nộp.");
        const item = {
            ma_loi: Date.now(),
            loai_loi: errorPayload.loai_loi,
            dong_loi: errorPayload.dong_loi || sub.loi_bai_nop.length + 1,
            goi_y_sua: errorPayload.goi_y_sua,
            nguon: "GIANG_VIEN",
            box: errorPayload.box
        };
        sub.loi_bai_nop.push(item);
        localStore.writeDb(db);
        return sub;
    }

    const { error } = await supabase.from("loi_bai_nop").insert({
        ma_bn: Number(ma_bn),
        loai_loi: errorPayload.loai_loi,
        dong_loi: errorPayload.dong_loi || 1,
        goi_y_sua: errorPayload.goi_y_sua,
        box_top: errorPayload.box.top,
        box_left: errorPayload.box.left,
        box_width: errorPayload.box.width,
        box_height: errorPayload.box.height,
        nguon: "GIANG_VIEN"
    });
    if (error) throw new Error(error.message);

    return getSubmissionById(ma_bn);
}

async function removeError(ma_bn, ma_loi) {
    if (!isSupabaseEnabled()) {
        const db = localStore.readDb();
        const sub = db.submissions.find(s => s.ma_bn === Number(ma_bn));
        if (!sub) throw new Error("Không tìm thấy bài nộp.");
        sub.loi_bai_nop = sub.loi_bai_nop.filter(e => Number(e.ma_loi) !== Number(ma_loi));
        localStore.writeDb(db);
        return sub;
    }

    const { error } = await supabase
        .from("loi_bai_nop")
        .delete()
        .eq("ma_bn", Number(ma_bn))
        .eq("ma_loi", Number(ma_loi));
    if (error) throw new Error(error.message);

    return getSubmissionById(ma_bn);
}

// ============================================================================
// 4. CHAT HISTORY
// ============================================================================
async function getChatHistory(ma_tk, limit = 40) {
    if (!isSupabaseEnabled()) {
        return localStore.readDb().chats
            .filter(c => c.ma_tk === Number(ma_tk))
            .slice(-limit);
    }

    const { data, error } = await supabase
        .from("lich_su_chat")
        .select("*")
        .eq("ma_tk", Number(ma_tk))
        .order("thoi_gian", { ascending: true })
        .limit(limit);
    if (error) throw new Error(error.message);
    return data || [];
}

async function appendChatMessage({ ma_tk, vai_tro_gui, noi_dung, ai_provider }) {
    if (!isSupabaseEnabled()) {
        const db = localStore.readDb();
        const msg = {
            ma_chat: Date.now() + Math.floor(Math.random() * 1000),
            ma_tk: Number(ma_tk),
            vai_tro_gui,
            noi_dung,
            ai_provider: ai_provider || null,
            thoi_gian: new Date().toISOString()
        };
        db.chats.push(msg);
        localStore.writeDb(db);
        return msg;
    }

    const { data, error } = await supabase
        .from("lich_su_chat")
        .insert({ ma_tk: Number(ma_tk), vai_tro_gui, noi_dung, ai_provider })
        .select()
        .single();
    if (error) throw new Error(error.message);
    return data;
}

async function clearChatHistory(ma_tk) {
    if (!isSupabaseEnabled()) {
        const db = localStore.readDb();
        db.chats = db.chats.filter(c => c.ma_tk !== Number(ma_tk));
        localStore.writeDb(db);
        return;
    }

    await supabase.from("lich_su_chat").delete().eq("ma_tk", Number(ma_tk));
}

function resetLocalDemoData() {
    if (isSupabaseEnabled()) {
        throw new Error("Đang kết nối Supabase thật — vui lòng chạy lại database/supabase_schema.sql trong Supabase SQL Editor nếu muốn reset.");
    }
    return localStore.resetDb();
}

module.exports = {
    getAllAccounts,
    findAccountByUsername,
    createAccount,
    toggleAccountLock,
    createSession,
    getRecentSessions,
    getAllClasses,
    getAllAssignments,
    getAssignmentById,
    createAssignment,
    getAllSubmissions,
    getSubmissionById,
    upsertSubmission,
    updateSubmissionGrading,
    replaceSubmissionErrorsAndAi,
    addManualError,
    removeError,
    getChatHistory,
    appendChatMessage,
    clearChatHistory,
    resetLocalDemoData,
    buildSampleSvgImage: localStore.buildSampleSvgImage
};
