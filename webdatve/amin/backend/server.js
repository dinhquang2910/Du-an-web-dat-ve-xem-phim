require("dotenv").config();
const express = require("express");
const cors = require("cors");
const session = require("express-session");
const path = require("path");
const { pool } = require("./db");

const crypto = require("crypto");

function hashOTP(gmail, otp) {
  return crypto
    .createHmac("sha256", process.env.OTP_SECRET)
    .update(`${gmail}:${otp}`)
    .digest("hex");
}
// test
const { google } = require("googleapis");

const oauth2Client = new google.auth.OAuth2(
  process.env.GMAIL_CLIENT_ID,
  process.env.GMAIL_CLIENT_SECRET,
);

oauth2Client.setCredentials({
  refresh_token: process.env.GMAIL_REFRESH_TOKEN,
});

const gmailAPI = google.gmail({
  version: "v1",
  auth: oauth2Client,
});

// Mã hóa nội dung email theo Base64URL
function encodeEmail(email) {
  return Buffer.from(email)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

console.log("===== KIỂM TRA GMAIL CONFIG =====");

console.log({
  GMAIL_CLIENT_ID: !!process.env.GMAIL_CLIENT_ID,
  GMAIL_CLIENT_SECRET: !!process.env.GMAIL_CLIENT_SECRET,
  GMAIL_REFRESH_TOKEN: !!process.env.GMAIL_REFRESH_TOKEN,
  GMAIL_USER: !!process.env.GMAIL_USER,
});

console.log("================================");
// Gửi email OTP
async function guiEmailOTP(gmail, otp) {
  const from = process.env.GMAIL_USER;

  if (
    !process.env.GMAIL_CLIENT_ID ||
    !process.env.GMAIL_CLIENT_SECRET ||
    !process.env.GMAIL_REFRESH_TOKEN ||
    !from
  ) {
    throw new Error("Thiếu cấu hình Gmail API trên Render!");
  }

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:500px;margin:auto;padding:20px">
      <h2>Xác minh tài khoản QUANGIT</h2>

      <p>Mã xác minh Gmail của bạn là:</p>

      <h1 style="letter-spacing:8px;color:#2563eb">
        ${otp}
      </h1>

      <p>Mã có hiệu lực trong <b>5 phút</b>.</p>

      <p>Nếu bạn không thực hiện đăng ký, hãy bỏ qua email này.</p>
    </div>
  `;

  const rawEmail = [
    `From: QUANGIT <${from}>`,
    `To: ${gmail}`,
    "Subject: =?UTF-8?B?" +
      Buffer.from("Mã xác minh đăng ký tài khoản QUANGIT").toString("base64") +
      "?=",
    "MIME-Version: 1.0",
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(html).toString("base64"),
  ].join("\r\n");

  const encodedEmail = encodeEmail(rawEmail);

  const result = await gmailAPI.users.messages.send({
    userId: "me",
    requestBody: {
      raw: encodedEmail,
    },
  });

  return result.data;
}
//
const app = express();

app.use(express.static(path.join(__dirname, "../..")));

app.use("/admin", express.static(path.join(__dirname, "..")));
// ảnh
const multer = require("multer");
const fs = require("fs");

const thuMuc = path.join(__dirname, "uploads");

app.use("/uploads", express.static(thuMuc));

if (!fs.existsSync(thuMuc)) {
  fs.mkdirSync(thuMuc, { recursive: true });
}

// Cấu hình nơi lưu ảnh
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, thuMuc);
  },

  filename: (req, file, cb) => {
    const tenFile = Date.now() + path.extname(file.originalname);
    cb(null, tenFile);
  },
});

// Khởi tạo upload
const upload = multer({ storage });
//định dạng tiền
const dinhDangTien = (value) => {
  if (value === null || value === undefined) {
    return "Chưa có thông tin";
  }

  return Number(value).toLocaleString("vi-VN") + "đ";
};

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "../../index.html"));
});
//đọc file

const mammoth = require("mammoth");

let dieuKhoanContext = "";

async function docDieuKhoan() {
  try {
    const filePath = path.join(__dirname, "DieuKhoan.docx");

    const result = await mammoth.extractRawText({
      path: filePath,
    });

    dieuKhoanContext = result.value.trim();

    console.log("Đã đọc điều khoản website thành công!");
  } catch (error) {
    console.error("Lỗi đọc file điều khoản:", error);
  }
}
docDieuKhoan();

function kiemTraHangGhe(hangGhe) {
  if (!Array.isArray(hangGhe) || hangGhe.length === 0) {
    return "Phòng chiếu phải có ít nhất một hàng ghế!";
  }

  const cacTenHang = new Set();

  for (const hang of hangGhe) {
    const { tenHang, loaiGhe, soLuongGhe } = hang;

    // Kiểm tra tên hàng
    if (typeof tenHang !== "string" || !/^[A-Z]+$/i.test(tenHang.trim())) {
      return "Tên hàng ghế không hợp lệ!";
    }

    const tenHangChuan = tenHang.trim().toUpperCase();

    if (cacTenHang.has(tenHangChuan)) {
      return `Hàng ghế ${tenHangChuan} bị trùng!`;
    }

    cacTenHang.add(tenHangChuan);

    // Kiểm tra loại ghế
    if (!["Thường", "VIP", "Đôi"].includes(loaiGhe)) {
      return `Loại ghế của hàng ${tenHangChuan} không hợp lệ!`;
    }

    // Kiểm tra số lượng ghế
    const soLuong = Number(soLuongGhe);

    if (!Number.isInteger(soLuong) || soLuong <= 0) {
      return `Số lượng ghế hàng ${tenHangChuan} phải là số nguyên dương!`;
    }

    // Hàng thường và VIP phải chia hết cho 11
    if ((loaiGhe === "Thường" || loaiGhe === "VIP") && soLuong % 11 !== 0) {
      return `Hàng ${tenHangChuan} loại ${loaiGhe} phải có số ghế chia hết cho 11!`;
    }

    // Hàng đôi phải chia hết cho 6
    if (loaiGhe === "Đôi" && soLuong % 6 !== 0) {
      return `Hàng ${tenHangChuan} loại Đôi phải có số ghế chia hết cho 6!`;
    }
  }

  return null;
}

let ai;

async function getGeminiAI() {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("Chưa cấu hình GEMINI_API_KEY trong file .env");
  }

  if (!ai) {
    const { GoogleGenAI } = await import("@google/genai");

    ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
    });
  }

  return ai;
}
const PORT = process.env.PORT || 3000;

app.use(
  cors({
    origin: true,
    credentials: true,
  }),
);

app.use(express.json());

app.use(
  session({
    secret: "web-dat-ve-secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: false,
      httpOnly: true,
      maxAge: 1000 * 60 * 60 * 24,
    },
  }),
);

app.get("/", (req, res) => {
  res.send("Backend đang chạy!");
});

app.get("/test-db", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT CURRENT_TIMESTAMP AS "ThoiGian"
    `);

    res.json({
      message: "Kết nối PostgreSQL thành công!",
      data: result.rows,
    });
  } catch (error) {
    console.error("LỖI KẾT NỐI DATABASE:", error);

    res.status(500).json({
      message: "Kết nối PostgreSQL thất bại!",
      error: error.message,
    });
  }
});

app.post("/api/phim", async (req, res) => {
  let client;

  try {
    const {
      AnhPhim,
      TenPhim,
      DaoDien,
      DienVien,
      TheLoai,
      KhoiChieu,
      ThoiLuong,
      Ngonngu,
      rated,
      noidung,
      Trailer,
    } = req.body;

    if (
      !AnhPhim ||
      !TenPhim ||
      !DaoDien ||
      !DienVien ||
      !Array.isArray(TheLoai) ||
      TheLoai.length < 1 ||
      TheLoai.length > 4 ||
      !KhoiChieu ||
      !ThoiLuong ||
      !Ngonngu ||
      !rated ||
      !noidung ||
      !Trailer
    ) {
      return res.status(400).json({
        message: "Vui lòng nhập đầy đủ thông tin!",
      });
    }

    const danhSachMaTheLoai = TheLoai.map(Number);

    if (danhSachMaTheLoai.some((ma) => !Number.isInteger(ma) || ma <= 0)) {
      return res.status(400).json({
        message: "Mã thể loại không hợp lệ!",
      });
    }

    const danhSachKhongTrung = [...new Set(danhSachMaTheLoai)];

    if (danhSachKhongTrung.length !== danhSachMaTheLoai.length) {
      return res.status(400).json({
        message: "Không được chọn trùng thể loại!",
      });
    }

    client = await pool.connect();

    await client.query("BEGIN");

    const checkMovie = await client.query(
      `
      SELECT "TenPhim"
      FROM "Phim"
      WHERE "TenPhim" = $1
      `,
      [TenPhim.trim()],
    );

    if (checkMovie.rows.length > 0) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "Tên phim đã tồn tại!",
      });
    }

    for (const maTheLoai of danhSachMaTheLoai) {
      const result = await client.query(
        `
        SELECT "MaTheLoai"
        FROM "TheLoai"
        WHERE "MaTheLoai" = $1
        `,
        [maTheLoai],
      );

      if (result.rows.length === 0) {
        await client.query("ROLLBACK");

        return res.status(400).json({
          message: `Mã thể loại ${maTheLoai} không tồn tại!`,
        });
      }
    }
    await client.query(
      `
      INSERT INTO "Phim"
      (
        "AnhPhim",
        "TenPhim",
        "DaoDien",
        "DienVien",
        "KhoiChieu",
        "ThoiLuong",
        "Ngonngu",
        "rated",
        "noidung",
        "Trailer"
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      `,
      [
        AnhPhim.trim(),
        TenPhim.trim(),
        DaoDien.trim(),
        DienVien.trim(),
        KhoiChieu,
        Number(ThoiLuong),
        Ngonngu.trim(),
        rated,
        noidung.trim(),
        Trailer.trim(),
      ],
    );
    for (const maTheLoai of danhSachMaTheLoai) {
      await client.query(
        `
        INSERT INTO "Phim_TheLoai"
        (
          "TenPhim",
          "MaTheLoai"
        )
        VALUES ($1, $2)
        `,
        [TenPhim.trim(), maTheLoai],
      );
    }

    await client.query("COMMIT");

    res.status(201).json({
      message: "Thêm phim thành công!",
    });
  } catch (error) {
    if (client) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Lỗi rollback:", rollbackError);
      }
    }

    console.error("LỖI THÊM PHIM:", error);

    res.status(500).json({
      message: "Thêm phim thất bại!",
      error: error.message,
    });
  } finally {
    if (client) client.release();
  }
});

