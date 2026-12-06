/**
 * Cấu hình bài thi HSK 3 (v2.0) — Mã đề H31006
 * Giáo viên: Luci Luyến (luuluyenthan@gmail.com)
 */
window.HSK3_CONFIG = {
  examCode: "H31006",
  examTitleZh: "新汉语水平考试 HSK（三级）",
  examTitleVi: "Bài thi thử HSK 3 (Phiên bản 2.0)",
  teacherName: "Luci Luyến",
  teacherPhone: "0911642045",
  teacherEmail: "luuluyenthan@gmail.com",

  // Đường dẫn file âm thanh đã tối ưu (Mono 40kbps CBR 32kHz)
  audioUrl: "assets/audio/hsk3-h31006.mp3",
  // Dự phòng: thời lượng mặc định nếu trình duyệt chưa đọc được metadata (35 phút 55 giây)
  fallbackAudioSeconds: 2155,

  // Thời lượng từng phần theo đúng quy định trang 1 PDF H31006 (tính bằng giây)
  listeningCheckSeconds: 5 * 60, // 5 phút kiểm tra/điền phiếu trả lời sau khi nghe xong
  readingSeconds: 30 * 60,       // 30 phút
  writingSeconds: 15 * 60,       // 15 phút

  // Chế độ khóa audio chuẩn phòng thi thật: phát 1 lần, không tạm dừng, không tua
  strictAudioLock: true,

  // Ngưỡng đạt chuẩn HSK 3 v2.0 (thang 300)
  passScore: 180,

  // URL Google Apps Script Web App (dán URL sau khi Deploy scripts/google-apps-script.gs)
  // Ví dụ: "https://script.google.com/macros/s/AKfycb.../exec"
  appsScriptUrl: "",

  // Khóa lưu trạng thái phiên thi trên localStorage (tách theo mã đề)
  storageKey: "hsk3_h31006_exam_state_v1"
};
