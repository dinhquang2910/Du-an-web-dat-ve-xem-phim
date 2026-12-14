const user = JSON.parse(localStorage.getItem("user"));

if (!user || !user.MaTaiKhoan) {
  alert("Bạn chưa đăng nhập");
  window.location.href = "indexdangnhap.html";
  throw new Error("Không tìm thấy tài khoản");
}

const maTaiKhoan = user.MaTaiKhoan;
const ten = document.getElementById("hoten");
const soDienThoai = document.getElementById("std");
const ngayGiaNhap = document.getElementById("ngay");
const avatar = document.getElementById("anhdaidien");
async function load() {
  try {
    const gui = await fetch("/api/quanlytaikhoancuaminh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        MaTaiKhoan: maTaiKhoan,
      }),
    });
    if (!gui.ok) {
      const text = await gui.text();
      console.error("Lỗi HTTP:", gui.status, text);
      return;
    }
    const nt = await gui.json();
    const nhan = nt.nhanve;
    hienthi(nhan);
  } catch (error) {
    console.log("lỗi bên này:", error);
  }
}
function dinhDangNgayGio(ngay) {
  const date = new Date(ngay);

  if (isNaN(date.getTime())) {
    return "Ngày giờ không hợp lệ";
  }

  const gio = String(date.getHours()).padStart(2, "0");
  const phut = String(date.getMinutes()).padStart(2, "0");
  const giay = String(date.getSeconds()).padStart(2, "0");

  const ngayTrongThang = String(date.getDate()).padStart(2, "0");
  const thang = String(date.getMonth() + 1).padStart(2, "0");
  const nam = date.getFullYear();

  return `${gio}:${phut}:${giay} ${ngayTrongThang}/${thang}/${nam}`;
}

function hienthi(danhsach) {
  ten.innerHTML = danhsach?.HoTen || "Chưa cập nhật";
  soDienThoai.innerHTML = danhsach?.SoDienThoai || "Chưa cập nhật";
  ngayGiaNhap.innerHTML = dinhDangNgayGio(danhsach.NgayTao);
  avatar.src = danhsach.avatar
    ? `/${danhsach.avatar}`
    : "./images/avatar-default.png";
  const chonanh = document.getElementById("chonanh");

  chonanh.addEventListener("change", async function () {
    const file = this.files[0];

    if (!file) return;
    avatar.src = URL.createObjectURL(file);
    const anhMoi = new FormData();
    anhMoi.append("avatar", file);
    anhMoi.append("MaTaiKhoan", maTaiKhoan);
    try {
      const guianhmoi = await fetch("/api/suaavatar", {
        method: "PUT",
        body: anhMoi,
      });
      const ketqua = await guianhmoi.json();
      if (!guianhmoi.ok) {
        throw new Error(ketqua.message);
      }
      avatar.src = `/${ketqua.Avatar}`;

      alert(ketqua.message);
    } catch (error) {
      console.log("Lỗi cập nhật ảnh:", error);
      alert("Cập nhật ảnh thất bại");
    }
  });
}
load();