app.get("/api/phim", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        p."AnhPhim",
        p."TenPhim",
        p."DaoDien",
        p."DienVien",

        STRING_AGG(tl."TenTheLoai", ', ')
          AS "TheLoai",

        p."KhoiChieu",
        p."ThoiLuong",
        p."Ngonngu",
        p."rated",
        p."noidung",
        p."Trailer",
        p."TrangThai"

      FROM "Phim" p

      LEFT JOIN "Phim_TheLoai" ptl
        ON p."TenPhim" = ptl."TenPhim"

      LEFT JOIN "TheLoai" tl
        ON ptl."MaTheLoai" = tl."MaTheLoai"

      GROUP BY
        p."AnhPhim",
        p."TenPhim",
        p."DaoDien",
        p."DienVien",
        p."KhoiChieu",
        p."ThoiLuong",
        p."Ngonngu",
        p."rated",
        p."noidung",
        p."Trailer",
        p."TrangThai"

      ORDER BY p."TenPhim"
    `);

    res.json(result.rows);
  } catch (error) {
    console.error("LỖI LẤY DANH SÁCH PHIM:", error);

    res.status(500).json({
      message: "Không thể lấy danh sách phim!",
      error: error.message,
    });
  }
});

app.delete("/api/phim/:tenPhim", async (req, res) => {
  let client;

  try {
    const tenPhim = req.params.tenPhim;

    if (!tenPhim) {
      return res.status(400).json({
        message: "Tên phim không hợp lệ!",
      });
    }

    client = await pool.connect();

    await client.query("BEGIN");

    const checkPhim = await client.query(
      `
      SELECT "TenPhim"
      FROM "Phim"
      WHERE "TenPhim" = $1
      `,
      [tenPhim],
    );

    if (checkPhim.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        message: "Không tìm thấy phim!",
      });
    }
    const checkVe = await client.query(
      `
      SELECT dv."MaDatVe"
      FROM "DatVe" dv
      INNER JOIN "SuatChieu" sc
        ON dv."MaSuatChieu" = sc."MaSuatChieu"
      WHERE sc."TenPhim" = $1
      LIMIT 1
      `,
      [tenPhim],
    );

    if (checkVe.rows.length > 0) {
      await client.query("ROLLBACK");

      return res.status(409).json({
        message: "Không thể xóa phim vì phim đã có người đặt vé!",
      });
    }

    await client.query(
      `
      DELETE FROM "SuatChieu"
      WHERE "TenPhim" = $1
      `,
      [tenPhim],
    );

    await client.query(
      `
      DELETE FROM "Phim_TheLoai"
      WHERE "TenPhim" = $1
      `,
      [tenPhim],
    );

    await client.query(
      `
      DELETE FROM "Phim"
      WHERE "TenPhim" = $1
      `,
      [tenPhim],
    );

    await client.query("COMMIT");

    res.json({
      success: true,
      message: `Đã xóa phim "${tenPhim}" thành công!`,
    });
  } catch (error) {
    if (client) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("LỖI ROLLBACK:", rollbackError);
      }
    }

    console.error("LỖI XÓA PHIM:", error);

    res.status(500).json({
      success: false,
      message: "Không thể xóa phim!",
      error: error.message,
    });
  } finally {
    if (client) client.release();
  }
});

app.get("/api/vemyt/:maTaiKhoan", async (req, res) => {
  try {
    const maTaiKhoan = Number(req.params.maTaiKhoan);

    if (!Number.isInteger(maTaiKhoan) || maTaiKhoan <= 0) {
      return res.status(400).json({
        message: "Mã tài khoản không hợp lệ!",
      });
    }

    const result = await pool.query(
      `
      SELECT
        dv."MaDatVe",
        tk."HoTen",
        p."TenPhim",
        pc."TenPhong",
        sc."NgayChieu",
        sc."GioChieu",

        COALESCE(
          dsDichVu."DichVu",
          'Không có dịch vụ'
        ) AS "DichVu",

        dv."TongTien",
        dv."PhuongThucThanhToan",
        dv."TrangThai",
        dv."NgayDat",
        dsGhe."Ghe"

      FROM "DatVe" dv

      INNER JOIN "TaiKhoan" tk
        ON dv."MaTaiKhoan" = tk."MaTaiKhoan"

      INNER JOIN "SuatChieu" sc
        ON dv."MaSuatChieu" = sc."MaSuatChieu"

      INNER JOIN "Phim" p
        ON sc."TenPhim" = p."TenPhim"

      INNER JOIN "PhongChieu" pc
        ON sc."MaPhong" = pc."MaPhong"

      LEFT JOIN LATERAL (
        SELECT STRING_AGG(g."SoGhe"::text, ', ') AS "Ghe"
        FROM "ChiTietDatVe" ctdv
        INNER JOIN "Ghe" g
          ON ctdv."MaGhe" = g."MaGhe"
        WHERE ctdv."MaDatVe" = dv."MaDatVe"
      ) dsGhe ON TRUE

      LEFT JOIN LATERAL (
        SELECT STRING_AGG(
          CONCAT(dvu."TenDichVu", ' × ', ctdvu."SoLuong"),
          ', '
        ) AS "DichVu"
        FROM "ChiTietDichVu" ctdvu
        INNER JOIN "DichVu" dvu
          ON ctdvu."MaDichVu" = dvu."MaDichVu"
        WHERE ctdvu."MaDatVe" = dv."MaDatVe"
      ) dsDichVu ON TRUE

      WHERE dv."MaTaiKhoan" = $1

      ORDER BY dv."NgayDat" DESC
      `,
      [maTaiKhoan],
    );

    console.log("VÉ CỦA TÀI KHOẢN:", result.rows);

    res.json(result.rows);
  } catch (error) {
    console.error("LỖI LẤY VÉ:", error);

    res.status(500).json({
      message: "Không thể lấy vé",
      error: error.message,
    });
  }
});

app.post("/api/ai/chat", async (req, res) => {
  const batDau = Date.now();
  let timeoutId;

  // Định dạng ngày tháng
  const dinhDangNgay = (value) => {
    if (!value) return "Chưa có thông tin";

    const date = new Date(value);

    if (isNaN(date.getTime())) return String(value);

    return date.toLocaleDateString("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
    });
  };

  // Định dạng giờ chiếu
  const dinhDangGio = (value) => {
    if (!value) return "Chưa có thông tin";

    if (typeof value === "string") {
      return value.substring(0, 5);
    }

    const date = new Date(value);

    if (isNaN(date.getTime())) return String(value);

    return date.toLocaleTimeString("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const layKhoangNgay = (message) => {
    const hienTai = new Date();

    const namHienTai = Number(
      new Intl.DateTimeFormat("en", {
        timeZone: "Asia/Ho_Chi_Minh",
        year: "numeric",
      }).format(hienTai),
    );

    let ngay, thang, nam;
    let match;

    //  15/11/2026 hoặc 15-11-2026
    match = message.match(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/);

    if (match) {
      ngay = Number(match[1]);
      thang = Number(match[2]);
      nam = Number(match[3]);
    } else {
      match = message.match(
        /ngày\s+(\d{1,2})\s+tháng\s+(\d{1,2})(?:\s+năm\s+(\d{4}))?/i,
      );

      if (match) {
        ngay = Number(match[1]);
        thang = Number(match[2]);
        nam = Number(match[3] || namHienTai);
      } else {
        // tháng 12/2026 hoặc tháng 12-2026
        match = message.match(/\btháng\s+(\d{1,2})[/-](\d{4})\b/i);

        if (match) {
          thang = Number(match[1]);
          nam = Number(match[2]);
        } else {
          // tháng 11 năm 2026 hoặc tháng 11
          match = message.match(/tháng\s+(\d{1,2})(?:\s+năm\s+(\d{4}))?/i);

          if (match) {
            thang = Number(match[1]);
            nam = Number(match[2] || namHienTai);
          }
        }
      }
    }

    if (!thang || thang < 1 || thang > 12 || !nam || nam < 1900) {
      return null;
    }

    const dinhDangISO = (date) => {
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, "0");
      const d = String(date.getDate()).padStart(2, "0");

      return `${y}-${m}-${d}`;
    };

    if (ngay !== undefined) {
      const kiemTra = new Date(nam, thang - 1, ngay);

      if (
        kiemTra.getFullYear() !== nam ||
        kiemTra.getMonth() !== thang - 1 ||
        kiemTra.getDate() !== ngay
      ) {
        return null;
      }

      const ngayTiepTheo = new Date(nam, thang - 1, ngay + 1);

      return {
        tuNgay: dinhDangISO(kiemTra),
        denNgay: dinhDangISO(ngayTiepTheo),
      };
    }

    return {
      tuNgay: dinhDangISO(new Date(nam, thang - 1, 1)),
      denNgay: dinhDangISO(new Date(nam, thang, 1)),
    };
  };

  try {
    console.log("\n CHATBOT ");

    const { message } = req.body;

    if (!message || typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập câu hỏi.",
      });
    }

    if (message.length > 1000) {
      return res.status(400).json({
        success: false,
        message: "Câu hỏi không được vượt quá 1000 ký tự.",
      });
    }

    const cauHoiCoDinh = [
      {
        keywords: ["đặt vé như thế nào", "cách đặt vé", "hướng dẫn đặt vé"],
        answer:
          "Dạ, bạn có thể đặt vé bằng cách chọn phim, chọn suất chiếu, chọn ghế ngồi, chọn dịch vụ nếu muốn, sau đó tiến hành thanh toán ạ.",
      },
      {
        keywords: [
          "website có những gì",
          "chức năng website",
          "website hỗ trợ gì",
        ],
        answer:
          "Dạ, website của mình sinh ra với mục đích giúp người dùng xem thông tin chi tiết từng phim và đặt vé dễ dàng hơn ạ.",
      },
      {
        keywords: ["xin chào", "chào bạn", "hello"],
        answer:
          "Dạ, xin chào bạn! Mình là trợ lý AI của rạp phim. Bạn cần mình hỗ trợ gì ạ?",
      },
      {
        keywords: ["tạo ra bạn", "phát triển bạn"],
        answer:
          "Dạ, mình được tạo ra bởi Đinh Hồng Quang trong một dự án cá nhân.",
      },
      {
        keywords: [
          "có bao nhiều phương thức thanh toán",
          "lựa chọn thanh toán",
        ],
        answer:
          "Dạ, Website hiện hỗ trợ 2 phương thức thanh toán: Thanh toán trực tuyến và Thanh toán tại quầy khi đến rạp ạ.",
      },
      {
        keywords: ["cảm ơn", "thanks", "thank you"],
        answer: "Dạ, rất vui được hỗ trợ bạn. Chúc bạn xem phim vui vẻ ạ!",
      },
    ];

    const tinNhan = message.trim().toLowerCase();

    const hoiLichChieu = /suất chiếu|lịch chiếu|chiếu|đang chiếu/.test(tinNhan);

    const khoangNgay = hoiLichChieu ? layKhoangNgay(tinNhan) : null;

    console.log("Khoảng ngày tìm suất chiếu:", khoangNgay);

    const tachTuKhoaPhim = (message) => {
      let tuKhoa = message.toLowerCase();

      const cumTuLoaiBo = [
        "tìm kiếm phim",
        "tìm phim",
        "phim có chữ",
        "có chữ",
        "tên phim có",
        "phim tên",
        "chứa từ",
        "chứa chữ",
        "phim nào",
        "lịch chiếu",
        "suất chiếu",
        "đang chiếu",
        "chiếu",
        "ngày",
        "tháng",
        "năm",
        "chứa",
      ];

      cumTuLoaiBo.forEach((cumTu) => {
        tuKhoa = tuKhoa.replace(new RegExp(cumTu, "gi"), " ");
      });

      return tuKhoa
        .replace(/\b\d{1,4}\b/g, " ")
        .replace(/[?!.,]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    };

    const tuKhoaPhim = tachTuKhoaPhim(tinNhan);

    console.log("Từ khóa tìm phim:", tuKhoaPhim);

    const cauTraLoiCoDinh = cauHoiCoDinh.find((item) =>
      item.keywords.some((keyword) => tinNhan.includes(keyword)),
    );

    if (cauTraLoiCoDinh) {
      return res.json({
        success: true,
        reply: cauTraLoiCoDinh.answer,
      });
    }

    let ratedValues = [];

    if (
      tinNhan.includes("không dành cho trẻ em") ||
      tinNhan.includes("không phù hợp với trẻ em") ||
      tinNhan.includes("không cho trẻ em")
    ) {
      ratedValues = ["T13", "T16", "T18"];
    } else if (
      tinNhan.includes("18+") ||
      tinNhan.includes("trên 18 tuổi") ||
      tinNhan.includes("từ 18 tuổi") ||
      tinNhan.includes("người lớn") ||
      tinNhan.includes("phim 18")
    ) {
      ratedValues = ["T18"];
    } else if (
      tinNhan.includes("16+") ||
      tinNhan.includes("từ 16 tuổi") ||
      tinNhan.includes("trên 16 tuổi") ||
      tinNhan.includes("phim 16")
    ) {
      ratedValues = ["T16", "T18"];
    } else if (
      tinNhan.includes("13+") ||
      tinNhan.includes("từ 13 tuổi") ||
      tinNhan.includes("trên 13 tuổi") ||
      tinNhan.includes("phim 13")
    ) {
      ratedValues = ["T13", "T16", "T18"];
    } else if (
      tinNhan.includes("trẻ em") ||
      tinNhan.includes("trẻ nhỏ") ||
      tinNhan.includes("thiếu nhi") ||
      tinNhan.includes("phim cho bé") ||
      tinNhan.includes("dưới 13 tuổi")
    ) {
      ratedValues = ["P", "K"];
    }

    console.log("Rated cần lọc:", ratedValues);

    const params = [message.trim()];

    let dieuKienSuatChieu = "FALSE";

    if (khoangNgay) {
      params.push(khoangNgay.tuNgay);
      const paramTuNgay = params.length;

      params.push(khoangNgay.denNgay);
      const paramDenNgay = params.length;

      dieuKienSuatChieu = `
        EXISTS (
          SELECT 1
          FROM "SuatChieu" sc
          WHERE sc."TenPhim" = p."TenPhim"
            AND sc."NgayChieu" >= $${paramTuNgay}::DATE
            AND sc."NgayChieu" < $${paramDenNgay}::DATE
        )
      `;
    }

    const danhSachTuKhoa = tuKhoaPhim.split(" ").filter((tu) => tu.length >= 2);

    const dieuKienTenPhim = [];

    danhSachTuKhoa.forEach((tu) => {
      params.push(tu);

      const paramIndex = params.length;

      dieuKienTenPhim.push(`p."TenPhim" ILIKE '%' || $${paramIndex} || '%'`);
    });

    const dieuKienTimTen =
      dieuKienTenPhim.length > 0 ? dieuKienTenPhim.join(" OR ") : "FALSE";

    let dieuKienLocRated = "TRUE";
    let dieuKienCoLocRated = "FALSE";

    if (ratedValues.length > 0) {
      params.push(ratedValues);

      const paramIndex = params.length;

      dieuKienLocRated = `p."rated" = ANY($${paramIndex}::TEXT[])`;

      dieuKienCoLocRated = "TRUE";
    }

    const result = await pool.query(
      `
      SELECT
        p."TenPhim",
        p."DaoDien",
        p."DienVien",
        p."KhoiChieu",
        p."ThoiLuong",
        p."Ngonngu",
        p."rated",

        STRING_AGG(
          DISTINCT tl."TenTheLoai",
          ', '
        ) AS "TheLoai"

      FROM "Phim" p

      LEFT JOIN "Phim_TheLoai" pt
        ON p."TenPhim" = pt."TenPhim"

      LEFT JOIN "TheLoai" tl
        ON pt."MaTheLoai" = tl."MaTheLoai"

      WHERE
        (
          (${dieuKienTimTen})
          OR $1 ILIKE '%' || tl."TenTheLoai" || '%'
          OR (${dieuKienCoLocRated})
          OR (${dieuKienSuatChieu})
        )

        AND (${dieuKienLocRated})

        AND p."TrangThai" = 'Hoạt động'

      GROUP BY
        p."TenPhim",
        p."DaoDien",
        p."DienVien",
        p."KhoiChieu",
        p."ThoiLuong",
        p."Ngonngu",
        p."rated"
      `,
      params,
    );

    console.log("Số phim tìm được:", result.rows.length);

    let movieContext = "";
    let scheduleContext = "";

    if (result.rows.length > 0) {
      movieContext = result.rows
        .map(
          (phim, index) => `
PHIM ${index + 1}:
- Tên phim: ${phim.TenPhim}
- Đạo diễn: ${phim.DaoDien || "Chưa có thông tin"}
- Diễn viên: ${phim.DienVien || "Chưa có thông tin"}
- Thể loại: ${phim.TheLoai || "Chưa có thông tin"}
- Khởi chiếu: ${dinhDangNgay(phim.KhoiChieu)}
- Thời lượng: ${phim.ThoiLuong || "Chưa có thông tin"} phút
- Ngôn ngữ: ${phim.Ngonngu || "Chưa có thông tin"}
- Phân loại: ${phim.rated || "Chưa có thông tin"}
`,
        )
        .join("\n");

      console.log("3. Đang tra cứu suất chiếu...");

      const danhSachTenPhim = result.rows.map((phim) => phim.TenPhim);

      const paramsSuatChieu = [danhSachTenPhim];

      let dieuKienLocNgay = `
        (
          sc."NgayChieu" > CURRENT_DATE
          OR (
            sc."NgayChieu" = CURRENT_DATE
            AND sc."GioChieu" >= LOCALTIME
          )
        )
      `;

      if (khoangNgay) {
        paramsSuatChieu.push(khoangNgay.tuNgay);
        paramsSuatChieu.push(khoangNgay.denNgay);

        dieuKienLocNgay = `
          sc."NgayChieu" >= $2::DATE
          AND sc."NgayChieu" < $3::DATE
        `;
      }

      const resultSuatChieu = await pool.query(
        `
        SELECT
          sc."MaSuatChieu",
          sc."TenPhim",
          sc."NgayChieu",
          sc."GioChieu",
          pc."TenPhong",

          COUNT(g."MaGhe") AS "TongSoGhe",

          SUM(
            CASE
              WHEN cd."MaGhe" IS NOT NULL THEN 1
              ELSE 0
            END
          ) AS "SoGheDaDat",

          SUM(
            CASE
              WHEN g."MaGhe" IS NOT NULL
                AND cd."MaGhe" IS NULL THEN 1
              ELSE 0
            END
          ) AS "SoGheTrong",

          SUM(
            CASE
              WHEN hg."LoaiGhe" = 'Thường'
                AND cd."MaGhe" IS NULL THEN 1
              ELSE 0
            END
          ) AS "GheThuongTrong",

          SUM(
            CASE
              WHEN hg."LoaiGhe" = 'VIP'
                AND cd."MaGhe" IS NULL THEN 1
              ELSE 0
            END
          ) AS "GheVIPTrong",

          SUM(
            CASE
              WHEN hg."LoaiGhe" = 'Đôi'
                AND cd."MaGhe" IS NULL THEN 1
              ELSE 0
            END
          ) AS "GheDoiTrong",

          SUM(
            CASE
              WHEN hg."LoaiGhe" = 'Thường' THEN 1
              ELSE 0
            END
          ) AS "TongGheThuong",

          SUM(
            CASE
              WHEN hg."LoaiGhe" = 'VIP' THEN 1
              ELSE 0
            END
          ) AS "TongGheVIP",

          SUM(
            CASE
              WHEN hg."LoaiGhe" = 'Đôi' THEN 1
              ELSE 0
            END
          ) AS "TongGheDoi",

          MIN(
            CASE
              WHEN hg."LoaiGhe" = 'Thường' THEN gg."Gia"
            END
          ) AS "GiaGheThuong",

          MIN(
            CASE
              WHEN hg."LoaiGhe" = 'VIP' THEN gg."Gia"
            END
          ) AS "GiaGheVIP",

          MIN(
            CASE
              WHEN hg."LoaiGhe" = 'Đôi' THEN gg."Gia"
            END
          ) AS "GiaGheDoi"

        FROM "SuatChieu" sc

        INNER JOIN "PhongChieu" pc
          ON sc."MaPhong" = pc."MaPhong"

        LEFT JOIN "Ghe" g
          ON g."MaPhong" = sc."MaPhong"

        LEFT JOIN "HangGhe" hg
          ON g."MaHang" = hg."MaHang"

        LEFT JOIN "GiaGhe" gg
          ON gg."LoaiGhe" = hg."LoaiGhe"

        LEFT JOIN "ChiTietDatVe" cd
          ON cd."MaSuatChieu" = sc."MaSuatChieu"
          AND cd."MaGhe" = g."MaGhe"

        WHERE
          sc."TenPhim" = ANY($1::TEXT[])
          AND (${dieuKienLocNgay})

        GROUP BY
          sc."MaSuatChieu",
          sc."TenPhim",
          sc."NgayChieu",
          sc."GioChieu",
          pc."TenPhong"

        ORDER BY
          sc."NgayChieu" ASC,
          sc."GioChieu" ASC
        `,
        paramsSuatChieu,
      );

      console.log("4. Số suất chiếu tìm được:", resultSuatChieu.rows.length);

      if (resultSuatChieu.rows.length > 0) {
        scheduleContext = resultSuatChieu.rows
          .map(
            (suat, index) => `
SUẤT CHIẾU ${index + 1}:
- Mã suất chiếu: ${suat.MaSuatChieu}
- Phim: ${suat.TenPhim}
- Ngày chiếu: ${dinhDangNgay(suat.NgayChieu)}
- Giờ chiếu: ${dinhDangGio(suat.GioChieu)}
- Phòng chiếu: ${suat.TenPhong}

THÔNG TIN GHẾ:
- Tổng số ghế: ${suat.TongSoGhe}
- Số ghế đã đặt: ${suat.SoGheDaDat}
- Số ghế còn trống: ${suat.SoGheTrong}

PHÂN LOẠI GHẾ CÒN TRỐNG:
- Ghế thường: ${suat.GheThuongTrong}
- Ghế VIP: ${suat.GheVIPTrong}
- Ghế đôi: ${suat.GheDoiTrong}

TỔNG SỐ GHẾ THEO LOẠI:
- Ghế thường: ${suat.TongGheThuong}
- Ghế VIP: ${suat.TongGheVIP}
- Ghế đôi: ${suat.TongGheDoi}

GIÁ TỪNG LOẠI GHẾ:
- Ghế thường: ${dinhDangTien(suat.GiaGheThuong)}
- Ghế VIP: ${dinhDangTien(suat.GiaGheVIP)}
- Ghế đôi: ${dinhDangTien(suat.GiaGheDoi)}
`,
          )
          .join("\n");
      } else {
        scheduleContext = khoangNgay
          ? `Không tìm thấy suất chiếu nào trong khoảng ${khoangNgay.tuNgay} đến trước ${khoangNgay.denNgay}.`
          : "Không tìm thấy suất chiếu sắp tới nào của những phim trên trong cơ sở dữ liệu.";
      }
    } else {
      movieContext = khoangNgay
        ? `Không tìm thấy phim nào có suất chiếu trong khoảng ${khoangNgay.tuNgay} đến trước ${khoangNgay.denNgay}.`
        : "Không tìm thấy phim nào khớp với tên phim được nhắc đến trong câu hỏi.";

      scheduleContext =
        "Chưa thể tra cứu suất chiếu vì chưa xác định được phim.";
    }

    console.log("Đang gửi dữ liệu");

    const gemini = await getGeminiAI();

    const yeuCauGemini = gemini.models.generateContent({
      model: "gemini-3.5-flash-lite",

      contents: message.trim(),

      config: {
        systemInstruction: `
Bạn là trợ lý AI của website đặt vé xem phim.

NHIỆM VỤ:
- Hỗ trợ người dùng tìm hiểu thông tin phim.
- Tra cứu lịch chiếu và suất chiếu.
- Hỗ trợ người dùng tìm hiểu quy trình đặt vé.
- Giải đáp câu hỏi về tài khoản và dịch vụ của rạp.
- Trả lời bằng tiếng Việt, thân thiện, dễ hiểu.

DỮ LIỆU PHIM TỪ POSTGRESQL:
${movieContext}

DỮ LIỆU SUẤT CHIẾU TỪ POSTGRESQL:
${scheduleContext}

QUY TẮC BẮT BUỘC:
1. Ưu tiên sử dụng dữ liệu PostgreSQL được cung cấp.
2. Khi người dùng hỏi lịch chiếu, phải sử dụng mục DỮ LIỆU SUẤT CHIẾU.
3. Nếu có suất chiếu, hãy liệt kê ngày chiếu, giờ chiếu và phòng chiếu.
4. Không được nhầm ngày khởi chiếu của phim với ngày có suất chiếu.
5. Không tự bịa tên phim, suất chiếu, giờ chiếu, phòng chiếu hoặc giá vé.
6. Nếu không tìm thấy suất chiếu, phải thông báo đúng khoảng thời gian khách hàng yêu cầu.
7. Nếu không tìm thấy phim, hãy thông báo chưa tìm thấy phim phù hợp trong hệ thống.
8. Nếu người dùng hỏi về vấn đề chung của website, hãy hỗ trợ trong phạm vi chức năng đặt vé xem phim.
9. Trả lời ngắn gọn, tự nhiên, dễ hiểu.

QUY TẮC TRA CỨU GHẾ:
10. Khi người dùng hỏi số lượng ghế còn trống, phải sử dụng dữ liệu ghế trong PostgreSQL.
11. Phải phân biệt rõ ghế thường, ghế VIP và ghế đôi.
12. Nếu người dùng hỏi tổng số ghế trống, hãy sử dụng trường SoGheTrong.
13. Nếu người dùng hỏi ghế thường, hãy sử dụng trường GheThuongTrong.
14. Nếu người dùng hỏi ghế VIP, hãy sử dụng trường GheVIPTrong.
15. Nếu người dùng hỏi ghế đôi, hãy sử dụng trường GheDoiTrong.
16. Không được tự tính hoặc suy đoán số ghế nếu dữ liệu PostgreSQL không có.
17. Nếu không tìm thấy suất chiếu phù hợp, hãy yêu cầu người dùng cung cấp tên phim hoặc thông tin suất chiếu cụ thể.
18. Phải phân biệt số ghế còn trống với tổng số ghế của phòng.
19. Khi trả lời, cần nêu rõ tên phim, ngày chiếu, giờ chiếu và phòng chiếu để tránh nhầm lẫn giữa các suất.

ĐIỀU KHOẢN VÀ CHÍNH SÁCH WEBSITE:
${dieuKhoanContext}

QUY TẮC TRẢ LỜI VỀ ĐIỀU KHOẢN:
20. Khi người dùng hỏi về điều khoản, chính sách, đổi vé, hủy vé, thanh toán hoặc bảo mật, hãy sử dụng nội dung điều khoản được cung cấp.
21. Không tự tạo ra quy định không có trong tài liệu.
22. Nếu tài liệu không đề cập đến vấn đề người dùng hỏi, hãy thông báo chưa có thông tin chính thức.
23. Trả lời đúng nội dung và không tự ý thay đổi ý nghĩa của các điều khoản.

QUY TẮC TRA CỨU GIÁ VÉ:
24. Khi người dùng hỏi giá vé, phải sử dụng dữ liệu giá ghế từ PostgreSQL.
25. Phải phân biệt giá ghế thường, ghế VIP và ghế đôi.
26. Nếu người dùng hỏi giá ghế thường, sử dụng trường GiaGheThuong.
27. Nếu người dùng hỏi giá ghế VIP, sử dụng trường GiaGheVIP.
28. Nếu người dùng hỏi giá ghế đôi, sử dụng trường GiaGheDoi.
29. Không tự suy đoán hoặc bịa giá vé.
30. Nếu người dùng hỏi giá vé của một suất chiếu cụ thể, phải xác định đúng tên phim, ngày chiếu, giờ chiếu và phòng chiếu.
31. Nếu dữ liệu không có giá của loại ghế được hỏi, hãy thông báo chưa có thông tin giá chính thức.

QUY TẮC TÌM KIẾM PHIM THEO THỂ LOẠI:
32. Khi người dùng hỏi tìm phim theo thể loại, phải sử dụng dữ liệu phim từ PostgreSQL.
33. Các thể loại phim phải được xác định từ trường TheLoai.
34. Nếu người dùng hỏi phim kinh dị, hãy liệt kê những phim có thể loại Kinh dị.
35. Nếu người dùng hỏi phim hành động, hãy liệt kê những phim có thể loại Hành động.
36. Nếu người dùng hỏi phim tình cảm, hãy liệt kê những phim có thể loại Tình cảm.
37. Chỉ được giới thiệu những phim thực sự tồn tại trong dữ liệu PostgreSQL.
38. Nếu tìm thấy nhiều phim cùng thể loại, hãy liệt kê tên phim và thông tin cơ bản của từng phim.
39. Nếu không tìm thấy phim thuộc thể loại được hỏi, hãy thông báo hiện chưa có phim phù hợp trong hệ thống.
40. Không tự bịa tên phim hoặc thể loại phim.

QUY TẮC TÌM KIẾM SUẤT CHIẾU THEO NGÀY VÀ THÁNG:
41. Khi khách hàng yêu cầu tìm phim có suất chiếu vào một ngày cụ thể, phải sử dụng dữ liệu suất chiếu PostgreSQL đã được lọc theo ngày đó.
42. Khi khách hàng yêu cầu tìm phim có suất chiếu trong một tháng, phải liệt kê những phim có ít nhất một suất chiếu trong tháng được yêu cầu.
43. Phải phân biệt tìm kiếm theo ngày cụ thể và tìm kiếm theo cả tháng.
44. Khi tìm kiếm theo ngày, chỉ được hiển thị các suất chiếu đúng ngày khách hàng yêu cầu.
45. Khi tìm kiếm theo tháng, chỉ được hiển thị các suất chiếu nằm trong tháng và năm khách hàng yêu cầu.
46. Không được tự ý thay đổi ngày hoặc tháng mà khách hàng đã cung cấp.
47. Nếu không có phim hoặc suất chiếu phù hợp trong khoảng thời gian được yêu cầu, hãy thông báo rõ ràng.
48. Nếu khách hàng không cung cấp năm, sử dụng năm hiện tại.
        `,
      },
    });

    const hetThoiGian = new Promise((_, reject) => {
      timeoutId = setTimeout(() => {
        reject(new Error("Gemini phản hồi quá 60 giây."));
      }, 60000);
    });

    const response = await Promise.race([yeuCauGemini, hetThoiGian]);

    console.log("Gemini đã phản hồi!");
    console.log("Tổng thời gian:", Date.now() - batDau, "ms");

    return res.json({
      success: true,
      reply: response.text || "Mình chưa tạo được câu trả lời.",
    });
  } catch (error) {
    console.error("LỖI CHATBOT:", error);
    console.error("Thời gian:", Date.now() - batDau, "ms");

    return res.status(500).json({
      success: false,
      message: error.message || "Chatbot đang gặp sự cố.",
    });
  } finally {
    clearTimeout(timeoutId);
  }
});

//fu

app.post("/api/dangky", async (req, res) => {
  const client = await pool.connect();

  try {
    const { HoTen, SoDienThoai, Gmail, MatKhau, OTP } = req.body;

    const gmail = String(Gmail || "")
      .trim()
      .toLowerCase();
    const otp = String(OTP || "").trim();

    if (!HoTen || !SoDienThoai || !gmail || !MatKhau || !otp) {
      return res.status(400).json({
        message: "Vui lòng nhập đầy đủ thông tin!",
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(gmail)) {
      return res.status(400).json({
        message: "Gmail không hợp lệ!",
      });
    }

    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({
        message: "Mã OTP phải gồm 6 chữ số!",
      });
    }

    if (MatKhau.length < 6) {
      return res.status(400).json({
        message: "Mật khẩu phải có ít nhất 6 ký tự!",
      });
    }

    await client.query("BEGIN");

    // Khóa dòng OTP để tránh hai yêu cầu đăng ký sử dụng cùng mã
    const otpResult = await client.query(
      `
      SELECT *
      FROM "OTPEmail"
      WHERE "Gmail" = $1
      FOR UPDATE
      `,
      [gmail],
    );

    if (otpResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "Bạn chưa yêu cầu mã OTP hoặc mã đã bị xóa!",
      });
    }

    const otpData = otpResult.rows[0];

    if (new Date(otpData.HetHan).getTime() < Date.now()) {
      await client.query(`DELETE FROM "OTPEmail" WHERE "Gmail" = $1`, [gmail]);

      await client.query("COMMIT");

      return res.status(400).json({
        message: "Mã OTP đã hết hạn. Vui lòng gửi mã mới!",
      });
    }

    if (otpData.SoLanNhapSai >= 5) {
      await client.query("COMMIT");

      return res.status(429).json({
        message: "Bạn đã nhập sai OTP quá nhiều lần. Vui lòng gửi mã mới!",
      });
    }

    const inputHash = hashOTP(gmail, otp);

    const hashMatches = crypto.timingSafeEqual(
      Buffer.from(inputHash, "hex"),
      Buffer.from(otpData.MaOTP, "hex"),
    );

    if (!hashMatches) {
      await client.query(
        `
        UPDATE "OTPEmail"
        SET "SoLanNhapSai" = "SoLanNhapSai" + 1
        WHERE "Gmail" = $1
        `,
        [gmail],
      );

      await client.query("COMMIT");

      return res.status(400).json({
        message: "Mã OTP không chính xác!",
      });
    }

    // Kiểm tra số điện thoại đã tồn tại chưa
    const checkPhone = await client.query(
      `
      SELECT 1
      FROM "TaiKhoan"
      WHERE "SoDienThoai" = $1
      `,
      [SoDienThoai],
    );

    if (checkPhone.rows.length > 0) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "Số điện thoại đã tồn tại!",
      });
    }

    // Kiểm tra Gmail đã tồn tại chưa
    const checkGmail = await client.query(
      `
      SELECT 1
      FROM "TaiKhoan"
      WHERE LOWER("Gmail") = $1
      `,
      [gmail],
    );

    if (checkGmail.rows.length > 0) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "Gmail đã được sử dụng!",
      });
    }

    // Tạo tài khoản sau khi OTP hợp lệ
    await client.query(
      `
      INSERT INTO "TaiKhoan"
      (
        "HoTen",
        "SoDienThoai",
        "Gmail",
        "MatKhau"
      )
      VALUES ($1, $2, $3, $4)
      `,
      [HoTen.trim(), SoDienThoai.trim(), gmail, MatKhau],
    );

    // OTP chỉ được sử dụng một lần
    await client.query(`DELETE FROM "OTPEmail" WHERE "Gmail" = $1`, [gmail]);

    await client.query("COMMIT");

    return res.json({
      message: "Đăng ký thành công!",
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("LỖI ĐĂNG KÝ:", error);

    if (error.code === "23505") {
      return res.status(400).json({
        message: "Số điện thoại hoặc Gmail đã tồn tại!",
      });
    }

    return res.status(500).json({
      message: "Đăng ký thất bại!",
    });
  } finally {
    client.release();
  }
});

app.post("/api/dangnhap", async (req, res) => {
  try {
    const { SoDienThoai, MatKhau } = req.body;

    if (!SoDienThoai || !MatKhau) {
      return res.status(400).json({
        message: "Vui lòng nhập số điện thoại và mật khẩu!",
      });
    }

    const result = await pool.query(
      `
      SELECT
        "MaTaiKhoan",
        "HoTen",
        "SoDienThoai",
        "VaiTro",
        "TrangThai"
      FROM "TaiKhoan"
      WHERE "SoDienThoai" = $1
        AND "MatKhau" = $2
      `,
      [SoDienThoai, MatKhau],
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        message: "Số điện thoại hoặc mật khẩu không đúng!",
      });
    }

    const user = result.rows[0];

    if (user.TrangThai !== "Hoạt động") {
      return res.status(403).json({
        message: "Tài khoản đã bị khóa!",
      });
    }

    req.session.maTaiKhoan = user.MaTaiKhoan;
    req.session.hoTen = user.HoTen;
    req.session.vaiTro = user.VaiTro;

    req.session.save((err) => {
      if (err) {
        console.error("Lỗi lưu session:", err);

        return res.status(500).json({
          message: "Không thể lưu phiên đăng nhập!",
        });
      }

      console.log("SESSION SAU KHI ĐĂNG NHẬP:", req.session);

      return res.json({
        message: "Đăng nhập thành công!",
        user: user,
      });
    });
  } catch (error) {
    console.error("LỖI ĐĂNG NHẬP:", error);

    res.status(500).json({
      message: "Đăng nhập thất bại!",
      error: error.message,
    });
  }
});

// test

app.get("/api/taikhoan", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        "MaTaiKhoan",
        "HoTen",
        "SoDienThoai",
        "VaiTro",
        "NgayTao",
        "TrangThai"
      FROM "TaiKhoan"
      ORDER BY "MaTaiKhoan" ASC
    `);

    res.json(result.rows);
  } catch (error) {
    console.error("LỖI LẤY DANH SÁCH TÀI KHOẢN:", error);

    res.status(500).json({
      message: "Không thể lấy danh sách tài khoản!",
      error: error.message,
    });
  }
});

