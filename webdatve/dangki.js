const form = document.getElementById("registerForm");
let otpCountdown = null;
let remainingSeconds = 60;
const phoneInput = document.querySelector('input[name="account"]');
const gmailInput = document.getElementById("gmail");
const otpInput = document.getElementById("otp");

const passwordInput = document.getElementById("password");
const confirmPasswordInput = document.getElementById("confirmPassword");

const matchError = document.getElementById("matchError");
const otpMessage = document.getElementById("otpMessage");
const sendOtpButton = document.getElementById("sendOtp");

let otpSent = false;

function setupToggle(btnId, inputId) {
  const btn = document.getElementById(btnId);
  const input = document.getElementById(inputId);

  if (!btn || !input) return;

  btn.addEventListener("click", function () {
    const isHidden = input.type === "password";

    input.type = isHidden ? "text" : "password";
    btn.textContent = isHidden ? "Ẩn" : "Hiện";
    btn.setAttribute("aria-label", isHidden ? "Ẩn mật khẩu" : "Hiện mật khẩu");
  });
}

setupToggle("togglePass", "password");
setupToggle("toggleConfirmPass", "confirmPassword");

// Nếu Gmail thay đổi sau khi gửi OTP thì yêu cầu gửi mã mới.
gmailInput.addEventListener("input", () => {
  otpSent = false;
  otpMessage.textContent = "";
});

// Gửi OTP

function startOtpCountdown() {
  remainingSeconds = 60;

  sendOtpButton.disabled = true;
  sendOtpButton.textContent = `Gửi lại (${remainingSeconds}s)`;

  clearInterval(otpCountdown);

  otpCountdown = setInterval(() => {
    remainingSeconds--;

    if (remainingSeconds <= 0) {
      clearInterval(otpCountdown);
      otpCountdown = null;

      sendOtpButton.disabled = false;
      sendOtpButton.textContent = "Gửi lại mã";
      return;
    }

    sendOtpButton.textContent = `Gửi lại (${remainingSeconds}s)`;
  }, 1000);
}

sendOtpButton.addEventListener("click", async () => {
  const gmail = gmailInput.value.trim().toLowerCase();

  if (!gmailInput.checkValidity()) {
    gmailInput.reportValidity();
    return;
  }

  try {
    sendOtpButton.disabled = true;
    sendOtpButton.textContent = "Đang gửi...";

    const response = await fetch("/api/gui-otp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ Gmail: gmail }),
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Không gửi được mã OTP!");
    }

    otpSent = true;

    otpMessage.textContent = result.message;
    otpMessage.style.color = "green";

    // Bắt đầu đếm ngược sau khi gửi thành công
    startOtpCountdown();
  } catch (error) {
    otpMessage.textContent = error.message;
    otpMessage.style.color = "red";

    sendOtpButton.disabled = false;
    sendOtpButton.textContent = "Gửi mã";
  }
});

// Đăng ký
form.addEventListener("submit", async function (event) {
  event.preventDefault();

  const fullname = document
    .querySelector('input[name="fullname"]')
    .value.trim();

  const phone = phoneInput.value.trim();
  const gmail = gmailInput.value.trim().toLowerCase();
  const otp = otpInput.value.trim();

  const password = passwordInput.value;
  const confirmPassword = confirmPasswordInput.value;

  if (!otpSent) {
    alert("Bạn cần gửi mã xác minh Gmail trước!");
    return;
  }

  if (password !== confirmPassword) {
    matchError.textContent = "Mật khẩu xác nhận không khớp!";
    matchError.style.display = "block";
    confirmPasswordInput.focus();
    return;
  }

  matchError.style.display = "none";

  try {
    const response = await fetch("/api/dangky", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        HoTen: fullname,
        SoDienThoai: phone,
        Gmail: gmail,
        MatKhau: password,
        OTP: otp,
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      alert(result.message || "Đăng ký thất bại!");
      return;
    }

    alert(result.message);

    form.reset();
    otpSent = false;

    window.location.href = "./indexdangnhap.html";
  } catch (error) {
    console.error("Lỗi đăng ký:", error);
    alert("Không thể kết nối đến Backend!");
  }
});
