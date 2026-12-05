const express = require("express");
const db = require("../../config/db");
const requireAuth = require("../../middleware/requireAuth");
const router = express.Router();

router.use(requireAuth, (req, res, next) => {
  if (!["ADMIN", "OWNER"].includes(req.user.role)) return res.status(403).json({error: "Cần quyền quản lý giá."});
  next();
});

const fields = "rule_id, rule_name, days_of_week_mask, start_time, end_time, price_per_hour";
const courts = `SELECT c.court_id, c.court_name, f.facility_name FROM COURTS c
  JOIN FACILITIES f ON c.facility_id = f.facility_id
  WHERE c.deleted_at IS NULL AND f.deleted_at IS NULL AND (? = 'ADMIN' OR f.owner_id = ?)`;
const weekly = "is_holiday_rule = 0 AND valid_from IS NULL AND valid_to IS NULL AND priority = 10";

router.get("/", async (req, res) => {
  const [list] = await db.execute(courts + " ORDER BY f.facility_name, c.court_name", [req.user.role, req.user.user_id]);
  res.json({courts:list});
});

router.get("/:courtId", async (req, res) => {
  if (!/^\d+$/.test(req.params.courtId)) return res.status(400).json({error:"Mã sân không hợp lệ."});
  const [allowed] = await db.execute(courts + " AND c.court_id = ?", [req.user.role, req.user.user_id, req.params.courtId]);
  if (!allowed.length) return res.status(403).json({error:"Sân ngoài phạm vi quản lý."});
  const [rows] = await db.execute(`SELECT ${fields}, is_active, (${weekly}) AS editable
    FROM pricing_rules WHERE court_id = ? ORDER BY rule_id`, [req.params.courtId]);
  res.json(rows);
});

router.post("/", async (req, res) => {
  const {court_id, rule_id, rule_name, days_of_week_mask, start_time, end_time, price_per_hour, is_active} = req.body ?? {};
  const id = n => Number.isSafeInteger(n) && n > 0;
  const clock = t => typeof t === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
  if (!id(court_id) || (rule_id !== null && !id(rule_id)) ||
      typeof rule_name !== "string" || !rule_name.trim() || rule_name.length > 120 ||
      !id(days_of_week_mask) || days_of_week_mask > 127 || !clock(start_time) || !clock(end_time) ||
      start_time === end_time || typeof is_active !== "boolean" ||
      !Number.isFinite(price_per_hour) || price_per_hour < 0 || price_per_hour > 9999999999.99 ||
      Number(price_per_hour.toFixed(2)) !== price_per_hour) {
    return res.status(400).json({error:"Kiểm tra tên, ngày áp dụng, hai mốc giờ và đơn giá."});
  }
  const values = [rule_name.trim(), days_of_week_mask, start_time, end_time, price_per_hour];
  const assignments = "rule_name=?, days_of_week_mask=?, start_time=?, end_time=?, price_per_hour=?";
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [allowed] = await conn.execute(courts + " AND c.court_id = ? FOR UPDATE", [req.user.role, req.user.user_id, court_id]);
    if (!allowed.length) throw new Error("FORBIDDEN");
    if (rule_id === null) {
      await conn.execute(`INSERT INTO pricing_rules SET ${assignments}, is_active=?, court_id=?`, [...values, is_active, court_id]);
    } else {
      const [rows] = await conn.execute(`SELECT rule_id FROM pricing_rules WHERE court_id=? AND rule_id=? AND ${weekly} FOR UPDATE`, [court_id, rule_id]);
      if (!rows.length) throw new Error("RULE_MISSING");
      await conn.execute(`UPDATE pricing_rules SET ${assignments}, is_active=? WHERE court_id=? AND rule_id=?`, [...values, is_active, court_id, rule_id]);
    }
    await conn.commit();
    res.json({saved:true});
  } catch (error) {
    await conn.rollback();
    if (error.message === "FORBIDDEN") return res.status(403).json({error:"Sân ngoài phạm vi quản lý."});
    if (error.message === "RULE_MISSING") return res.status(404).json({error:"Không tìm thấy khung giờ có thể sửa."});
    if (error.message === "OVERLAP" || error.sqlState === "45000") return res.status(409).json({error:"Khung giờ trùng quy tắc đang áp dụng."});
    throw error;
  } finally {
    conn.release();
  }
});

router.use((error, req, res, next) => {
  console.error("Lỗi bảng giá:", error.code || error.message);
  res.status(500).json({error:"Chưa thể truy cập bảng giá."});
});
module.exports = router;