app.put("/api/taikhoan/:id/trangthai", async (req, res) => {
  try {
    const maTaiKhoan = Number(req.params.id);

    if (isNaN(maTaiKhoan)) {
      return res.status(400).json({
        message: "Mã tài khoản không hợp lệ!",
      });
    }

    const checkAccount = await pool.query(
      `
      SELECT
        "MaTaiKhoan",
        "TrangThai"
      FROM "TaiKhoan"
      WHERE "MaTaiKhoan" = $1
      `,
      [maTaiKhoan],
    );

    if (checkAccount.rows.length === 0) {
      return res.status(404).json({
        message: "Không tìm thấy tài khoản!",
      });
    }

    const trangThaiHienTai = checkAccount.rows[0].TrangThai.trim();

    let trangThaiMoi;

    if (trangThaiHienTai === "Hoạt động") {
      trangThaiMoi = "Bị khóa";
    } else if (trangThaiHienTai === "Bị khóa") {
      trangThaiMoi = "Hoạt động";
    } else {
      return res.status(400).json({
        message: "Trạng thái tài khoản không hợp lệ!",
      });
    }
    await pool.query(
      `
      UPDATE "TaiKhoan"
      SET "TrangThai" = $1
      WHERE "MaTaiKhoan" = $2
      `,
      [trangThaiMoi, maTaiKhoan],
    );

    res.json({
      message: "Cập nhật trạng thái thành công!",
      TrangThai: trangThaiMoi,
    });
  } catch (error) {
    console.error("LỖI KHÓA/MỞ KHÓA TÀI KHOẢN:", error);

    res.status(500).json({
      message: "Không thể cập nhật trạng thái tài khoản!",
      error: error.message,
    });
  }
});

