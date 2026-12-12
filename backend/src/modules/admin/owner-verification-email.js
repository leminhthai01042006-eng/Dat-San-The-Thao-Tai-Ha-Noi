const nodemailer = require("nodemailer");

async function sendViaResend(message) {
  const key = process.env.SPORTDI_RESEND_API_KEY;
  const from = process.env.SPORTDI_OWNER_EMAIL_FROM;
  if (!key || !from) return false;

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(8000),
    body: JSON.stringify({ ...message, from }),
  });
  await response.body?.cancel();
  if (!response.ok) throw new Error(`Email provider HTTP ${response.status}`);
  return true;
}

async function sendViaGmail(message) {
  const user = process.env.SPORTDI_OWNER_GMAIL_USER?.trim();
  const pass = process.env.SPORTDI_OWNER_GMAIL_APP_PASSWORD?.replace(/\s/g, "");
  if (!user || !pass) return false;

  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass },
    connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 12000,
  });
  const receipt = await transporter.sendMail({ ...message, from: { name: "Sportdi", address: user } });
  if (receipt.accepted.length === 0) throw new Error("Gmail did not accept the recipient.");
  return true;
}

async function sendOwnerMail(message) {
  switch (process.env.SPORTDI_OWNER_EMAIL_PROVIDER || "resend") {
    case "resend": return sendViaResend(message);
    case "gmail": return sendViaGmail(message);
    default: return false;
  }
}

function sendVerification(email, code, validMinutes) {
  return sendOwnerMail({
    to: [email], subject: "Xác thực email đăng ký chủ sân Sportdi",
    text: `Mã xác thực đăng ký chủ sân Sportdi của bạn là:\n\n${code}\n\nNhập mã trên trang đăng ký trong vòng ${validMinutes} phút.\n\nNếu bạn không yêu cầu đăng ký, hãy bỏ qua email này.`,
  });
}

function managementLink(base, route) {
  try {
    const url = new URL(base);
    if (url.protocol === "https:" || (url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))) {
      return `\n${url.origin}/#quan-ly/${route}`;
    }
  } catch {}
  return "";
}

async function sendOwnerApprovalNotice({ name, email }) {
  const recipient = process.env.SPORTDI_OWNER_ADMIN_EMAIL?.trim();
  if (!recipient) return;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) throw new Error("Invalid owner approval email recipient.");
  const sent = await sendOwnerMail({
    to: [recipient], subject: "Sportdi có chủ sân mới chờ duyệt",
    text: `Một chủ sân đã xác thực email và hoàn tất đăng ký.\n\nHọ và tên: ${name}\nEmail đăng ký: ${email}\n\nĐăng nhập quản trị Sportdi và mở Tài khoản → Chủ sân chờ duyệt để kiểm tra hồ sơ.${managementLink(process.env.SPORTDI_OWNER_ADMIN_URL, "tai-khoan")}`,
  });
  if (!sent) throw new Error("Owner approval email provider is not configured.");
}

async function sendOwnerApprovedNotice({ name, email }) {
  const sent = await sendOwnerMail({
    to: [email], subject: "Sportdi đã duyệt tài khoản chủ sân của bạn",
    text: `Chào ${name},\n\nQuản trị viên Sportdi đã duyệt tài khoản chủ sân của bạn. Bạn có thể đăng nhập bằng email ${email} và mật khẩu đã tạo khi đăng ký.\n\nMở Web Sportdi, chọn Đăng nhập quản lý rồi chọn Chủ sân.${managementLink(process.env.SPORTDI_OWNER_LOGIN_URL, "cum-san")}`,
  });
  if (!sent) throw new Error("Owner approved email provider is not configured.");
}

module.exports = { sendVerification, sendOwnerApprovalNotice, sendOwnerApprovedNotice };
