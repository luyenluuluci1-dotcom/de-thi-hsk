/**
 * Cấu hình bài thi HSK 3 (v2.0)
 * Giáo viên: Luci Luyến (0911642045 · luuluyenthan@gmail.com)
 */
window.HSK3_CONFIG = {
  examCode: "HSK3",
  examTitleZh: "新汉语水平考试 HSK（三级）",
  examTitleVi: "Bài thi thử HSK 3 (Phiên bản 2.0)",
  teacherName: "Luci Luyến",
  teacherPhone: "0911642045",
  teacherEmail: "luuluyenthan@gmail.com",

  // Đường dẫn file âm thanh đã tối ưu (44100 Hz Mono 48kbps CBR, hiệu chuẩn tốc độ 1.25x vào mốc 1.0x)
  audioUrl: "assets/audio/listening.mp3",
  // Dự phòng: thời lượng mặc định nếu trình duyệt chưa đọc được metadata (28 phút 44 giây)
  fallbackAudioSeconds: 1724,

  // Thời lượng từng phần (tính bằng giây)
  listeningSeconds: 30 * 60, // 30 phút (đủ trọn vẹn 28:44 audio ở mức 1.0x đã hiệu chuẩn)
  readingSeconds: 30 * 60,   // 30 phút
  writingSeconds: 15 * 60,   // 15 phút

  // Các mức tốc độ phát phần Nghe được phép chọn
  playbackRates: [1.0, 1.25, 1.5, 1.75, 2.0],

  // Khóa tua audio (chỉ cho phép tạm dừng & chỉnh tốc độ; đồng hồ vẫn đếm khi tạm dừng)
  strictAudioLock: true,

  // Ngưỡng đạt chuẩn HSK 3 v2.0 (thang 300)
  passScore: 180,

  // Gửi email thông báo kết quả tự động về luuluyenthan@gmail.com qua Web3Forms
  web3FormsEndpoint: "https://api.web3forms.com/submit",
  web3FormsAccessKey: "488a6368-68bb-42dc-97f4-a76d90e7c449",

  // (Tùy chọn nâng cao) URL Google Apps Script Web App nếu muốn tự ghi thêm vào Google Sheets
  // Nếu điền URL tại đây, hệ thống sẽ ưu tiên dùng Google Apps Script.
  appsScriptUrl: "",

  // Khóa lưu trạng thái phiên thi trên sessionStorage
  storageKey: "hsk3_exam_state_v2"
};