app.put("/api/taikhoan/:id/vaitro", async (req, res) => {
  try {
    const maTaiKhoan = Number(req.params.id);
    const { VaiTro } = req.body;

    if (isNaN(maTaiKhoan)) {
      return res.status(400).json({
        message: "Mã tài khoản không hợp lệ!",
      });
    }

    const danhSachVaiTro = ["Quản lý", "Nhân viên", "Khách hàng"];

    if (!danhSachVaiTro.includes(VaiTro)) {
      return res.status(400).json({
        message: "Vai trò không hợp lệ!",
      });
    }

    const checkAccount = await pool.query(
      `
      SELECT *
      FROM "TaiKhoan"
      WHERE "MaTaiKhoan" = $1
      `,
      [maTaiKhoan],
    );

    if (checkAccount.rows.length === 0) {
      return res.status(404).json({
        message: "Không tìm thấy tài khoản!",
      });
    }

    await pool.query(
      `
      UPDATE "TaiKhoan"
      SET "VaiTro" = $1
      WHERE "MaTaiKhoan" = $2
      `,
      [VaiTro, maTaiKhoan],
    );

    res.json({
      message: "Đổi quyền thành công!",
      VaiTro: VaiTro,
    });
  } catch (error) {
    console.error("LỖI ĐỔI QUYỀN:", error);

    res.status(500).json({
      message: "Không thể đổi quyền tài khoản!",
      error: error.message,
    });
  }
});

//xóa

app.delete("/api/taikhoan/:id", async (req, res) => {
  try {
    const maTaiKhoan = Number(req.params.id);

    if (isNaN(maTaiKhoan)) {
      return res.status(400).json({
        message: "Mã tài khoản không hợp lệ!",
      });
    }

    const result = await pool.query(
      `
      DELETE FROM "TaiKhoan"
      WHERE "MaTaiKhoan" = $1
      RETURNING "MaTaiKhoan"
      `,
      [maTaiKhoan],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Không tìm thấy tài khoản!",
      });
    }

    res.json({
      message: "Xóa tài khoản thành công!",
    });
  } catch (error) {
    console.error("LỖI XÓA TÀI KHOẢN:", error);

    res.status(500).json({
      message: "Xóa tài khoản thất bại!",
      error: error.message,
    });
  }
});

app.get("/api/suatchieu/:tenPhim", async (req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT
        sc."MaSuatChieu",
        sc."TenPhim",
        sc."MaPhong",
        pc."TenPhong",
        sc."NgayChieu",
        sc."GioChieu"
      FROM "SuatChieu" sc
      INNER JOIN "PhongChieu" pc
        ON sc."MaPhong" = pc."MaPhong"
      WHERE sc."TenPhim" = $1
      ORDER BY sc."NgayChieu" ASC, sc."GioChieu" ASC
      `,
      [req.params.tenPhim],
    );

    const danhSachSuat = result.rows.map((suat) => {
      let gioChieu = suat.GioChieu;

      if (gioChieu instanceof Date) {
        gioChieu =
          String(gioChieu.getUTCHours()).padStart(2, "0") +
          ":" +
          String(gioChieu.getUTCMinutes()).padStart(2, "0");
      } else if (typeof gioChieu === "string") {
        gioChieu = gioChieu.substring(0, 5);
      }

      return {
        MaSuatChieu: suat.MaSuatChieu,
        TenPhim: suat.TenPhim,
        MaPhong: suat.MaPhong,
        TenPhong: suat.TenPhong,
        NgayChieu: suat.NgayChieu,
        GioChieu: gioChieu,
      };
    });

    res.json(danhSachSuat);
  } catch (error) {
    console.error("LỖI LẤY SUẤT CHIẾU:", error);

    res.status(500).json({
      message: "Không thể lấy suất chiếu",
    });
  }
});

app.get("/api/ghe/:maSuatChieu", async (req, res) => {
  try {
    const maSuatChieu = Number(req.params.maSuatChieu);

    if (!Number.isInteger(maSuatChieu)) {
      return res.status(400).json({
        success: false,
        message: "Mã suất chiếu không hợp lệ!",
      });
    }

    const result = await pool.query(
      `
      SELECT
        g."MaGhe",
        g."MaPhong",
        g."MaHang",
        g."SoGhe",
        hg."TenHang",
        hg."LoaiGhe",
        gg."Gia"
      FROM "Ghe" g
      INNER JOIN "HangGhe" hg
        ON g."MaHang" = hg."MaHang"
      INNER JOIN "GiaGhe" gg
        ON hg."LoaiGhe" = gg."LoaiGhe"
      INNER JOIN "SuatChieu" sc
        ON g."MaPhong" = sc."MaPhong"
      WHERE sc."MaSuatChieu" = $1
      ORDER BY
        hg."MaHang" ASC,
        CASE
          WHEN SUBSTRING(
            g."SoGhe"
            FROM LENGTH(hg."TenHang") + 1
          ) ~ '^[0-9]+$'
          THEN SUBSTRING(
            g."SoGhe"
            FROM LENGTH(hg."TenHang") + 1
          )::INTEGER
          ELSE NULL
        END ASC
      `,
      [maSuatChieu],
    );

    res.json(result.rows);
  } catch (error) {
    console.error("LỖI LẤY GHẾ:", error);

    res.status(500).json({
      success: false,
      message: "Không thể lấy danh sách ghế",
      error: error.message,
    });
  }
});

app.get("/api/ghe-dadat/:maSuatChieu", async (req, res) => {
  try {
    const maSuatChieu = Number(req.params.maSuatChieu);

    if (!Number.isInteger(maSuatChieu)) {
      return res.status(400).json({
        message: "Mã suất chiếu không hợp lệ!",
      });
    }

    const result = await pool.query(
      `
      SELECT
        cd."MaGhe",
        g."SoGhe"
      FROM "ChiTietDatVe" cd
      INNER JOIN "Ghe" g
        ON cd."MaGhe" = g."MaGhe"
      WHERE cd."MaSuatChieu" = $1
      `,
      [maSuatChieu],
    );

    res.json(result.rows);
  } catch (error) {
    console.error("LỖI LẤY GHẾ ĐÃ ĐẶT:", error);

    res.status(500).json({
      message: "Không thể lấy ghế đã đặt",
    });
  }
});

app.get("/api/nuoc", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT *
      FROM "Nuoc"
    `);

    res.json(result.rows);
  } catch (error) {
    console.error("LỖI LẤY DANH SÁCH NƯỚC:", error);

    res.status(500).json({
      message: "Không thể lấy danh sách nước",
    });
  }
});

