const express = require("express");
const db = require("../../config/db");
const requireAuth = require("../../middleware/requireAuth");

const router = express.Router();

router.get("/", async (_request, response) => {
  try {
    const [reviews] = await db.execute(`
      SELECT u.full_name, r.rating, r.comment
      FROM site_reviews r
      JOIN USERS u ON u.user_id = r.user_id
      WHERE u.status = 'Active' AND u.deleted_at IS NULL
      ORDER BY r.updated_at DESC, r.user_id DESC
      LIMIT 12
    `);
    return response.json(reviews);
  } catch (error) {
    console.error("Lỗi tải đánh giá:", error.code || error.message);
    return response.status(500).json({ error: "Chưa thể tải đánh giá. Vui lòng thử lại." });
  }
});

router.post("/", requireAuth, async (request, response) => {
  const { rating, comment } = request.body ?? {};
  const text = typeof comment === "string" ? comment.trim() : "";

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return response.status(400).json({ error: "Vui lòng chọn từ 1 đến 5 sao." });
  }
  if (text.length < 1 || text.length > 500) {
    return response.status(400).json({ error: "Nhận xét phải có từ 1 đến 500 ký tự." });
  }

  try {
    await db.execute(`
      INSERT INTO site_reviews (user_id, rating, comment)
      VALUES (?, ?, ?)
      ON DUPLICATE KEY UPDATE rating = ?, comment = ?
    `, [request.user.user_id, rating, text, rating, text]);
    return response.json({ message: "Đã lưu đánh giá của bạn." });
  } catch (error) {
    console.error("Lỗi lưu đánh giá:", error.code || error.message);
    return response.status(500).json({ error: "Chưa thể lưu đánh giá. Vui lòng thử lại." });
  }
});

module.exports = router;
