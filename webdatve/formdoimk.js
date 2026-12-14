const user = JSON.parse(localStorage.getItem("user"));

if (!user || !user.MaTaiKhoan) {
  alert("Bạn chưa đăng nhập");
  window.location.href = "indexdangnhap.html";
  throw new Error("Không tìm thấy tài khoản");
}

const maTaiKhoan = user.MaTaiKhoan;

const mkcu1 = document.getElementById("matkhaucu");
const mkmoi1 = document.getElementById("matkhaumoi");
const xacnhanmk1 = document.getElementById("xacnhanmatkhaumoi");
const khung = document.getElementById("noidung");

khung.addEventListener("submit", async function (e) {
  e.preventDefault();
  const mkcu = mkcu1.value.trim();
  const mkmoi = mkmoi1.value.trim();
  const xacnhanmk = xacnhanmk1.value.trim();
  if (mkmoi !== xacnhanmk) {
    alert("Xác nhân mật khẩu không khớp , hãy kiểm tra lại.");
    return;
  }
  if (mkmoi.length < 8) {
    alert("Mật khẩu phải trên 8 ký tự");
    return;
  }
  if (mkcu == mkmoi) {
    alert("Mật khẩu mới đang bị trùng mới mật khẩu cũ");
    return;
  }
  try {
    const guidi = await fetch("/api/doimk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        MaTaiKhoan: maTaiKhoan,
        matkhaucu: mkcu,
        matkhaumoi: mkmoi,
      }),
    });
    const nhan = await guidi.json();
    if (nhan.success != true) {
      alert("Mật khẩu cũ của bạn bị sai , vui lòng kiểm tra lại");
      return;
    }
    alert("Cập nhật mật khẩu mới thành công");
    khung.reset();
    window.location.href = "./qltaikhoan.html";
  } catch (error) {
    console.log("lỗi : ", error);
  }
});
document.querySelectorAll(".toggle-mk").forEach((icon) => {
  icon.addEventListener("click", () => {
    const input = document.getElementById(icon.dataset.target);
    if (input.type === "password") {
      input.type = "text";
      icon.textContent = "🙈";
    } else {
      input.type = "password";
      icon.textContent = "👁️";
    }
  });
});