app.post("/api/datve", async (req, res) => {
  let client;
  let transactionStarted = false;

  try {
    const {
      maTaiKhoan,
      maSuatChieu,
      ghe,
      tongTien,
      phuongThucThanhToan,
      dichVu,
    } = req.body;

    if (!maTaiKhoan) {
      return res.status(401).json({
        success: false,
        message: "Không xác định được tài khoản!",
      });
    }

    if (
      !Number.isInteger(Number(maSuatChieu)) ||
      !Array.isArray(ghe) ||
      ghe.length === 0 ||
      !ghe.every((id) => Number.isInteger(Number(id)) && Number(id) > 0)
    ) {
      return res.status(400).json({
        success: false,
        message: "Thông tin suất chiếu hoặc ghế không hợp lệ!",
      });
    }

    const danhSachGhe = [...new Set(ghe.map(Number))];

    if (danhSachGhe.length !== ghe.length) {
      return res.status(400).json({
        success: false,
        message: "Danh sách ghế có mã bị trùng!",
      });
    }

    client = await pool.connect();

    await client.query("BEGIN");
    transactionStarted = true;
    const ketQuaGhe = await client.query(
      `
      SELECT
        g."MaGhe",
        g."SoGhe",
        g."LoaiGhe",
        gg."Gia"
      FROM "Ghe" g
      INNER JOIN "GiaGhe" gg
        ON g."LoaiGhe" = gg."LoaiGhe"
      INNER JOIN "SuatChieu" sc
        ON sc."MaPhong" = g."MaPhong"
      WHERE sc."MaSuatChieu" = $1
        AND g."MaGhe" = ANY($2::INTEGER[])
      ORDER BY g."MaGhe"
      FOR UPDATE OF g
      `,
      [Number(maSuatChieu), danhSachGhe],
    );

    if (ketQuaGhe.rows.length !== danhSachGhe.length) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(400).json({
        success: false,
        message: "Có ghế không tồn tại hoặc không thuộc phòng của suất chiếu!",
      });
    }

    const check = await client.query(
      `
      SELECT "MaGhe"
      FROM "ChiTietDatVe"
      WHERE "MaSuatChieu" = $1
        AND "MaGhe" = ANY($2::INTEGER[])
      `,
      [Number(maSuatChieu), danhSachGhe],
    );

    if (check.rows.length > 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(409).json({
        success: false,
        message: "Có ghế đã được người khác đặt trước!",
      });
    }

    const tongTienGhe = ketQuaGhe.rows.reduce(
      (tong, item) => tong + Number(item.Gia),
      0,
    );

    const danhSachDichVu = Array.isArray(dichVu) ? dichVu : [];

    const tongSoLuongDichVu = danhSachDichVu.reduce(
      (tong, dv) => tong + Number(dv.soLuong),
      0,
    );

    if (tongSoLuongDichVu !== danhSachGhe.length) {
      throw new Error("Tổng số lượng dịch vụ phải bằng số ghế đã chọn!");
    }

    if (danhSachDichVu.length === 0) {
      throw new Error("Vui lòng chọn dịch vụ!");
    }

    let tongTienDichVu = 0;
    const danhSachDichVuHopLe = [];

    for (const dv of danhSachDichVu) {
      const maDichVu = Number(dv.maDichVu);
      const soLuong = Number(dv.soLuong);

      if (
        !Number.isInteger(maDichVu) ||
        maDichVu <= 0 ||
        !Number.isInteger(soLuong) ||
        soLuong <= 0
      ) {
        throw new Error("Thông tin dịch vụ không hợp lệ!");
      }

      const ketQuaDichVu = await client.query(
        `
        SELECT
          "MaDichVu",
          "Gia"
        FROM "DichVu"
        WHERE "MaDichVu" = $1
        `,
        [maDichVu],
      );

      if (ketQuaDichVu.rows.length === 0) {
        throw new Error(`Không tìm thấy dịch vụ có mã ${maDichVu}!`);
      }

      const donGia = Number(ketQuaDichVu.rows[0].Gia);

      if (!Number.isFinite(donGia) || donGia < 0) {
        throw new Error("Giá dịch vụ không hợp lệ!");
      }

      tongTienDichVu += soLuong * donGia;

      danhSachDichVuHopLe.push({
        maDichVu,
        soLuong,
        donGia,
      });
    }

    const tongTienThucTe = tongTienGhe + tongTienDichVu;

    const datVe = await client.query(
      `
      INSERT INTO "DatVe"
      (
        "MaTaiKhoan",
        "MaSuatChieu",
        "TongTien",
        "PhuongThucThanhToan"
      )
      VALUES ($1, $2, $3, $4)
      RETURNING "MaDatVe"
      `,
      [
        Number(maTaiKhoan),
        Number(maSuatChieu),
        tongTienThucTe,
        phuongThucThanhToan,
      ],
    );

    const maDatVe = datVe.rows[0].MaDatVe;

    for (const item of ketQuaGhe.rows) {
      await client.query(
        `
        INSERT INTO "ChiTietDatVe"
        (
          "MaDatVe",
          "MaSuatChieu",
          "MaGhe",
          "DonGia"
        )
        VALUES ($1, $2, $3, $4)
        `,
        [maDatVe, Number(maSuatChieu), item.MaGhe, item.Gia],
      );
    }

    for (const dv of danhSachDichVuHopLe) {
      await client.query(
        `
        INSERT INTO "ChiTietDichVu"
        (
          "MaDatVe",
          "MaDichVu",
          "SoLuong",
          "DonGia"
        )
        VALUES ($1, $2, $3, $4)
        `,
        [maDatVe, dv.maDichVu, dv.soLuong, dv.donGia],
      );
    }

    await client.query("COMMIT");
    transactionStarted = false;

    return res.json({
      success: true,
      maDatVe,
      tongTien: tongTienThucTe,
      message: "Đặt vé thành công!",
    });
  } catch (error) {
    console.error("LỖI ĐẶT VÉ:", error);

    if (client && transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Lỗi rollback:", rollbackError);
      }
    }

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Có ghế đã được người khác đặt trước!",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Đặt vé thất bại!",
      error: error.message,
    });
  } finally {
    if (client) {
      client.release();
    }
  }
});

app.get("/api/phongchieu", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        "MaPhong",
        "TenPhong",
        "SoLuongGhe"
      FROM "PhongChieu"
      ORDER BY "MaPhong" ASC
    `);

    res.json(result.rows);
  } catch (error) {
    console.error("LỖI LẤY PHÒNG:", error);

    res.status(500).json({
      message: "Không thể lấy danh sách phòng chiếu",
    });
  }
});

app.post("/api/suatchieu", async (req, res) => {
  try {
    const { tenPhim, maPhong, ngayChieu, gioChieu } = req.body;

    if (!tenPhim || !maPhong || !ngayChieu || !gioChieu) {
      return res.status(400).json({
        message: "Vui lòng nhập đầy đủ thông tin!",
      });
    }

    const checkPhim = await pool.query(
      `
      SELECT "TenPhim"
      FROM "Phim"
      WHERE "TenPhim" = $1
      `,
      [tenPhim],
    );

    if (checkPhim.rows.length === 0) {
      return res.status(404).json({
        message: "Không tìm thấy phim!",
      });
    }

    const checkPhong = await pool.query(
      `
      SELECT "MaPhong"
      FROM "PhongChieu"
      WHERE "MaPhong" = $1
      `,
      [Number(maPhong)],
    );

    if (checkPhong.rows.length === 0) {
      return res.status(404).json({
        message: "Không tìm thấy phòng chiếu!",
      });
    }

    const checkTrung = await pool.query(
      `
      SELECT "MaSuatChieu"
      FROM "SuatChieu"
      WHERE "MaPhong" = $1
        AND "NgayChieu" = $2
        AND "GioChieu" = $3
      `,
      [Number(maPhong), ngayChieu, gioChieu],
    );

    if (checkTrung.rows.length > 0) {
      return res.status(409).json({
        message: "Phòng này đã có suất chiếu vào thời gian này!",
      });
    }

    await pool.query(
      `
      INSERT INTO "SuatChieu"
      (
        "TenPhim",
        "MaPhong",
        "NgayChieu",
        "GioChieu"
      )
      VALUES ($1, $2, $3, $4)
      `,
      [tenPhim, Number(maPhong), ngayChieu, gioChieu],
    );

    res.json({
      success: true,
      message: "Thêm suất chiếu thành công!",
    });
  } catch (error) {
    console.error("LỖI THÊM SUẤT CHIẾU:", error);

    res.status(500).json({
      message: "Không thể thêm suất chiếu",
      error: error.message,
    });
  }
});

app.delete("/api/suatchieu/:maSuatChieu", async (req, res) => {
  try {
    const maSuatChieu = Number(req.params.maSuatChieu);

    if (!Number.isInteger(maSuatChieu) || maSuatChieu <= 0) {
      return res.status(400).json({
        message: "Mã suất chiếu không hợp lệ!",
      });
    }

    const checkVe = await pool.query(
      `
      SELECT "MaDatVe"
      FROM "DatVe"
      WHERE "MaSuatChieu" = $1
      LIMIT 1
      `,
      [maSuatChieu],
    );

    if (checkVe.rows.length > 0) {
      return res.status(409).json({
        message: "Không thể xóa suất chiếu vì đã có người đặt vé!",
      });
    }

    const result = await pool.query(
      `
      DELETE FROM "SuatChieu"
      WHERE "MaSuatChieu" = $1
      RETURNING "MaSuatChieu"
      `,
      [maSuatChieu],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Không tìm thấy suất chiếu!",
      });
    }

    res.json({
      success: true,
      message: "Xóa suất chiếu thành công!",
    });
  } catch (error) {
    console.error("LỖI XÓA SUẤT CHIẾU:", error);

    res.status(500).json({
      message: "Không thể xóa suất chiếu",
      error: error.message,
    });
  }
});

app.get("/api/admin/chitietkhachhang/:maSuatChieu", async (req, res) => {
  try {
    const maSuatChieu = Number(req.params.maSuatChieu);

    if (!Number.isInteger(maSuatChieu) || maSuatChieu <= 0) {
      return res.status(400).json({
        message: "Mã suất chiếu không hợp lệ!",
      });
    }

    const result = await pool.query(
      `
      SELECT
        dv."MaDatVe",
        tk."HoTen",
        tk."SoDienThoai",
        p."TenPhim",
        pc."TenPhong",
        sc."NgayChieu",
        sc."GioChieu",
        ghe."Ghe",
        dv."TongTien",
        dichvu."DichVu"
      FROM "DatVe" dv
      INNER JOIN "TaiKhoan" tk
        ON dv."MaTaiKhoan" = tk."MaTaiKhoan"
      INNER JOIN "SuatChieu" sc
        ON dv."MaSuatChieu" = sc."MaSuatChieu"
      INNER JOIN "Phim" p
        ON sc."TenPhim" = p."TenPhim"
      INNER JOIN "PhongChieu" pc
        ON sc."MaPhong" = pc."MaPhong"

      LEFT JOIN LATERAL (
        SELECT STRING_AGG(g."SoGhe"::text, ', ') AS "Ghe"
        FROM "ChiTietDatVe" ctdv
        INNER JOIN "Ghe" g
          ON ctdv."MaGhe" = g."MaGhe"
        WHERE ctdv."MaDatVe" = dv."MaDatVe"
      ) ghe ON TRUE

      LEFT JOIN LATERAL (
        SELECT STRING_AGG(
          d."TenDichVu" || ' x' || ctdv2."SoLuong"::text,
          ', '
        ) AS "DichVu"
        FROM "ChiTietDichVu" ctdv2
        INNER JOIN "DichVu" d
          ON ctdv2."MaDichVu" = d."MaDichVu"
        WHERE ctdv2."MaDatVe" = dv."MaDatVe"
      ) dichvu ON TRUE

      WHERE dv."MaSuatChieu" = $1
      ORDER BY dv."MaDatVe" DESC
      `,
      [maSuatChieu],
    );

    res.json(result.rows);
  } catch (error) {
    console.error("LỖI CHI TIẾT KHÁCH HÀNG:", error);

    res.status(500).json({
      message: "Không thể lấy thông tin khách hàng",
      error: error.message,
    });
  }
});

//xoa ve
app.delete("/api/admin/xoave/:maDatVe", async (req, res) => {
  const maDatVe = Number(req.params.maDatVe);

  if (!Number.isInteger(maDatVe) || maDatVe <= 0) {
    return res.status(400).json({
      message: "Mã đặt vé không hợp lệ!",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const checkVe = await client.query(
      `
      SELECT "MaDatVe", "MaSuatChieu"
      FROM "DatVe"
      WHERE "MaDatVe" = $1
      `,
      [maDatVe],
    );

    if (checkVe.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        message: "Không tìm thấy vé!",
      });
    }

    await client.query(`DELETE FROM "ChiTietDichVu" WHERE "MaDatVe" = $1`, [
      maDatVe,
    ]);

    await client.query(`DELETE FROM "ChiTietDatVe" WHERE "MaDatVe" = $1`, [
      maDatVe,
    ]);

    await client.query(`DELETE FROM "DatVe" WHERE "MaDatVe" = $1`, [maDatVe]);

    await client.query("COMMIT");

    res.json({
      success: true,
      message: "Xóa vé thành công!",
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("LỖI XÓA VÉ:", error);

    res.status(500).json({
      message: "Không thể xóa vé",
      error: error.message,
    });
  } finally {
    client.release();
  }
});

app.put("/api/phim/:tenphim/trangthai", async (req, res) => {
  try {
    const tenPhim = req.params.tenphim;
    const { TrangThai } = req.body;

    if (TrangThai !== "Hoạt động" && TrangThai !== "Ngừng chiếu") {
      return res.status(400).json({
        message: "Trạng thái không hợp lệ!",
      });
    }

    const result = await pool.query(
      `
      UPDATE "Phim"
      SET "TrangThai" = $1
      WHERE "TenPhim" = $2
      RETURNING "TenPhim"
      `,
      [TrangThai, tenPhim],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Không tìm thấy phim!",
      });
    }

    res.json({
      message: "Cập nhật trạng thái thành công!",
      TrangThai: TrangThai,
    });
  } catch (error) {
    console.error("Lỗi cập nhật trạng thái:", error);

    res.status(500).json({
      message: "Lỗi server khi cập nhật trạng thái!",
    });
  }
});

// thể loại

app.get("/api/theloai", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT *
      FROM "TheLoai"
      ORDER BY "MaTheLoai" ASC
    `);

    res.json(result.rows);
  } catch (error) {
    console.error("Lỗi lấy thể loại:", error);

    res.status(500).json({
      message: "Lỗi server!",
      error: error.message,
    });
  }
});

// Thêm thể loại
app.post("/api/theloai", async (req, res) => {
  try {
    const { TenTheLoai } = req.body;

    if (!TenTheLoai || TenTheLoai.trim() === "") {
      return res.status(400).json({
        message: "Tên thể loại không được để trống!",
      });
    }

    await pool.query(
      `
      INSERT INTO "TheLoai" ("TenTheLoai")
      VALUES ($1)
      `,
      [TenTheLoai.trim()],
    );

    res.json({
      message: "Thêm thể loại thành công!",
    });
  } catch (error) {
    console.error("Lỗi thêm thể loại:", error);

    if (error.code === "23505") {
      return res.status(400).json({
        message: "Thể loại này đã tồn tại!",
      });
    }

    res.status(500).json({
      message: "Lỗi server!",
      error: error.message,
    });
  }
});

