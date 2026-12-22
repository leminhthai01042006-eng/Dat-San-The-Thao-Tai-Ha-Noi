const express = require("express");
const bcrypt = require("bcrypt");
const { createHash, randomBytes, randomInt, timingSafeEqual } = require("node:crypto");
const db = require("../../config/db");
const { sendVerification, sendOwnerApprovalNotice } = require("./owner-verification-email");

const codeLifetime = 15 * 60 * 1000;
const emailCooldown = 60 * 1000;
const capacity = 1000;
const maxAttempts = 5;

function trim(value) {
  return typeof value === "string" ? value.trim() : "";
}

function codeHash(challengeId, code) {
  return createHash("sha256").update(`${challengeId}:${code}`).digest();
}

module.exports = function createOwnerRegistration({ deliver = sendVerification, notify = sendOwnerApprovalNotice } = {}) {
  const router = express.Router();
  const pending = new Map();
  const requestsByEmail = new Map();
  const requestsByIp = new Map();

  router.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  router.post("/", async (req, res) => {
    const email = trim(req.body?.email).toLowerCase();
    if (email.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: "Email không hợp lệ." });
    }
    const now = Date.now();
    for (const entries of [pending, requestsByEmail, requestsByIp]) {
      for (const [key, entry] of entries) if (entry.expires <= now) entries.delete(key);
    }
    const fromIp = requestsByIp.get(req.ip) || { count: 0, expires: now + codeLifetime };
    if (requestsByEmail.has(email) || fromIp.count >= 12 || pending.size >= capacity ||
        requestsByEmail.size >= capacity || requestsByIp.size >= capacity) {
      return res.status(429).json({ error: "Bạn đã gửi yêu cầu gần đây. Vui lòng thử lại sau." });
    }
    fromIp.count++;
    requestsByIp.set(req.ip, fromIp);
    requestsByEmail.set(email, { expires: now + emailCooldown });

    try {
      const [users] = await db.execute(
        "SELECT 1 FROM USERS WHERE email = ? AND active_flag = 1 LIMIT 1",
        [email],
      );
      if (users.length) {
        requestsByEmail.delete(email);
        return res.status(409).json({ error: "Email này đã được sử dụng. Vui lòng dùng email khác." });
      }
    } catch (error) {
      requestsByEmail.delete(email);
      console.error("Không kiểm tra được email đăng ký chủ sân:", error.code || error.name);
      return res.status(500).json({ error: "Chưa kiểm tra được email. Vui lòng thử lại sau." });
    }

    const challengeId = randomBytes(32).toString("base64url");
    const code = String(randomInt(100000000)).padStart(8, "0");
    const entry = { email, hash: codeHash(challengeId, code), expires: now + codeLifetime, attempts: 0, inUse: false };
    pending.set(challengeId, entry);
    let sent = false;
    try {
      sent = await deliver(email, code, codeLifetime / 60000);
      if (!sent) return res.status(503).json({ error: "Dịch vụ gửi email xác thực chưa được cấu hình." });
      for (const [id, previous] of pending) {
        if (id !== challengeId && previous.email === email) pending.delete(id);
      }
      return res.status(202).json({ challenge_id: challengeId, message: "Đã gửi mã xác thực. Hãy kiểm tra hộp thư và thư rác." });
    } catch (error) {
      console.error("Không gửi được email đăng ký chủ sân:", error.name);
      return res.status(502).json({ error: "Chưa gửi được email xác thực. Vui lòng thử lại sau." });
    } finally {
      if (!sent) pending.delete(challengeId);
    }
  });

  router.post("/verify", async (req, res) => {
    const { challenge_id: challengeId, code, password } = req.body ?? {};
    const entry = typeof challengeId === "string" && /^[A-Za-z0-9_-]{43}$/.test(challengeId) ? pending.get(challengeId) : null;
    if (!entry || entry.expires <= Date.now()) {
      return res.status(400).json({ error: "Mã xác thực đã hết hạn hoặc đã dùng. Hãy yêu cầu mã mới." });
    }
    if (entry.inUse) return res.status(409).json({ error: "Yêu cầu đang được xử lý. Vui lòng chờ." });
    if (typeof code !== "string" || !/^\d{8}$/.test(code)) {
      return res.status(400).json({ error: "Nhập mã xác thực gồm đúng 8 chữ số." });
    }
    if (!timingSafeEqual(entry.hash, codeHash(challengeId, code))) {
      entry.attempts++;
      if (entry.attempts >= maxAttempts) {
        pending.delete(challengeId);
        return res.status(429).json({ error: "Bạn đã nhập sai mã 5 lần. Hãy yêu cầu mã mới." });
      }
      return res.status(400).json({ error: "Mã xác thực không đúng." });
    }

    const name = trim(req.body?.full_name);
    const phone = trim(req.body?.phone);
    if (!name || name.length > 120 || !/^(?:0|\+84)[35789][0-9]{8}$/.test(phone) ||
        typeof password !== "string" || password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
      return res.status(400).json({ error: "Kiểm tra họ tên, số điện thoại Việt Nam và mật khẩu từ 8 ký tự đến 72 byte." });
    }

    entry.inUse = true;
    try {
      const hash = await bcrypt.hash(password, 12);
      await db.execute(`INSERT INTO USERS (full_name, email, phone, password_hash, role, status)
        VALUES (?, ?, ?, ?, 'OWNER', 'Inactive')`, [name, entry.email, phone, hash]);
      pending.delete(challengeId);
      void Promise.resolve().then(() => notify({ name, email: entry.email })).catch(error => {
        console.error("Không gửi được thông báo chủ sân chờ duyệt:", error.code || error.name);
      });
      return res.status(201).json({ message: "Email đã được xác thực. Tài khoản chủ sân đang chờ quản trị viên duyệt." });
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") {
        return res.status(409).json({ error: "Email hoặc số điện thoại đã được sử dụng." });
      }
      console.error("Không tạo được tài khoản chủ sân:", error.code || error.name);
      return res.status(500).json({ error: "Chưa tạo được tài khoản chủ sân. Vui lòng thử lại." });
    } finally {
      entry.inUse = false;
    }
  });
  return router;
};
