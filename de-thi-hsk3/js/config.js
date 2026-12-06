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

  // Đường dẫn file âm thanh đã tối ưu (Mono 40kbps CBR 32kHz)
  audioUrl: "assets/audio/listening.mp3",
  // Dự phòng: thời lượng mặc định nếu trình duyệt chưa đọc được metadata (35 phút 55 giây)
  fallbackAudioSeconds: 2155,

  // Thời lượng từng phần (tính bằng giây)
  listeningSeconds: 36 * 60, // 36 phút (đủ trọn vẹn Câu 40 ở tốc độ 1.0x, không cộng thêm 5 phút tô giấy)
  readingSeconds: 30 * 60,   // 30 phút
  writingSeconds: 15 * 60,   // 15 phút

  // Các mức tốc độ phát phần Nghe được phép chọn
  playbackRates: [1.0, 1.25, 1.5, 1.75, 2.0],

  // Khóa tua audio (chỉ cho phép tạm dừng & chỉnh tốc độ; đồng hồ vẫn đếm khi tạm dừng)
  strictAudioLock: true,

  // Ngưỡng đạt chuẩn HSK 3 v2.0 (thang 300)
  passScore: 180,

  // URL Google Apps Script Web App (dán URL sau khi Deploy scripts/google-apps-script.gs)
  // Ví dụ: "https://script.google.com/macros/s/AKfycb.../exec"
  appsScriptUrl: "",

  // Khóa lưu trạng thái phiên thi trên sessionStorage
  storageKey: "hsk3_exam_state_v2"
};