app.put("/api/theloai/:ma", async (req, res) => {
  try {
    const ma = Number(req.params.ma);
    const { TenTheLoai } = req.body;

    if (!Number.isInteger(ma) || ma <= 0) {
      return res.status(400).json({
        message: "Mã thể loại không hợp lệ!",
      });
    }

    if (!TenTheLoai || TenTheLoai.trim() === "") {
      return res.status(400).json({
        message: "Tên thể loại không được để trống!",
      });
    }

    const result = await pool.query(
      `
      UPDATE "TheLoai"
      SET "TenTheLoai" = $1
      WHERE "MaTheLoai" = $2
      `,
      [TenTheLoai.trim(), ma],
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        message: "Không tìm thấy thể loại!",
      });
    }

    res.json({
      message: "Sửa thể loại thành công!",
    });
  } catch (error) {
    console.error("Lỗi sửa thể loại:", error);

    if (error.code === "23505") {
      return res.status(400).json({
        message: "Tên thể loại này đã tồn tại!",
      });
    }

    res.status(500).json({
      message: "Lỗi server!",
      error: error.message,
    });
  }
});
app.delete("/api/theloai/:id", async (req, res) => {
  try {
    const maTheLoai = Number(req.params.id);

    if (!Number.isInteger(maTheLoai) || maTheLoai <= 0) {
      return res.status(400).json({
        message: "Mã thể loại không hợp lệ!",
      });
    }

    const checkResult = await pool.query(
      `
      SELECT p."TenPhim"
      FROM "Phim_TheLoai" ptl
      INNER JOIN "Phim" p
        ON ptl."TenPhim" = p."TenPhim"
      WHERE ptl."MaTheLoai" = $1
      LIMIT 1
      `,
      [maTheLoai],
    );

    if (checkResult.rows.length > 0) {
      return res.status(400).json({
        message: "Thể loại này đang được dùng cho phim!",
      });
    }

    const result = await pool.query(
      `
      DELETE FROM "TheLoai"
      WHERE "MaTheLoai" = $1
      `,
      [maTheLoai],
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        message: "Không tìm thấy thể loại!",
      });
    }

    res.json({
      message: "Xóa thể loại thành công!",
    });
  } catch (error) {
    console.error("LỖI XÓA THỂ LOẠI:", error);

    res.status(500).json({
      message: "Không thể xóa thể loại!",
      error: error.message,
    });
  }
});
//them tk

app.post("/api/taikhoan", async (req, res) => {
  try {
    const { HoTen, SoDienThoai, MatKhau } = req.body;

    if (!HoTen || !SoDienThoai || !MatKhau) {
      return res.status(400).json({
        message: "Vui lòng nhập đầy đủ thông tin!",
      });
    }

    const checkAccount = await pool.query(
      `
      SELECT "MaTaiKhoan"
      FROM "TaiKhoan"
      WHERE "SoDienThoai" = $1
      `,
      [SoDienThoai],
    );

    if (checkAccount.rows.length > 0) {
      return res.status(400).json({
        message: "Số điện thoại đã tồn tại!",
      });
    }
    await pool.query(
      `
      INSERT INTO "TaiKhoan"
      (
        "HoTen",
        "SoDienThoai",
        "MatKhau"
      )
      VALUES ($1, $2, $3)
      `,
      [HoTen, SoDienThoai, MatKhau],
    );

    res.json({
      message: "Thêm tài khoản thành công!",
    });
  } catch (error) {
    console.error("LỖI THÊM TÀI KHOẢN:", error);

    if (error.code === "23505") {
      return res.status(400).json({
        message: "Số điện thoại đã tồn tại!",
      });
    }

    res.status(500).json({
      message: "Lỗi khi thêm tài khoản!",
      error: error.message,
    });
  }
});

app.get("/api/doanhthu", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        p."TenPhim",
        p."AnhPhim",
        p."TrangThai",

        COALESCE(ve."SoVeBan", 0) AS "SoVeBan",

        COALESCE(dt."TongDoanhThu", 0) AS "TongDoanhThu"

      FROM "Phim" p

      LEFT JOIN
      (
        -- ĐẾM SỐ VÉ
        SELECT
          sc."TenPhim",
          COUNT(cd."MaChiTiet") AS "SoVeBan"

        FROM "SuatChieu" sc

        INNER JOIN "DatVe" dv
          ON sc."MaSuatChieu" = dv."MaSuatChieu"

        INNER JOIN "ChiTietDatVe" cd
          ON dv."MaDatVe" = cd."MaDatVe"

        WHERE dv."TrangThai" = 'Đã đặt'

        GROUP BY sc."TenPhim"

      ) ve
        ON p."TenPhim" = ve."TenPhim"

      LEFT JOIN
      (
        -- TÍNH DOANH THU
        SELECT
          sc."TenPhim",
          SUM(dv."TongTien") AS "TongDoanhThu"

        FROM "SuatChieu" sc

        INNER JOIN "DatVe" dv
          ON sc."MaSuatChieu" = dv."MaSuatChieu"

        WHERE dv."TrangThai" = 'Đã đặt'

        GROUP BY sc."TenPhim"

      ) dt
        ON p."TenPhim" = dt."TenPhim"

      ORDER BY p."TenPhim" ASC
    `);

    res.json(result.rows);
  } catch (error) {
    console.error("LỖI LẤY DOANH THU:", error);

    res.status(500).json({
      message: "Không thể lấy dữ liệu doanh thu!",
      error: error.message,
    });
  }
});

app.put("/api/taikhoan/:id/matkhau", async (req, res) => {
  try {
    const maTaiKhoan = Number(req.params.id);
    const { MatKhau } = req.body;

    if (!Number.isInteger(maTaiKhoan) || maTaiKhoan <= 0) {
      return res.status(400).json({
        message: "Mã tài khoản không hợp lệ!",
      });
    }

    if (!MatKhau || MatKhau.trim() === "") {
      return res.status(400).json({
        message: "Mật khẩu không được để trống!",
      });
    }

    const checkAccount = await pool.query(
      `
      SELECT "MaTaiKhoan", "HoTen"
      FROM "TaiKhoan"
      WHERE "MaTaiKhoan" = $1
      `,
      [maTaiKhoan],
    );

    if (checkAccount.rows.length === 0) {
      return res.status(404).json({
        message: "Không tìm thấy tài khoản!",
      });
    }

    await pool.query(
      `
      UPDATE "TaiKhoan"
      SET "MatKhau" = $1
      WHERE "MaTaiKhoan" = $2
      `,
      [MatKhau, maTaiKhoan],
    );

    res.json({
      message: "Đổi mật khẩu thành công!",
    });
  } catch (error) {
    console.error("LỖI SỬA MẬT KHẨU:", error);

    res.status(500).json({
      message: "Không thể sửa mật khẩu tài khoản!",
      error: error.message,
    });
  }
});

app.get("/api/phim/:tenPhim", async (req, res) => {
  try {
    const { tenPhim } = req.params;

    const result = await pool.query(
      `
      SELECT
        p."AnhPhim",
        p."TenPhim",
        p."DaoDien",
        p."DienVien",

        STRING_AGG(
          tl."TenTheLoai",
          ', '
        ) AS "TheLoai",

        p."KhoiChieu",
        p."ThoiLuong",
        p."Ngonngu",
        p."rated",
        p."noidung",
        p."Trailer",
        p."TrangThai"

      FROM "Phim" p

      LEFT JOIN "Phim_TheLoai" ptl
        ON p."TenPhim" = ptl."TenPhim"

      LEFT JOIN "TheLoai" tl
        ON ptl."MaTheLoai" = tl."MaTheLoai"

      WHERE p."TenPhim" = $1

      GROUP BY
        p."AnhPhim",
        p."TenPhim",
        p."DaoDien",
        p."DienVien",
        p."KhoiChieu",
        p."ThoiLuong",
        p."Ngonngu",
        p."rated",
        p."noidung",
        p."Trailer",
        p."TrangThai"
      `,
      [tenPhim],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Không tìm thấy phim!",
      });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error("LỖI LẤY CHI TIẾT PHIM:", error);

    res.status(500).json({
      message: "Không thể lấy thông tin phim!",
      error: error.message,
    });
  }
});

app.get("/api/phim/:tenPhim/theloai", async (req, res) => {
  try {
    const { tenPhim } = req.params;

    const result = await pool.query(
      `
      SELECT "MaTheLoai"
      FROM "Phim_TheLoai"
      WHERE "TenPhim" = $1
      `,
      [tenPhim],
    );

    const maTheLoai = result.rows.map((item) => item.MaTheLoai);

    res.json(maTheLoai);
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Lỗi server!",
    });
  }
});

app.put("/api/phim/:tenPhim", async (req, res) => {
  let client;
  let transactionStarted = false;

  try {
    const { tenPhim } = req.params;

    const {
      TenPhim,
      AnhPhim,
      DaoDien,
      DienVien,
      KhoiChieu,
      ThoiLuong,
      Ngonngu,
      rated,
      noidung,
      MaTheLoai,
    } = req.body;

    if (!TenPhim) {
      return res.status(400).json({
        message: "Tên phim không được để trống!",
      });
    }

    if (!Array.isArray(MaTheLoai) || MaTheLoai.length === 0) {
      return res.status(400).json({
        message: "Phim phải có ít nhất một thể loại!",
      });
    }

    client = await pool.connect();
    await client.query("BEGIN");
    transactionStarted = true;

    const checkMovie = await client.query(
      `
      SELECT "TenPhim"
      FROM "Phim"
      WHERE "TenPhim" = $1
      `,
      [tenPhim],
    );

    if (checkMovie.rows.length === 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(404).json({
        message: "Không tìm thấy phim!",
      });
    }

    if (TenPhim !== tenPhim) {
      const checkNewName = await client.query(
        `
        SELECT "TenPhim"
        FROM "Phim"
        WHERE "TenPhim" = $1
        `,
        [TenPhim],
      );

      if (checkNewName.rows.length > 0) {
        await client.query("ROLLBACK");
        transactionStarted = false;

        return res.status(400).json({
          message: "Tên phim mới đã tồn tại!",
        });
      }
    }

    await client.query(
      `
      DELETE FROM "Phim_TheLoai"
      WHERE "TenPhim" = $1
      `,
      [tenPhim],
    );

    await client.query(
      `
      UPDATE "Phim"
      SET
        "TenPhim" = $1,
        "AnhPhim" = $2,
        "DaoDien" = $3,
        "DienVien" = $4,
        "KhoiChieu" = $5,
        "ThoiLuong" = $6,
        "Ngonngu" = $7,
        "rated" = $8,
        "noidung" = $9
      WHERE "TenPhim" = $10
      `,
      [
        TenPhim,
        AnhPhim,
        DaoDien,
        DienVien,
        KhoiChieu || null,
        ThoiLuong || null,
        Ngonngu,
        rated,
        noidung,
        tenPhim,
      ],
    );

    for (const maTheLoai of MaTheLoai) {
      await client.query(
        `
        INSERT INTO "Phim_TheLoai"
        (
          "TenPhim",
          "MaTheLoai"
        )
        VALUES ($1, $2)
        `,
        [TenPhim, Number(maTheLoai)],
      );
    }

    await client.query("COMMIT");
    transactionStarted = false;

    res.json({
      message: "Cập nhật phim thành công!",
    });
  } catch (error) {
    console.error("LỖI CẬP NHẬT PHIM:", error);

    if (client && transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("LỖI ROLLBACK:", rollbackError);
      }
    }

    res.status(500).json({
      message: "Lỗi server khi cập nhật phim!",
    });
  } finally {
    if (client) {
      client.release();
    }
  }
});

app.get("/api/ai/suat-chieu", async (req, res) => {
  try {
    const tenPhim = (req.query.tenPhim || "").trim();
    const ngay = (req.query.ngay || "").trim();

    if (ngay && !/^\d{4}-\d{2}-\d{2}$/.test(ngay)) {
      return res.status(400).json({
        success: false,
        message: "Ngày phải có định dạng YYYY-MM-DD.",
      });
    }

    let query = `
      SELECT
        sc."MaSuatChieu",
        sc."TenPhim",
        sc."NgayChieu",
        sc."GioChieu",
        pc."MaPhong",
        pc."TenPhong",
        pc."SoLuongGhe"
      FROM "SuatChieu" sc
      JOIN "PhongChieu" pc
        ON sc."MaPhong" = pc."MaPhong"
      WHERE
        ($1 = '' OR sc."TenPhim" ILIKE $2)
    `;

    const params = [tenPhim, `%${tenPhim}%`];

    if (ngay) {
      query += `
        AND sc."NgayChieu" = $3
      `;
      params.push(ngay);
    } else {
      query += `
        AND sc."NgayChieu" >= CURRENT_DATE
      `;
    }

    query += `
      ORDER BY sc."NgayChieu", sc."GioChieu"
    `;

    const result = await pool.query(query, params);

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error("Lỗi API suất chiếu:", error);

    res.status(500).json({
      success: false,
      message: "Không thể tra cứu suất chiếu.",
    });
  }
});

app.get("/api/ai/ghe-trong", async (req, res) => {
  try {
    const maSuatChieu = Number(req.query.maSuatChieu);

    if (!Number.isInteger(maSuatChieu) || maSuatChieu <= 0) {
      return res.status(400).json({
        success: false,
        message: "Mã suất chiếu không hợp lệ.",
      });
    }

    const result = await pool.query(
      `
      SELECT
        g."MaGhe",
        g."SoGhe",
        hg."LoaiGhe",
        CASE
          WHEN ctdv."MaGhe" IS NULL THEN 'Trống'
          ELSE 'Đã đặt'
        END AS "TrangThai"

      FROM "SuatChieu" sc

      JOIN "Ghe" g
        ON g."MaPhong" = sc."MaPhong"

      LEFT JOIN "HangGhe" hg
        ON g."MaHang" = hg."MaHang"

      LEFT JOIN "ChiTietDatVe" ctdv
        ON ctdv."MaGhe" = g."MaGhe"
        AND ctdv."MaSuatChieu" = sc."MaSuatChieu"

      WHERE sc."MaSuatChieu" = $1

      ORDER BY g."MaGhe"
      `,
      [maSuatChieu],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy suất chiếu hoặc ghế.",
      });
    }

    res.json({
      success: true,
      data: result.rows,
      tongSoGhe: result.rows.length,
      soGheTrong: result.rows.filter((g) => g.TrangThai === "Trống").length,
    });
  } catch (error) {
    console.error("Lỗi API ghế trống:", error);

    res.status(500).json({
      success: false,
      message: "Không thể kiểm tra ghế.",
    });
  }
});

app.get("/api/ai/dich-vu", async (req, res) => {
  try {
    const [dichVu, nuoc] = await Promise.all([
      pool.query(`
        SELECT
          "MaDichVu",
          "TenDichVu",
          "Gia"
        FROM "DichVu"
        ORDER BY "MaDichVu" ASC
      `),

      pool.query(`
        SELECT *
        FROM "Nuoc"
      `),
    ]);

    res.json({
      success: true,
      dichVu: dichVu.rows,
      nuoc: nuoc.rows,
    });
  } catch (error) {
    console.error("Lỗi API dịch vụ:", error);

    res.status(500).json({
      success: false,
      message: "Không thể lấy thông tin dịch vụ.",
    });
  }
});

app.post("/api/ai/dat-ve", async (req, res) => {
  let client;
  let daBatDau = false;

  try {
    const maTaiKhoan = req.session?.maTaiKhoan;

    if (!maTaiKhoan) {
      return res.status(401).json({
        success: false,
        message: "Bạn cần đăng nhập để đặt vé.",
      });
    }

    const { maSuatChieu, ghe, phuongThucThanhToan } = req.body;

    if (!Number.isInteger(Number(maSuatChieu)) || Number(maSuatChieu) <= 0) {
      return res.status(400).json({
        success: false,
        message: "Mã suất chiếu không hợp lệ.",
      });
    }

    if (
      !Array.isArray(ghe) ||
      ghe.length === 0 ||
      ghe.length > 10 ||
      !ghe.every((x) => typeof x === "string" && x.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "Danh sách ghế không hợp lệ.",
      });
    }

    const danhSachGhe = ghe.map((x) => x.trim());

    if (new Set(danhSachGhe).size !== danhSachGhe.length) {
      return res.status(400).json({
        success: false,
        message: "Danh sách ghế có ghế bị trùng.",
      });
    }

    if (
      typeof phuongThucThanhToan !== "string" ||
      !phuongThucThanhToan.trim() ||
      phuongThucThanhToan.trim().length > 50
    ) {
      return res.status(400).json({
        success: false,
        message: "Phương thức thanh toán không hợp lệ.",
      });
    }

    client = await pool.connect();
    await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
    daBatDau = true;

    const taiKhoan = await client.query(
      `
      SELECT "MaTaiKhoan", "TrangThai"
      FROM "TaiKhoan"
      WHERE "MaTaiKhoan" = $1
      FOR UPDATE
      `,
      [Number(maTaiKhoan)],
    );

    if (
      taiKhoan.rows.length === 0 ||
      taiKhoan.rows[0].TrangThai !== "Hoạt động"
    ) {
      await client.query("ROLLBACK");
      daBatDau = false;

      return res.status(403).json({
        success: false,
        message: "Tài khoản không tồn tại hoặc đã bị khóa.",
      });
    }

    const suatChieu = await client.query(
      `
      SELECT
        "MaSuatChieu",
        "TenPhim",
        "MaPhong",
        "NgayChieu",
        "GioChieu"
      FROM "SuatChieu"
      WHERE "MaSuatChieu" = $1
        AND (
          "NgayChieu" > CURRENT_DATE
          OR (
            "NgayChieu" = CURRENT_DATE
            AND "GioChieu" > CURRENT_TIME
          )
        )
      FOR UPDATE
      `,
      [Number(maSuatChieu)],
    );

    if (suatChieu.rows.length === 0) {
      await client.query("ROLLBACK");
      daBatDau = false;

      return res.status(404).json({
        success: false,
        message: "Suất chiếu không tồn tại hoặc đã qua giờ chiếu.",
      });
    }

    const thongTinSuat = suatChieu.rows[0];

    const ketQuaGhe = await client.query(
      `
      SELECT
        "MaGhe",
        "SoGhe",
        "LoaiGhe"
      FROM "Ghe"
      WHERE "MaPhong" = $1
        AND "SoGhe" = ANY($2::varchar[])
      ORDER BY "MaGhe"
      FOR UPDATE
      `,
      [thongTinSuat.MaPhong, danhSachGhe],
    );

    if (ketQuaGhe.rows.length !== danhSachGhe.length) {
      await client.query("ROLLBACK");
      daBatDau = false;

      return res.status(400).json({
        success: false,
        message: "Có ghế không tồn tại trong phòng chiếu.",
      });
    }

    const gheDaDatResult = await client.query(
      `
      SELECT g."MaGhe", g."SoGhe"
      FROM "Ghe" g
      INNER JOIN "ChiTietDatVe" ctdv
        ON ctdv."MaGhe" = g."MaGhe"
       AND ctdv."MaSuatChieu" = $1
      WHERE g."MaPhong" = $2
        AND g."SoGhe" = ANY($3::varchar[])
      `,
      [Number(maSuatChieu), thongTinSuat.MaPhong, danhSachGhe],
    );

    if (gheDaDatResult.rows.length > 0) {
      await client.query("ROLLBACK");
      daBatDau = false;

      return res.status(409).json({
        success: false,
        message: "Một số ghế đã được người khác đặt.",
        gheDaDat: gheDaDatResult.rows.map((item) => item.SoGhe),
      });
    }

    const giaVeResult = await client.query(
      `
      SELECT "Gia"
      FROM "DichVu"
      WHERE "TenDichVu" = $1
      LIMIT 1
      `,
      ["Ve xem phim"],
    );

    if (giaVeResult.rows.length === 0) {
      await client.query("ROLLBACK");
      daBatDau = false;

      return res.status(500).json({
        success: false,
        message: "Chưa cấu hình giá vé trong database.",
      });
    }

    const donGia = Number(giaVeResult.rows[0].Gia);
    const tongTien = donGia * ketQuaGhe.rows.length;

    const donVe = await client.query(
      `
      INSERT INTO "DatVe" (
        "MaTaiKhoan",
        "MaSuatChieu",
        "TongTien",
        "PhuongThucThanhToan"
      )
      VALUES ($1, $2, $3, $4)
      RETURNING "MaDatVe"
      `,
      [
        Number(maTaiKhoan),
        Number(maSuatChieu),
        tongTien,
        phuongThucThanhToan.trim(),
      ],
    );

    const maDatVe = donVe.rows[0].MaDatVe;

    for (const item of ketQuaGhe.rows) {
      await client.query(
        `
        INSERT INTO "ChiTietDatVe" (
          "MaDatVe",
          "MaSuatChieu",
          "MaGhe",
          "DonGia"
        )
        VALUES ($1, $2, $3, $4)
        `,
        [maDatVe, Number(maSuatChieu), item.MaGhe, donGia],
      );
    }

    await client.query("COMMIT");
    daBatDau = false;

    return res.status(201).json({
      success: true,
      message: "Đặt vé thành công.",
      data: {
        maDatVe,
        maTaiKhoan: Number(maTaiKhoan),
        tenPhim: thongTinSuat.TenPhim,
        maSuatChieu: Number(maSuatChieu),
        ngayChieu: thongTinSuat.NgayChieu,
        gioChieu: thongTinSuat.GioChieu,
        ghe: ketQuaGhe.rows.map((item) => ({
          maGhe: item.MaGhe,
          soGhe: item.SoGhe,
          loaiGhe: item.LoaiGhe,
        })),
        soLuongVe: ketQuaGhe.rows.length,
        donGia,
        tongTien,
        phuongThucThanhToan,
      },
    });
  } catch (error) {
    if (client && daBatDau) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Lỗi rollback:", rollbackError);
      }
    }

    console.error("Lỗi API AI đặt vé:", error);

    if (error.code === "23505" || error.code === "40001") {
      return res.status(409).json({
        success: false,
        message: "Ghế vừa được người khác đặt. Vui lòng chọn ghế khác.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Không thể tạo đơn đặt vé.",
    });
  } finally {
    if (client) client.release();
  }
});

app.get("/api/phongchieu/:id", async (req, res) => {
  try {
    const maPhong = Number(req.params.id);

    if (!Number.isInteger(maPhong) || maPhong <= 0) {
      return res.status(400).json({
        success: false,
        message: "Mã phòng không hợp lệ!",
      });
    }

    const phong = await pool.query(
      `
      SELECT "MaPhong", "TenPhong", "SoLuongGhe"
      FROM "PhongChieu"
      WHERE "MaPhong" = $1
      `,
      [maPhong],
    );

    if (phong.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy phòng!",
      });
    }

    const hang = await pool.query(
      `
      SELECT
        hg."MaHang",
        hg."TenHang",
        hg."LoaiGhe",
        COUNT(g."MaGhe") AS "SoLuongGhe"
      FROM "HangGhe" hg
      LEFT JOIN "Ghe" g ON g."MaHang" = hg."MaHang"
      WHERE hg."MaPhong" = $1
      GROUP BY hg."MaHang", hg."TenHang", hg."LoaiGhe"
      ORDER BY hg."MaHang"
      `,
      [maPhong],
    );

    res.json({
      success: true,
      phong: phong.rows[0],
      hangGhe: hang.rows,
    });
  } catch (error) {
    console.error("LỖI CHI TIẾT PHÒNG:", error);

    res.status(500).json({
      success: false,
      message: "Không thể lấy chi tiết phòng!",
    });
  }
});

async function taoHangGhe(client, maPhong, hangGhe) {
  for (const hang of hangGhe) {
    const tenHang = String(hang.tenHang).trim();
    const loaiGhe = String(hang.loaiGhe).trim();
    const soLuongGhe = Number(hang.soLuongGhe);

    const result = await client.query(
      `
      INSERT INTO "HangGhe" (
        "MaPhong",
        "TenHang",
        "LoaiGhe"
      )
      VALUES ($1, $2, $3)
      RETURNING "MaHang"
      `,
      [maPhong, tenHang, loaiGhe],
    );

    const maHang = result.rows[0].MaHang;

    for (let i = 1; i <= soLuongGhe; i++) {
      const soGhe = `${tenHang}${i}`;

      await client.query(
        `
        INSERT INTO "Ghe" (
          "MaPhong",
          "MaHang",
          "SoGhe",
          "LoaiGhe"
        )
        VALUES ($1, $2, $3, $4)
        `,
        [maPhong, maHang, soGhe, loaiGhe],
      );
    }
  }
}

app.put("/api/phongchieu/:id", async (req, res) => {
  let client;
  let daBatDau = false;

  try {
    const maPhong = Number(req.params.id);
    const tenPhong = String(req.body.tenPhong || "").trim();
    const hangGhe = req.body.hangGhe;

    if (!Number.isInteger(maPhong) || maPhong <= 0 || !tenPhong) {
      return res.status(400).json({
        success: false,
        message: "Thông tin phòng không hợp lệ!",
      });
    }

    const loiKiemTra = kiemTraHangGhe(hangGhe);

    if (loiKiemTra) {
      return res.status(400).json({
        success: false,
        message: loiKiemTra,
      });
    }

    client = await pool.connect();
    await client.query("BEGIN");
    daBatDau = true;

    const checkPhong = await client.query(
      `
      SELECT "MaPhong"
      FROM "PhongChieu"
      WHERE "MaPhong" = $1
      `,
      [maPhong],
    );

    if (checkPhong.rows.length === 0) {
      await client.query("ROLLBACK");
      daBatDau = false;

      return res.status(404).json({
        success: false,
        message: "Không tìm thấy phòng!",
      });
    }

    const checkTen = await client.query(
      `
      SELECT "MaPhong"
      FROM "PhongChieu"
      WHERE "TenPhong" = $1
        AND "MaPhong" <> $2
      `,
      [tenPhong, maPhong],
    );

    if (checkTen.rows.length > 0) {
      await client.query("ROLLBACK");
      daBatDau = false;

      return res.status(409).json({
        success: false,
        message: "Tên phòng đã được sử dụng!",
      });
    }

    const checkDatVe = await client.query(
      `
      SELECT cd."MaChiTiet"
      FROM "ChiTietDatVe" cd
      INNER JOIN "Ghe" g ON cd."MaGhe" = g."MaGhe"
      WHERE g."MaPhong" = $1
      LIMIT 1
      `,
      [maPhong],
    );

    if (checkDatVe.rows.length > 0) {
      await client.query("ROLLBACK");
      daBatDau = false;

      return res.status(409).json({
        success: false,
        message: "Phòng đã có vé được đặt. Không thể thay đổi sơ đồ ghế!",
      });
    }

    await client.query(`DELETE FROM "Ghe" WHERE "MaPhong" = $1`, [maPhong]);

    await client.query(`DELETE FROM "HangGhe" WHERE "MaPhong" = $1`, [maPhong]);

    const soLuongGhe = hangGhe.reduce(
      (tong, hang) => tong + Number(hang.soLuongGhe),
      0,
    );

    await client.query(
      `
      UPDATE "PhongChieu"
      SET "TenPhong" = $1,
          "SoLuongGhe" = $2
      WHERE "MaPhong" = $3
      `,
      [tenPhong, soLuongGhe, maPhong],
    );

    await taoHangGhe(client, maPhong, hangGhe);

    await client.query("COMMIT");
    daBatDau = false;

    res.json({
      success: true,
      message: "Cập nhật phòng chiếu thành công!",
    });
  } catch (error) {
    if (client && daBatDau) {
      try {
        await client.query("ROLLBACK");
      } catch (e) {
        console.error(e);
      }
    }

    console.error("LỖI SỬA PHÒNG:", error);

    res.status(500).json({
      success: false,
      message: "Không thể cập nhật phòng!",
      error: error.message,
    });
  } finally {
    if (client) client.release();
  }
});

app.delete("/api/phongchieu/:id", async (req, res) => {
  let client;
  let daBatDau = false;

  try {
    const maPhong = Number(req.params.id);

    if (!Number.isInteger(maPhong) || maPhong <= 0) {
      return res.status(400).json({
        success: false,
        message: "Mã phòng không hợp lệ!",
      });
    }

    client = await pool.connect();
    await client.query("BEGIN");
    daBatDau = true;

    const check = await client.query(
      `
      SELECT "MaPhong"
      FROM "PhongChieu"
      WHERE "MaPhong" = $1
      `,
      [maPhong],
    );

    if (check.rows.length === 0) {
      await client.query("ROLLBACK");
      daBatDau = false;

      return res.status(404).json({
        success: false,
        message: "Không tìm thấy phòng!",
      });
    }

    const checkSuat = await client.query(
      `
      SELECT "MaSuatChieu"
      FROM "SuatChieu"
      WHERE "MaPhong" = $1
      LIMIT 1
      `,
      [maPhong],
    );

    if (checkSuat.rows.length > 0) {
      await client.query("ROLLBACK");
      daBatDau = false;

      return res.status(409).json({
        success: false,
        message: "Không thể xóa phòng đã có suất chiếu!",
      });
    }

    await client.query(`DELETE FROM "Ghe" WHERE "MaPhong" = $1`, [maPhong]);

    await client.query(`DELETE FROM "HangGhe" WHERE "MaPhong" = $1`, [maPhong]);

    await client.query(`DELETE FROM "PhongChieu" WHERE "MaPhong" = $1`, [
      maPhong,
    ]);

    await client.query("COMMIT");
    daBatDau = false;

    res.json({
      success: true,
      message: "Xóa phòng chiếu thành công!",
    });
  } catch (error) {
    if (client && daBatDau) {
      try {
        await client.query("ROLLBACK");
      } catch (e) {
        console.error(e);
      }
    }

    console.error("LỖI XÓA PHÒNG:", error);

    res.status(500).json({
      success: false,
      message: "Không thể xóa phòng!",
      error: error.message,
    });
  } finally {
    if (client) client.release();
  }
});

app.get("/api/giaghe", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT "LoaiGhe", "Gia"
      FROM "GiaGhe"
      ORDER BY
        CASE "LoaiGhe"
          WHEN 'Thường' THEN 1
          WHEN 'VIP' THEN 2
          WHEN 'Đôi' THEN 3
          ELSE 4
        END
    `);

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error("LỖI LẤY GIÁ GHẾ:", error);

    res.status(500).json({
      success: false,
      message: "Không thể lấy giá ghế!",
    });
  }
});

app.put("/api/giaghe", async (req, res) => {
  let client;
  let daBatDau = false;

  try {
    const giaGhe = req.body.giaGhe;
    const cacLoai = ["Thường", "VIP", "Đôi"];

    if (!giaGhe || typeof giaGhe !== "object") {
      return res.status(400).json({
        success: false,
        message: "Dữ liệu giá ghế không hợp lệ!",
      });
    }

    for (const loai of cacLoai) {
      const gia = Number(giaGhe[loai]);

      if (!Number.isFinite(gia) || gia <= 0) {
        return res.status(400).json({
          success: false,
          message: `Giá ghế ${loai} không hợp lệ!`,
        });
      }
    }

    client = await pool.connect();
    await client.query("BEGIN");
    daBatDau = true;

    for (const loai of cacLoai) {
      await client.query(
        `
        UPDATE "GiaGhe"
        SET "Gia" = $1
        WHERE "LoaiGhe" = $2
        `,
        [Number(giaGhe[loai]), loai],
      );
    }

    await client.query("COMMIT");
    daBatDau = false;

    res.json({
      success: true,
      message: "Cập nhật giá ghế thành công!",
    });
  } catch (error) {
    if (client && daBatDau) {
      try {
        await client.query("ROLLBACK");
      } catch (e) {
        console.error(e);
      }
    }

    console.error("LỖI CẬP NHẬT GIÁ:", error);

    res.status(500).json({
      success: false,
      message: "Không thể cập nhật giá ghế!",
      error: error.message,
    });
  } finally {
    if (client) client.release();
  }
});

app.post("/api/phongchieu", async (req, res) => {
  let client;
  let daBatDau = false;

  try {
    const { tenPhong, hangGhe } = req.body;

    if (!tenPhong || !tenPhong.trim()) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập tên phòng!",
      });
    }

    if (!Array.isArray(hangGhe) || hangGhe.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Phòng phải có ít nhất một hàng ghế!",
      });
    }

    const danhSachTenHang = new Set();

    for (const hang of hangGhe) {
      const tenHang = String(hang.tenHang || "")
        .trim()
        .toUpperCase();

      const loaiGhe = hang.loaiGhe;
      const soLuongGhe = Number(hang.soLuongGhe);

      if (!/^[A-Z]{1,2}$/.test(tenHang)) {
        return res.status(400).json({
          success: false,
          message: "Tên hàng chỉ được chứa 1-2 chữ cái A-Z!",
        });
      }

      if (danhSachTenHang.has(tenHang)) {
        return res.status(400).json({
          success: false,
          message: `Hàng ${tenHang} đang bị trùng!`,
        });
      }

      danhSachTenHang.add(tenHang);

      if (!["Thường", "VIP", "Đôi"].includes(loaiGhe)) {
        return res.status(400).json({
          success: false,
          message: `Loại ghế của hàng ${tenHang} không hợp lệ!`,
        });
      }

      if (!Number.isInteger(soLuongGhe) || soLuongGhe <= 0) {
        return res.status(400).json({
          success: false,
          message: `Số lượng ghế hàng ${tenHang} phải là số nguyên dương!`,
        });
      }

      if (
        (loaiGhe === "Thường" || loaiGhe === "VIP") &&
        soLuongGhe % 11 !== 0
      ) {
        return res.status(400).json({
          success: false,
          message: `Hàng ${tenHang} loại ${loaiGhe} phải có số ghế chia hết cho 11!`,
        });
      }

      if (loaiGhe === "Đôi" && soLuongGhe % 6 !== 0) {
        return res.status(400).json({
          success: false,
          message: `Hàng ${tenHang} loại Đôi phải có số ghế chia hết cho 6!`,
        });
      }
    }

    const tongSoGhe = hangGhe.reduce(
      (tong, hang) => tong + Number(hang.soLuongGhe),
      0,
    );

    client = await pool.connect();
    await client.query("BEGIN");
    daBatDau = true;

    const kiemTraPhong = await client.query(
      `
      SELECT "MaPhong"
      FROM "PhongChieu"
      WHERE "TenPhong" = $1
      `,
      [tenPhong.trim()],
    );

    if (kiemTraPhong.rows.length > 0) {
      await client.query("ROLLBACK");
      daBatDau = false;

      return res.status(400).json({
        success: false,
        message: "Tên phòng đã tồn tại!",
      });
    }
    const resultPhong = await client.query(
      `
      INSERT INTO "PhongChieu" (
        "TenPhong",
        "SoLuongGhe"
      )
      VALUES ($1, $2)
      RETURNING "MaPhong"
      `,
      [tenPhong.trim(), tongSoGhe],
    );

    const maPhong = resultPhong.rows[0].MaPhong;
    await taoHangGhe(client, maPhong, hangGhe);

    await client.query("COMMIT");
    daBatDau = false;

    return res.status(201).json({
      success: true,
      message: "Thêm phòng chiếu thành công!",
      maPhong,
      tongSoGhe,
    });
  } catch (error) {
    if (client && daBatDau) {
      try {
        await client.query("ROLLBACK");
      } catch (e) {
        console.error(e);
      }
    }

    console.error("LỖI THÊM PHÒNG:", error);

    return res.status(500).json({
      success: false,
      message: "Lỗi thêm phòng chiếu!",
      error: error.message,
    });
  } finally {
    if (client) client.release();
  }
});

app.get("/api/dichvu", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT "MaDichVu", "TenDichVu", "Gia"
      FROM "DichVu"
      ORDER BY "MaDichVu" DESC
    `);

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error("LỖI LẤY DỊCH VỤ:", error);

    res.status(500).json({
      success: false,
      message: "Không thể lấy danh sách dịch vụ!",
    });
  }
});
app.post("/api/dichvu", async (req, res) => {
  try {
    const tenDichVu = String(req.body.tenDichVu || "").trim();
    const gia = Number(req.body.gia);

    if (!tenDichVu || tenDichVu.length > 255) {
      return res.status(400).json({
        success: false,
        message: "Tên dịch vụ không hợp lệ!",
      });
    }

    if (!Number.isFinite(gia) || gia < 0) {
      return res.status(400).json({
        success: false,
        message: "Giá dịch vụ phải là số dương",
      });
    }

    const result = await pool.query(
      `
      INSERT INTO "DichVu" ("TenDichVu", "Gia")
      VALUES ($1, $2)
      RETURNING "MaDichVu", "TenDichVu", "Gia"
      `,
      [tenDichVu, gia],
    );

    res.status(201).json({
      success: true,
      message: "Thêm dịch vụ thành công!",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("LỖI THÊM DỊCH VỤ:", error);

    res.status(500).json({
      success: false,
      message: "Không thể thêm dịch vụ!",
      error: error.message,
    });
  }
});

app.put("/api/dichvu/:id", async (req, res) => {
  try {
    const maDichVu = Number(req.params.id);
    const tenDichVu = String(req.body.tenDichVu || "").trim();
    const gia = Number(req.body.gia);

    if (!Number.isInteger(maDichVu) || maDichVu <= 0) {
      return res.status(400).json({
        success: false,
        message: "Mã dịch vụ không hợp lệ!",
      });
    }

    if (!tenDichVu || tenDichVu.length > 255) {
      return res.status(400).json({
        success: false,
        message: "Tên dịch vụ không hợp lệ!",
      });
    }

    if (!Number.isFinite(gia) || gia < 0) {
      return res.status(400).json({
        success: false,
        message: "Giá dịch vụ phải là số dương",
      });
    }

    const result = await pool.query(
      `
      UPDATE "DichVu"
      SET "TenDichVu" = $1,
          "Gia" = $2
      WHERE "MaDichVu" = $3
      `,
      [tenDichVu, gia, maDichVu],
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy dịch vụ!",
      });
    }

    res.json({
      success: true,
      message: "Cập nhật dịch vụ thành công!",
    });
  } catch (error) {
    console.error("LỖI SỬA DỊCH VỤ:", error);

    res.status(500).json({
      success: false,
      message: "Không thể cập nhật dịch vụ!",
      error: error.message,
    });
  }
});

app.delete("/api/dichvu/:id", async (req, res) => {
  try {
    const maDichVu = Number(req.params.id);

    if (!Number.isInteger(maDichVu) || maDichVu <= 0) {
      return res.status(400).json({
        success: false,
        message: "Mã dịch vụ không hợp lệ!",
      });
    }

    const result = await pool.query(
      `
      DELETE FROM "DichVu"
      WHERE "MaDichVu" = $1
      `,
      [maDichVu],
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy dịch vụ!",
      });
    }

    res.json({
      success: true,
      message: "Xóa dịch vụ thành công!",
    });
  } catch (error) {
    console.error("LỖI XÓA DỊCH VỤ:", error);
    if (error.code === "23503") {
      return res.status(409).json({
        success: false,
        message: "Dịch vụ đã được sử dụng trong đơn đặt vé, không thể xóa!",
      });
    }

    res.status(500).json({
      success: false,
      message: "Không thể xóa dịch vụ!",
      error: error.message,
    });
  }
});
app.post("/api/quanlytaikhoancuaminh", async (req, res) => {
  try {
    const { MaTaiKhoan } = req.body;
    const sql = await pool.query(
      `select "HoTen","SoDienThoai","NgayTao",avatar from "TaiKhoan" where "MaTaiKhoan"=$1`,
      [MaTaiKhoan],
    );
    return res.json({ success: true, nhanve: sql.rows[0] });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ success: false });
  }
});

app.use("/uploads", express.static("uploads"));

app.put("/api/suaavatar", upload.single("avatar"), async (req, res) => {
  try {
    const { MaTaiKhoan } = req.body;

    if (!req.file) {
      return res.status(400).json({
        message: "Bạn chưa chọn ảnh",
      });
    }

    const duongDan = `uploads/${req.file.filename}`;

    await pool.query(
      `update "TaiKhoan"
             set avatar = $1
             where "MaTaiKhoan" = $2`,
      [duongDan, MaTaiKhoan],
    );

    return res.status(200).json({
      message: "Cập nhật avatar thành công",
      Avatar: duongDan,
    });
  } catch (error) {
    console.log("Lỗi:", error);

    return res.status(500).json({
      message: "Lỗi không thể cập nhật thông tin",
    });
  }
});

app.post("/api/doimk", async (req, res) => {
  try {
    const { MaTaiKhoan, matkhaucu, matkhaumoi } = req.body;
    const sql = await pool.query(
      `update "TaiKhoan" set "MatKhau" =$1 where "MaTaiKhoan" =$2 and "MatKhau" = $3`,
      [matkhaumoi, MaTaiKhoan, matkhaucu],
    );
    if (sql.rowCount === 0) {
      return res.json({ success: false });
    }
    return res.json({ success: true });
  } catch (error) {
    console.log(error);
    return res.json({ success: false });
  }
});

app.post("/api/gui-otp", async (req, res) => {
  try {
    const { Gmail } = req.body;

    // 1. Kiểm tra Gmail
    if (
      !Gmail ||
      typeof Gmail !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(Gmail.trim())
    ) {
      return res.status(400).json({
        message: "Gmail không hợp lệ!",
      });
    }

    const gmail = Gmail.trim().toLowerCase();

    // 2. Kiểm tra Gmail đã đăng ký
    const taiKhoan = await pool.query(
      `SELECT 1 FROM "TaiKhoan" WHERE LOWER("Gmail") = $1`,
      [gmail],
    );

    if (taiKhoan.rows.length > 0) {
      return res.status(400).json({
        message: "Gmail này đã được đăng ký!",
      });
    }

    // 3. Kiểm tra thời gian gửi lại OTP
    const otpCu = await pool.query(
      `SELECT "LanGuiCuoi" FROM "OTPEmail" WHERE "Gmail" = $1`,
      [gmail],
    );

    if (otpCu.rows.length > 0) {
      const lanGuiCuoi = new Date(otpCu.rows[0].LanGuiCuoi).getTime();

      const thoiGianConLai = Math.ceil(
        (60000 - (Date.now() - lanGuiCuoi)) / 1000,
      );

      if (thoiGianConLai > 0) {
        return res.status(429).json({
          message: `Vui lòng chờ ${thoiGianConLai} giây trước khi gửi lại OTP!`,
        });
      }
    }

    // 4. Kiểm tra OTP_SECRET
    if (!process.env.OTP_SECRET) {
      throw new Error("Chưa cấu hình OTP_SECRET!");
    }

    // 5. Tạo OTP
    const otp = crypto.randomInt(100000, 1000000).toString();

    // 6. Mã hóa OTP
    const maOTP = hashOTP(gmail, otp);

    // 7. Thiết lập thời hạn 5 phút
    const hetHan = new Date(Date.now() + 5 * 60 * 1000);

    // 8. Gửi email bằng Gmail API
    await guiEmailOTP(gmail, otp);

    // 9. Chỉ lưu OTP sau khi gửi email thành công
    await pool.query(
      `
      INSERT INTO "OTPEmail"
        ("Gmail", "MaOTP", "HetHan", "SoLanNhapSai", "LanGuiCuoi")
      VALUES ($1, $2, $3, 0, NOW())

      ON CONFLICT ("Gmail")
      DO UPDATE SET
        "MaOTP" = EXCLUDED."MaOTP",
        "HetHan" = EXCLUDED."HetHan",
        "SoLanNhapSai" = 0,
        "LanGuiCuoi" = NOW()
      `,
      [gmail, maOTP, hetHan],
    );

    return res.json({
      message: "Mã OTP đã được gửi đến Gmail của bạn!",
    });
  } catch (error) {
    console.error("LỖI GỬI OTP:", error);
    console.error("CHI TIẾT:", error.stack);

    return res.status(500).json({
      message: "Không thể gửi email xác minh. Vui lòng thử lại!",
    });
  }
});

async function startServer() {
  await docDieuKhoan();

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server đang chạy tại port ${PORT}`);
  });
}

startServer();
