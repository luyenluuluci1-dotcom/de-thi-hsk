(function () {
  "use strict";

  const CONFIG = window.HSK3_CONFIG;
  const DATA = window.HSK3_EXAM_DATA;
  const REVIEW = window.HSK3_REVIEW_DATA || { listeningScripts: {}, explanations: {} };

  // ==================== DOM REFERENCES ====================
  const $ = (id) => document.getElementById(id);
  const audioEl = $("exam-audio");

  const screens = {
    welcome: $("screen-welcome"),
    info: $("screen-info"),
    exam: $("screen-exam"),
    result: $("screen-result")
  };

  // ==================== STATE ====================
  function createDefaultState() {
    return {
      stage: "welcome", // welcome | info | listening | reading | writing | result
      listeningSubPhase: "audio", // audio | check
      student: {
        fullName: "",
        chineseName: "",
        className: "",
        email: ""
      },
      startTimeIso: null,
      submitTimeIso: null,
      sectionEndTime: null,
      audioMaxTime: 0,
      audioEnded: false,
      audioPausedByUser: false,
      audioPlaybackRate: 1.0,
      answers: {}, // { [questionId: number]: string }
      reportSent: false,
      lastResult: null
    };
  }

  let state = createDefaultState();
  let timerInterval = null;
  let audioSaveCounter = 0;
  let wakeLockSentinel = null;
  let currentReviewFilter = "all";
  let modalConfirmCallback = null;
  let audioReadyState = "loading"; // loading | ready | error
  let isTransitioning = false;

  // ==================== HELPERS ====================
  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatMMSS(totalSeconds) {
    const secs = Math.max(0, Math.floor(totalSeconds));
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function formatLocalDateTime(iso) {
    if (!iso) return "-";
    try {
      return new Date(iso).toLocaleString("vi-VN", {
        hour12: false,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
      });
    } catch {
      return iso;
    }
  }

  function formatDurationText(startIso, endIso) {
    if (!startIso || !endIso) return "-";
    const diffSec = Math.max(0, Math.round((new Date(endIso) - new Date(startIso)) / 1000));
    const mins = Math.floor(diffSec / 60);
    const secs = diffSec % 60;
    return `${mins} 分 ${secs} 秒`;
  }

  function showToast(msg, durationMs = 2800) {
    const toast = $("toast");
    toast.textContent = msg;
    toast.classList.remove("hidden");
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => toast.classList.add("hidden"), durationMs);
  }

  function saveState() {
    try {
      // Only persist active in-progress exam in sessionStorage (clears automatically when tab closes; never leaks previous student's score)
      if (state.stage === "listening" || state.stage === "reading" || state.stage === "writing") {
        sessionStorage.setItem(CONFIG.storageKey, JSON.stringify(state));
      } else {
        sessionStorage.removeItem(CONFIG.storageKey);
      }
    } catch (err) {
      console.warn("Could not save state to sessionStorage:", err);
    }
  }

  function loadState() {
    try {
      // Clean up any legacy localStorage exam keys so old scores never appear
      localStorage.removeItem(CONFIG.storageKey);
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k && k.startsWith("hsk3_") && k.endsWith("_exam_state_v1")) {
          localStorage.removeItem(k);
        }
      }
    } catch {}
    try {
      const raw = sessionStorage.getItem(CONFIG.storageKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && parsed.stage) {
        return Object.assign(createDefaultState(), parsed);
      }
    } catch (err) {
      console.warn("Failed to parse saved exam state:", err);
    }
    return null;
  }

  function clearSavedState() {
    try {
      sessionStorage.removeItem(CONFIG.storageKey);
      localStorage.removeItem(CONFIG.storageKey);
    } catch {}
  }

  function showScreen(name) {
    Object.keys(screens).forEach((k) => {
      screens[k].classList.toggle("active", k === name);
    });
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  // ==================== MODAL ====================
  function openModal({ icon = "⚠️", title, bodyHtml, confirmText = "确认", cancelText = "取消", compact = false, onConfirm }) {
    const card = $("modal-card");
    if (card) card.classList.toggle("compact-modal", !!compact);
    $("modal-icon").textContent = icon;
    $("modal-title").textContent = title;
    $("modal-body").innerHTML = bodyHtml;
    const cancelBtn = $("modal-cancel");
    const confirmBtn = $("modal-confirm");
    cancelBtn.textContent = cancelText;
    confirmBtn.textContent = confirmText;
    cancelBtn.setAttribute("aria-label", compact ? "返回检查未答题目" : cancelText);
    confirmBtn.setAttribute("aria-label", compact ? "确认进入下一部分" : confirmText);
    modalConfirmCallback = onConfirm;
    $("confirm-modal").classList.remove("hidden");
  }

  function closeModal() {
    $("confirm-modal").classList.add("hidden");
    modalConfirmCallback = null;
  }

  // ==================== WAKE LOCK (PREVENT MOBILE SLEEP DURING AUDIO) ====================
  async function requestWakeLock() {
    if (!("wakeLock" in navigator)) return;
    try {
      if (!wakeLockSentinel) {
        wakeLockSentinel = await navigator.wakeLock.request("screen");
        wakeLockSentinel.addEventListener("release", () => {
          wakeLockSentinel = null;
        });
      }
    } catch {}
  }

  async function releaseWakeLock() {
    try {
      if (wakeLockSentinel) {
        await wakeLockSentinel.release();
        wakeLockSentinel = null;
      }
    } catch {}
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && state.stage === "listening" && state.listeningSubPhase === "audio") {
      requestWakeLock();
    }
  });

  // ==================== AUDIO PRELOAD & STRICT ENGINE ====================
  function updatePreloadUI(status, text) {
    audioReadyState = status;
    const dot = $("preload-dot");
    const label = $("preload-status-text");
    if (!dot || !label) return;
    dot.className = "status-dot " + status;
    label.textContent = text;
  }

  function initAudioEngine() {
    audioEl.src = CONFIG.audioUrl;
    audioEl.preload = "metadata";
    audioEl.load();

    audioEl.addEventListener("loadedmetadata", () => {
      applyPlaybackRate(state.audioPlaybackRate || 1.0, false);
      const dur = getAudioDuration();
      $("audio-time-text").textContent = `00:00 / ${formatMMSS(dur)}`;
      if (audioReadyState === "loading") {
        updatePreloadUI("ready", `听力音频已就绪（时长 ${formatMMSS(dur)}），可流畅播放`);
      }
    });

    audioEl.addEventListener("canplay", () => {
      const dur = getAudioDuration();
      updatePreloadUI("ready", `听力音频已就绪（时长 ${formatMMSS(dur)}），可流畅播放`);
    });

    audioEl.addEventListener("progress", () => {
      updateAudioProgressUI();
    });

    audioEl.addEventListener("timeupdate", () => {
      if (state.stage !== "listening" || state.listeningSubPhase !== "audio") return;
      const t = audioEl.currentTime || 0;
      if (t > state.audioMaxTime) {
        state.audioMaxTime = t;
      }
      audioSaveCounter++;
      if (audioSaveCounter % 8 === 0) {
        saveState();
      }
      updateAudioProgressUI();
      updateTimerDisplay();
    });

    // Anti-seek enforcement in strict exam mode
    audioEl.addEventListener("seeking", () => {
      if (!CONFIG.strictAudioLock) return;
      if (state.stage !== "listening" || state.listeningSubPhase !== "audio") return;
      if (Math.abs(audioEl.currentTime - state.audioMaxTime) > 1.5) {
        audioEl.currentTime = state.audioMaxTime;
      }
    });

    audioEl.addEventListener("playing", () => {
      if (state.stage !== "listening" || state.listeningSubPhase !== "audio") return;
      applyPlaybackRate(state.audioPlaybackRate || 1.0, false);
      state.audioPausedByUser = false;
      $("eq-bars").classList.add("playing");
      $("audio-status-title").textContent = "正在播放听力音频（可暂停/调速，暂停时倒计时继续；禁止拖动进度）";
      updateAudioToggleButton(false);
    });

    audioEl.addEventListener("waiting", () => {
      if (state.stage !== "listening" || state.listeningSubPhase !== "audio") return;
      $("eq-bars").classList.remove("playing");
      $("audio-status-title").textContent = "音频缓冲中，请稍候...";
    });

    audioEl.addEventListener("stalled", () => {
      if (state.stage !== "listening" || state.listeningSubPhase !== "audio") return;
      $("eq-bars").classList.remove("playing");
      $("audio-status-title").textContent = "网络波动，正在重连 — 可点击右侧“继续播放”";
      updateAudioToggleButton(true);
    });

    audioEl.addEventListener("pause", () => {
      if (state.stage !== "listening" || state.listeningSubPhase !== "audio") return;
      if (audioEl.ended || isTransitioning) return;
      $("eq-bars").classList.remove("playing");
      $("audio-status-title").textContent = state.audioPausedByUser
        ? "音频已暂停 — 倒计时仍在继续（暂停期间仍消耗考试时间）"
        : "音频已暂停 — 请点击右侧“继续播放”（倒计时仍在继续）";
      updateAudioToggleButton(true);
    });

    audioEl.addEventListener("error", () => {
      updatePreloadUI("error", "音频加载遇到网络问题，点击“开始考试”时将自动重试。");
      if (state.stage === "listening" && state.listeningSubPhase === "audio") {
        $("audio-status-title").textContent = "音频加载中断，请点击“继续播放”重试";
        updateAudioToggleButton(true);
      }
    });

    audioEl.addEventListener("ended", () => {
      if (state.stage !== "listening" || state.listeningSubPhase !== "audio") return;
      onListeningAudioEnded();
    });

    // Volume control
    $("audio-volume").addEventListener("input", (e) => {
      audioEl.volume = parseFloat(e.target.value);
    });

    // Playback speed control (1.0x - 2.0x) with pitch preservation for Chinese tones
    $("audio-speed").addEventListener("change", (e) => {
      const rate = parseFloat(e.target.value) || 1.0;
      applyPlaybackRate(rate, true);
      showToast(`当前播放速度：${rate.toFixed(rate % 1 === 0 ? 1 : 2).replace(/0$/, "")}x`, 1600);
    });

    // Pause / Resume button (countdown keeps running while paused; seek remains locked)
    $("btn-audio-toggle").addEventListener("click", () => {
      if (state.stage !== "listening" || state.audioEnded) return;
      if (audioEl.paused) {
        state.audioPausedByUser = false;
        saveState();
        resumeAudioFromMax();
      } else {
        state.audioPausedByUser = true;
        state.audioMaxTime = Math.max(state.audioMaxTime || 0, audioEl.currentTime || 0);
        saveState();
        audioEl.pause();
        releaseWakeLock();
      }
    });
  }

  function applyPlaybackRate(rate, persist = true) {
    const validRates = CONFIG.playbackRates || [1.0, 1.25, 1.5, 1.75, 2.0];
    const safeRate = validRates.includes(rate) ? rate : 1.0;
    state.audioPlaybackRate = safeRate;
    try {
      audioEl.preservesPitch = true;
      audioEl.mozPreservesPitch = true;
      audioEl.webkitPreservesPitch = true;
      audioEl.playbackRate = safeRate;
    } catch {}
    const sel = $("audio-speed");
    if (sel) sel.value = String(safeRate);
    if (persist) saveState();
  }

  function updateAudioToggleButton(isPaused) {
    const btn = $("btn-audio-toggle");
    const speedSel = $("audio-speed");
    if (!btn) return;
    if (state.audioEnded || state.listeningSubPhase !== "audio") {
      btn.classList.add("hidden");
      if (speedSel) speedSel.classList.add("hidden");
      return;
    }
    btn.classList.remove("hidden");
    if (speedSel) speedSel.classList.remove("hidden");
    btn.classList.toggle("is-paused", isPaused);
    btn.textContent = isPaused ? "▶ 继续播放" : "⏸ 暂停";
  }

  function getAudioDuration() {
    if (Number.isFinite(audioEl.duration) && audioEl.duration > 60) {
      return audioEl.duration;
    }
    return CONFIG.fallbackAudioSeconds;
  }

  function updateAudioProgressUI() {
    const dur = getAudioDuration();
    const cur = state.audioEnded ? dur : Math.max(audioEl.currentTime || 0, state.audioMaxTime || 0);
    const pct = Math.min(100, (cur / dur) * 100);
    $("audio-played").style.width = `${pct.toFixed(2)}%`;
    $("audio-time-text").textContent = `${formatMMSS(cur)} / ${formatMMSS(dur)}`;

    if (audioEl.buffered && audioEl.buffered.length > 0) {
      const bufEnd = audioEl.buffered.end(audioEl.buffered.length - 1);
      const bufPct = Math.min(100, (bufEnd / dur) * 100);
      $("audio-buffered").style.width = `${bufPct.toFixed(2)}%`;
    }
  }

  function startListeningAudioDirect(startAtSeconds = 0) {
    // Must be called synchronously inside user click handler for iOS/mobile autoplay compatibility
    try {
      if (startAtSeconds > 0 && Number.isFinite(audioEl.duration)) {
        audioEl.currentTime = Math.min(startAtSeconds, Math.max(0, audioEl.duration - 1));
      } else if (startAtSeconds === 0) {
        audioEl.currentTime = 0;
      }
    } catch {}

    const playPromise = audioEl.play();
    if (playPromise && typeof playPromise.then === "function") {
      playPromise
        .then(() => {
          if (startAtSeconds > 1 && audioEl.currentTime < startAtSeconds - 1) {
            try {
              audioEl.currentTime = startAtSeconds;
            } catch {}
          }
          updateAudioToggleButton(false);
          $("eq-bars").classList.add("playing");
          requestWakeLock();
        })
        .catch(() => {
          $("audio-status-title").textContent = "浏览器限制自动播放 — 请点击右侧“继续播放”开始听力（倒计时已开始）";
          updateAudioToggleButton(true);
        });
    }
  }

  function resumeAudioFromMax() {
    const target = state.audioMaxTime || 0;
    if (audioEl.error || audioEl.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) {
      audioEl.src = CONFIG.audioUrl;
      audioEl.load();
    }
    startListeningAudioDirect(target);
  }

  function onListeningAudioEnded() {
    state.audioEnded = true;
    state.audioPausedByUser = false;
    state.listeningSubPhase = "check";
    saveState();
    releaseWakeLock();

    $("eq-bars").classList.remove("playing");
    $("audio-status-title").textContent = "听力音频已播放完毕 — 请利用剩余时间检查答案或点击进入阅读";
    updateAudioToggleButton(false);
    updateAudioProgressUI();
    updateTimerDisplay();
    showToast("听力音频播放完毕！可检查答案或直接进入阅读部分。", 3500);
  }

  function playSoundTestChime() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        const start = ctx.currentTime + idx * 0.16;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.22, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.27);
      });
      showToast("已播放测试提示音，请确认耳机或扬声器音量适中。");
    } catch {
      showToast("无法启动提示音，请检查设备音量设置。");
    }
  }

  // ==================== COVER & INFO SETUP ====================
  function populateCover() {
    $("cover-teacher-name").textContent = CONFIG.teacherName;
    $("res-teacher-name").textContent = CONFIG.teacherName;

    if (CONFIG.teacherPhone) {
      ["cover-teacher-phone", "res-teacher-phone"].forEach((id) => {
        const el = $(id);
        if (el) {
          el.textContent = CONFIG.teacherPhone;
          el.href = `tel:${CONFIG.teacherPhone.replace(/\s+/g, "")}`;
        }
      });
    }

    $("rules-list-zh").innerHTML = DATA.meta.rulesZh
      .map((line) => `<li>${escapeHtml(line)}</li>`)
      .join("");

    $("rules-list-vi").innerHTML = DATA.meta.rulesVi
      .map((line) => `<li>${escapeHtml(line)}</li>`)
      .join("");
  }

  function validateInfoForm() {
    const nameInput = $("input-name");
    const emailInput = $("input-email");
    const errName = $("err-name");
    const errEmail = $("err-email");

    let valid = true;
    const fullName = nameInput.value.trim();
    const email = emailInput.value.trim();

    if (!fullName) {
      nameInput.classList.add("invalid");
      errName.textContent = "请填写姓名（Vui lòng nhập họ và tên）";
      valid = false;
    } else {
      nameInput.classList.remove("invalid");
      errName.textContent = "";
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      emailInput.classList.add("invalid");
      errEmail.textContent = "邮箱格式不正确（Email không đúng định dạng）";
      valid = false;
    } else {
      emailInput.classList.remove("invalid");
      errEmail.textContent = "";
    }

    return valid;
  }

  // ==================== SECTION LIFECYCLE & TIMER ====================
  function getSectionRange(stage) {
    if (stage === "listening") return { start: 1, end: 40, label: "一、听力", short: "听力" };
    if (stage === "reading") return { start: 41, end: 70, label: "二、阅读", short: "阅读" };
    if (stage === "writing") return { start: 71, end: 80, label: "三、书写", short: "书写" };
    return { start: 1, end: 80, label: "", short: "" };
  }

  function countAnsweredInSection(stage) {
    const { start, end } = getSectionRange(stage);
    let count = 0;
    for (let id = start; id <= end; id++) {
      const val = state.answers[id];
      if (val && String(val).trim() !== "") count++;
    }
    return { answered: count, total: end - start + 1 };
  }

  function enterExamSection(stage, isResume = false) {
    isTransitioning = false;
    state.stage = stage;

    if (!isResume) {
      if (stage === "listening") {
        state.listeningSubPhase = "audio";
        state.audioMaxTime = 0;
        state.audioEnded = false;
        state.audioPausedByUser = false;
        state.audioPlaybackRate = 1.0;
        // Hard wall-clock listening budget: 36:00 (covers full audio through Q40 at 1.0x without 5-min paper sheet padding)
        state.sectionEndTime = Date.now() + CONFIG.listeningSeconds * 1000;
      } else if (stage === "reading") {
        state.sectionEndTime = Date.now() + CONFIG.readingSeconds * 1000;
      } else if (stage === "writing") {
        state.sectionEndTime = Date.now() + CONFIG.writingSeconds * 1000;
      }
      saveState();
    }

    showScreen("exam");
    updateStepperUI();

    const audioBar = $("audio-bar");
    if (stage === "listening") {
      audioBar.classList.remove("hidden");
      applyPlaybackRate(state.audioPlaybackRate || 1.0, false);
      if (state.listeningSubPhase === "audio") {
        $("audio-status-title").textContent = "正在播放听力音频（可暂停/调速，暂停时倒计时继续；禁止拖动进度）";
        updateAudioToggleButton(audioEl.paused);
        updateAudioProgressUI();
      } else {
        $("eq-bars").classList.remove("playing");
        $("audio-status-title").textContent = "听力音频已播放完毕 — 请利用剩余时间检查答案或点击进入阅读";
        updateAudioToggleButton(false);
        updateAudioProgressUI();
      }
    } else {
      audioBar.classList.add("hidden");
      try {
        audioEl.pause();
      } catch {}
      releaseWakeLock();
    }

    renderActiveSection(stage);
    renderAnswerSheet(stage);
    updateSectionButtons(stage);
    updateAnsweredCounters();
    startTimerLoop();
  }

  function updateStepperUI() {
    const order = ["listening", "reading", "writing"];
    const currentIdx = order.indexOf(state.stage);
    document.querySelectorAll(".stepper-item").forEach((el) => {
      const idx = order.indexOf(el.dataset.step);
      el.classList.remove("active", "locked");
      if (idx < currentIdx) el.classList.add("locked");
      if (idx === currentIdx) el.classList.add("active");
    });
  }

  function updateSectionButtons(stage) {
    const bottomBtn = $("btn-next-section-bottom");
    const sideBtn = $("btn-next-section-side");
    const hint = $("bottom-nav-hint");

    if (stage === "listening") {
      const txt = "进入下一部分：阅读 →";
      bottomBtn.textContent = txt;
      sideBtn.textContent = txt;
      hint.textContent = "注意：进入“二、阅读”后，听力部分将永久锁定，无法返回。";
    } else if (stage === "reading") {
      const txt = "进入下一部分：书写 →";
      bottomBtn.textContent = txt;
      sideBtn.textContent = txt;
      hint.textContent = "注意：进入“三、书写”后，阅读部分将永久锁定，无法返回。";
    } else if (stage === "writing") {
      const txt = "交卷并查看成绩（Nộp bài và Xem kết quả）";
      bottomBtn.textContent = txt;
      sideBtn.textContent = "交卷并查看成绩";
      hint.textContent = "请检查第 71–80 题拼写与语序，确认无误后点击交卷。";
    }
  }

  function startTimerLoop() {
    clearInterval(timerInterval);
    updateTimerDisplay();
    timerInterval = setInterval(tickTimer, 500);
  }

  function tickTimer() {
    if (isTransitioning) return;
    if (!state.sectionEndTime) return;
    const remainingSec = Math.ceil((state.sectionEndTime - Date.now()) / 1000);
    updateTimerDisplay();

    if (remainingSec <= 0) {
      isTransitioning = true;
      clearInterval(timerInterval);
      if (state.stage === "listening") {
        try { audioEl.pause(); } catch {}
        releaseWakeLock();
        showToast("听力部分时间结束，自动进入第二部分：阅读", 3500);
        enterExamSection("reading", false);
      } else if (state.stage === "reading") {
        showToast("阅读部分时间结束，自动进入第三部分：书写", 3500);
        enterExamSection("writing", false);
      } else if (state.stage === "writing") {
        showToast("考试时间结束，系统已自动交卷！", 3500);
        finalizeAndGradeExam();
      }
    }
  }

  function updateTimerDisplay() {
    const box = $("timer-box");
    const label = $("timer-label");
    const digits = $("timer-digits");

    box.classList.remove("warn", "danger");

    const rem = state.sectionEndTime ? Math.max(0, Math.ceil((state.sectionEndTime - Date.now()) / 1000)) : 0;
    if (state.stage === "listening") {
      label.textContent = state.listeningSubPhase === "audio" ? "听力剩余" : "核对答案";
    } else if (state.stage === "reading") {
      label.textContent = "阅读剩余";
    } else if (state.stage === "writing") {
      label.textContent = "书写剩余";
    }

    digits.textContent = formatMMSS(rem);
    if (rem <= 60) box.classList.add("danger");
    else if (rem <= 300) box.classList.add("warn");
  }

  function handleNextSectionClick() {
    const { answered, total } = countAnsweredInSection(state.stage);
    const unanswered = total - answered;
    const statusLine =
      unanswered > 0
        ? `<span style="color:#b91c1c;font-weight:700;">未答 ${unanswered} 题</span> · 切换后不可返回`
        : `<span style="color:#047857;font-weight:700;">全部已答 ✓</span> · 切换后不可返回`;

    if (state.stage === "listening") {
      openModal({
        title: "→ 二、阅读",
        bodyHtml: `<p style="margin:0;">${statusLine}</p>`,
        cancelText: "✕",
        confirmText: "→",
        compact: true,
        onConfirm: () => {
          isTransitioning = true;
          try { audioEl.pause(); } catch {}
          releaseWakeLock();
          enterExamSection("reading", false);
        }
      });
    } else if (state.stage === "reading") {
      openModal({
        title: "→ 三、书写",
        bodyHtml: `<p style="margin:0;">${statusLine}</p>`,
        cancelText: "✕",
        confirmText: "→",
        compact: true,
        onConfirm: () => {
          isTransitioning = true;
          enterExamSection("writing", false);
        }
      });
    } else if (state.stage === "writing") {
      const submitLine =
        unanswered > 0
          ? `<span style="color:#b91c1c;font-weight:700;">未答 ${unanswered} 题</span> · 确认交卷？`
          : `<span style="color:#047857;font-weight:700;">全部已答 ✓</span> · 确认交卷？`;
      openModal({
        title: "→ 交卷",
        bodyHtml: `<p style="margin:0;">${submitLine}</p>`,
        cancelText: "✕",
        confirmText: "→",
        compact: true,
        onConfirm: () => {
          isTransitioning = true;
          finalizeAndGradeExam();
        }
      });
    }
  }

  // ==================== RENDER ACTIVE SECTION ====================
  function renderActiveSection(stage) {
    const container = $("section-content");
    if (stage === "listening") {
      container.innerHTML = buildListeningHtml();
    } else if (stage === "reading") {
      container.innerHTML = buildReadingHtml();
    } else if (stage === "writing") {
      container.innerHTML = buildWritingHtml();
      syncAllWritingChips();
    }
    bindSectionEvents(stage);
  }

  function buildListeningHtml() {
    const L = DATA.listening;
    let html = `
      <div class="section-banner">
        <h1>一、听力（第 1–40 题）</h1>
        <p>共 40 题，限时 30 分钟。可暂停或调节播放速度（1.0x–2.0x），暂停期间倒计时仍会继续。</p>
      </div>
    `;

    // Part 1
    html += `<section class="part-card">
      <div class="part-header"><h2>${L.part1.title}</h2><p>${L.part1.subtitle}</p></div>`;
    L.part1.groups.forEach((grp) => {
      html += `<div class="group-block"><div class="group-title">${grp.rangeLabel}</div>`;
      html += `<div class="image-pool-grid">`;
      grp.options.forEach((opt) => {
        html += `<div class="image-pool-card">
          <span class="image-pool-label">${opt}</span>
          <img src="${grp.images[opt]}" alt="图片 ${opt}" loading="eager" />
        </div>`;
      });
      html += `</div>`;

      if (grp.example) {
        html += `<div class="example-box">
          <span class="example-tag">例如</span>
          ${grp.example.lines.map((l) => `<div>${escapeHtml(l)}</div>`).join("")}
          <div style="margin-top:4px;">答案：<span class="example-answer-chip">${grp.example.answer}</span></div>
        </div>`;
      }

      grp.questions.forEach((q) => {
        const cur = state.answers[q.id] || "";
        html += `<div class="question-item ${cur ? "answered" : ""}" id="q-card-${q.id}">
          <div class="q-head-row">
            <div style="display:flex;align-items:center;">
              <span class="q-num">${q.id}</span>
              <span class="q-text">请选择对应的图片编号</span>
            </div>
            <div class="option-pills" data-qid="${q.id}">
              ${grp.options
                .map(
                  (opt) =>
                    `<button type="button" class="pill-btn ${cur === opt ? "selected" : ""}" data-qid="${q.id}" data-val="${opt}">${opt}</button>`
                )
                .join("")}
            </div>
          </div>
        </div>`;
      });
      html += `</div>`;
    });
    html += `</section>`;

    // Part 2
    html += `<section class="part-card">
      <div class="part-header"><h2>${L.part2.title}</h2><p>${L.part2.subtitle}</p></div>
      <div class="example-box">
        <span class="example-tag">例如</span>
        ${L.part2.examples
          .map(
            (ex) => `<div style="margin-top:6px;">
              <div>${escapeHtml(ex.script)}</div>
              <div><span class="q-star">★</span>${escapeHtml(ex.statement)} <span class="example-answer-chip">${ex.answer}</span></div>
            </div>`
          )
          .join("")}
      </div>`;

    L.part2.questions.forEach((q) => {
      const cur = state.answers[q.id] || "";
      html += `<div class="question-item ${cur ? "answered" : ""}" id="q-card-${q.id}">
        <div class="q-head-row">
          <div style="display:flex;align-items:center;flex:1;">
            <span class="q-num">${q.id}</span>
            <span class="q-text"><span class="q-star">★</span>${escapeHtml(q.statement)}</span>
          </div>
          <div class="option-pills">
            <button type="button" class="pill-btn tf-btn ${cur === "√" ? "selected" : ""}" data-qid="${q.id}" data-val="√">√ 对</button>
            <button type="button" class="pill-btn tf-btn ${cur === "×" ? "selected" : ""}" data-qid="${q.id}" data-val="×">× 错</button>
          </div>
        </div>
      </div>`;
    });
    html += `</section>`;

    // Part 3 & Part 4
    [L.part3, L.part4].forEach((part) => {
      html += `<section class="part-card">
        <div class="part-header"><h2>${part.title}</h2><p>${part.subtitle}</p></div>
        <div class="example-box">
          <span class="example-tag">例如</span>
          ${part.example.lines.map((l) => `<div>${escapeHtml(l)}</div>`).join("")}
          <div style="margin-top:6px;display:flex;gap:14px;flex-wrap:wrap;">
            ${Object.entries(part.example.options)
              .map(([k, v]) => `<span><strong>${k}</strong> ${escapeHtml(v)}${k === part.example.answer ? " <span class='example-answer-chip'>√</span>" : ""}</span>`)
              .join("")}
          </div>
        </div>`;

      part.questions.forEach((q) => {
        const cur = state.answers[q.id] || "";
        html += `<div class="question-item ${cur ? "answered" : ""}" id="q-card-${q.id}">
          <div style="display:flex;align-items:center;">
            <span class="q-num">${q.id}</span>
            <span class="q-text" style="color:var(--ink-secondary);font-size:14.5px;">听对话并选择正确答案</span>
          </div>
          <div class="mcq-options">
            ${["A", "B", "C"]
              .map(
                (opt) => `<button type="button" class="mcq-btn ${cur === opt ? "selected" : ""}" data-qid="${q.id}" data-val="${opt}">
                  <span class="mcq-letter">${opt}</span>
                  <span>${escapeHtml(q.options[opt])}</span>
                </button>`
              )
              .join("")}
          </div>
        </div>`;
      });
      html += `</section>`;
    });

    return html;
  }

  function buildReadingHtml() {
    const R = DATA.reading;
    let html = `
      <div class="section-banner">
        <h1>二、阅读（第 41–70 题）</h1>
        <p>共 30 题，限时 30 分钟。请仔细阅读题目并选择最恰当的答案。</p>
      </div>
    `;

    // Part 1
    html += `<section class="part-card">
      <div class="part-header"><h2>${R.part1.title}</h2><p>${R.part1.subtitle}</p></div>`;
    R.part1.groups.forEach((grp) => {
      const opts = Object.keys(grp.pool);
      html += `<div class="group-block"><div class="group-title">${grp.rangeLabel}</div>
        <div class="sentence-pool">
          ${opts
            .map(
              (k) => `<div class="sentence-pool-item"><span class="pool-badge">${k}</span><span>${escapeHtml(grp.pool[k])}</span></div>`
            )
            .join("")}
        </div>`;

      if (grp.example) {
        html += `<div class="example-box">
          <span class="example-tag">例如</span>${escapeHtml(grp.example.prompt)}
          <span class="example-answer-chip">${grp.example.answer}</span>
        </div>`;
      }

      grp.questions.forEach((q) => {
        const cur = state.answers[q.id] || "";
        html += `<div class="question-item ${cur ? "answered" : ""}" id="q-card-${q.id}">
          <div class="q-head-row">
            <div style="display:flex;align-items:center;flex:1;">
              <span class="q-num">${q.id}</span>
              <span class="q-text">${escapeHtml(q.prompt)}</span>
            </div>
            <div class="option-pills">
              ${opts
                .map(
                  (opt) =>
                    `<button type="button" class="pill-btn ${cur === opt ? "selected" : ""}" data-qid="${q.id}" data-val="${opt}">${opt}</button>`
                )
                .join("")}
            </div>
          </div>
        </div>`;
      });
      html += `</div>`;
    });
    html += `</section>`;

    // Part 2
    html += `<section class="part-card">
      <div class="part-header"><h2>${R.part2.title}</h2><p>${R.part2.subtitle}</p></div>`;
    R.part2.groups.forEach((grp) => {
      const opts = Object.keys(grp.pool);
      html += `<div class="group-block"><div class="group-title">${grp.rangeLabel}</div>
        <div class="word-bank">
          <div class="word-bank-grid">
            ${opts.map((k) => `<span class="word-bank-chip"><strong>${k}</strong> ${escapeHtml(grp.pool[k])}</span>`).join("")}
          </div>
        </div>`;

      if (grp.example) {
        if (grp.isDialogue) {
          html += `<div class="example-box">
            <span class="example-tag">例如</span>
            ${grp.example.lines.map((l) => `<div>${escapeHtml(l)}</div>`).join("")}
          </div>`;
        } else {
          html += `<div class="example-box"><span class="example-tag">例如</span>${escapeHtml(grp.example.text)}</div>`;
        }
      }

      grp.questions.forEach((q) => {
        const cur = state.answers[q.id] || "";
        const filledText = cur ? `${cur} ${grp.pool[cur]}` : "&nbsp;&nbsp;&nbsp;&nbsp;";
        let stemHtml = "";
        if (!grp.isDialogue) {
          stemHtml = `<span class="q-text">${escapeHtml(q.before)}<span class="blank-inline" id="blank-${q.id}">${filledText}</span>${escapeHtml(q.after)}</span>`;
        } else {
          const lineA =
            q.speakerBlank === "A"
              ? `<strong>A：</strong>${escapeHtml(q.lineA.before)}<span class="blank-inline" id="blank-${q.id}">${filledText}</span>${escapeHtml(q.lineA.after)}`
              : `<strong>A：</strong>${escapeHtml(q.lineA)}`;
          const lineB =
            q.speakerBlank === "B"
              ? `<strong>B：</strong>${escapeHtml(q.lineB.before)}<span class="blank-inline" id="blank-${q.id}">${filledText}</span>${escapeHtml(q.lineB.after)}`
              : `<strong>B：</strong>${escapeHtml(q.lineB)}`;
          stemHtml = `<div class="dialogue-lines"><div>${lineA}</div><div>${lineB}</div></div>`;
        }

        html += `<div class="question-item ${cur ? "answered" : ""}" id="q-card-${q.id}">
          <div style="display:flex;align-items:flex-start;margin-bottom:10px;">
            <span class="q-num">${q.id}</span>
            <div style="flex:1;">${stemHtml}</div>
          </div>
          <div class="option-pills" style="padding-left:40px;">
            ${opts
              .map(
                (opt) =>
                  `<button type="button" class="pill-btn ${cur === opt ? "selected" : ""}" data-qid="${q.id}" data-val="${opt}" data-word="${escapeHtml(grp.pool[opt])}">${opt} ${escapeHtml(grp.pool[opt])}</button>`
              )
              .join("")}
          </div>
        </div>`;
      });
      html += `</div>`;
    });
    html += `</section>`;

    // Part 3
    html += `<section class="part-card">
      <div class="part-header"><h2>${R.part3.title}</h2><p>${R.part3.subtitle}</p></div>
      <div class="example-box">
        <span class="example-tag">例如</span>
        <div style="margin-top:4px;">${escapeHtml(R.part3.example.passage)}</div>
        <div style="margin-top:4px;"><span class="q-star">★</span>${escapeHtml(R.part3.example.question)}</div>
        <div style="margin-top:4px;display:flex;gap:14px;flex-wrap:wrap;">
          ${Object.entries(R.part3.example.options)
            .map(([k, v]) => `<span><strong>${k}</strong> ${escapeHtml(v)}${k === R.part3.example.answer ? " <span class='example-answer-chip'>√</span>" : ""}</span>`)
            .join("")}
        </div>
      </div>`;

    R.part3.questions.forEach((q) => {
      const cur = state.answers[q.id] || "";
      html += `<div class="question-item ${cur ? "answered" : ""}" id="q-card-${q.id}">
        <div style="display:flex;align-items:flex-start;">
          <span class="q-num">${q.id}</span>
          <div style="flex:1;">
            <div class="reading-passage">${escapeHtml(q.passage)}</div>
            <div class="reading-question-stem"><span class="q-star">★</span>${escapeHtml(q.question)}</div>
          </div>
        </div>
        <div class="mcq-options">
          ${["A", "B", "C"]
            .map(
              (opt) => `<button type="button" class="mcq-btn ${cur === opt ? "selected" : ""}" data-qid="${q.id}" data-val="${opt}">
                <span class="mcq-letter">${opt}</span>
                <span>${escapeHtml(q.options[opt])}</span>
              </button>`
            )
            .join("")}
        </div>
      </div>`;
    });
    html += `</section>`;

    return html;
  }

  function buildWritingHtml() {
    const W = DATA.writing;
    let html = `
      <div class="section-banner">
        <h1>三、书写（第 71–80 题）</h1>
        <p>共 10 题，限时 15 分钟。第 71–75 题可点击词语卡片组句，第 76–80 题请使用中文输入法填入对应简体汉字。</p>
      </div>
    `;

    // Part 1
    html += `<section class="part-card">
      <div class="part-header"><h2>${W.part1.title}</h2><p>${W.part1.subtitle}</p></div>
      <div class="example-box">
        <span class="example-tag">例如</span>
        <span>${W.part1.example.words.join("　")}</span>
        <div style="margin-top:4px;">答案：<span class="example-answer-chip">${escapeHtml(W.part1.example.answer)}</span></div>
      </div>`;

    W.part1.questions.forEach((q) => {
      const cur = state.answers[q.id] || "";
      html += `<div class="question-item ${cur.trim() ? "answered" : ""}" id="q-card-${q.id}">
        <div style="display:flex;align-items:center;margin-bottom:4px;">
          <span class="q-num">${q.id}</span>
          <span class="q-text" style="font-size:14.5px;color:var(--ink-secondary);">点击词语按正确语序组句（也可直接输入修改）：</span>
        </div>
        <div class="word-chips-row" data-chips-qid="${q.id}">
          ${q.words
            .map(
              (w, idx) =>
                `<button type="button" class="word-chip-btn" data-chip-qid="${q.id}" data-word="${escapeHtml(w)}" data-idx="${idx}">${escapeHtml(w)}</button>`
            )
            .join("")}
        </div>
        <div class="writing-input-row">
          <input type="text" class="writing-text-input" id="write-input-${q.id}" data-write-qid="${q.id}" value="${escapeHtml(cur)}" placeholder="请点击上方词语或输入完整句子..." autocomplete="off" />
          <button type="button" class="btn btn-outline-sm" data-clear-qid="${q.id}">清空</button>
        </div>
      </div>`;
    });
    html += `</section>`;

    // Part 2
    html += `<section class="part-card">
      <div class="part-header"><h2>${W.part2.title}</h2><p>${W.part2.subtitle}</p></div>
      <div class="example-box">
        <span class="example-tag">例如</span>
        <div class="pinyin-sentence" style="display:inline-flex;vertical-align:middle;">
          <span>${escapeHtml(W.part2.example.before)}</span>
          <span class="pinyin-slot">
            <span class="pinyin-ruby">${escapeHtml(W.part2.example.pinyin)}</span>
            <span class="example-answer-chip" style="margin:0;">${escapeHtml(W.part2.example.char)}</span>
          </span>
          <span>${escapeHtml(W.part2.example.after)}</span>
        </div>
      </div>`;

    W.part2.questions.forEach((q) => {
      const cur = state.answers[q.id] || "";
      html += `<div class="question-item ${cur.trim() ? "answered" : ""}" id="q-card-${q.id}">
        <div style="display:flex;align-items:center;gap:6px;">
          <span class="q-num">${q.id}</span>
          <div class="pinyin-sentence">
            <span>${escapeHtml(q.before)}</span>
            <span class="pinyin-slot">
              <span class="pinyin-ruby">${escapeHtml(q.pinyin)}</span>
              <input type="text" class="hanzi-input" id="write-input-${q.id}" data-write-qid="${q.id}" value="${escapeHtml(cur)}" maxlength="6" autocomplete="off" aria-label="第 ${q.id} 题，拼音 ${q.pinyin}" />
            </span>
            <span>${escapeHtml(q.after)}</span>
          </div>
        </div>
      </div>`;
    });
    html += `</section>`;

    return html;
  }

  function bindSectionEvents(stage) {
    const container = $("section-content");

    // Choice buttons (pill-btn & mcq-btn)
    container.querySelectorAll("[data-qid][data-val]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const qid = Number(btn.dataset.qid);
        const val = btn.dataset.val;
        state.answers[qid] = val;
        saveState();

        const card = $(`q-card-${qid}`);
        if (card) {
          card.classList.add("answered");
          card.querySelectorAll(`[data-qid="${qid}"]`).forEach((b) => {
            b.classList.toggle("selected", b.dataset.val === val);
          });
        }

        // Update inline blank for Reading Part 2
        const blank = $(`blank-${qid}`);
        if (blank && btn.dataset.word) {
          blank.textContent = `${val} ${btn.dataset.word}`;
        }

        updateAnswerSheetItem(qid, true);
        updateAnsweredCounters();
      });
    });

    if (stage === "writing") {
      // Word chips for Q71-75
      container.querySelectorAll("[data-chip-qid]").forEach((chip) => {
        chip.addEventListener("click", () => {
          const qid = Number(chip.dataset.chipQid);
          const word = chip.dataset.word;
          const input = $(`write-input-${qid}`);
          if (!input) return;

          if (chip.classList.contains("used")) {
            // Remove last occurrence of this word
            const idx = input.value.lastIndexOf(word);
            if (idx !== -1) {
              input.value = input.value.slice(0, idx) + input.value.slice(idx + word.length);
            }
          } else {
            input.value = input.value + word;
          }

          onWritingInputChange(qid, input.value);
        });
      });

      // Clear buttons
      container.querySelectorAll("[data-clear-qid]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const qid = Number(btn.dataset.clearQid);
          const input = $(`write-input-${qid}`);
          if (input) {
            input.value = "";
            onWritingInputChange(qid, "");
            input.focus();
          }
        });
      });

      // Text inputs for Q71-80
      container.querySelectorAll("[data-write-qid]").forEach((input) => {
        input.addEventListener("input", () => {
          const qid = Number(input.dataset.writeQid);
          onWritingInputChange(qid, input.value);
        });
      });
    }
  }

  function onWritingInputChange(qid, val) {
    state.answers[qid] = val;
    saveState();
    const hasText = val.trim().length > 0;
    const card = $(`q-card-${qid}`);
    if (card) card.classList.toggle("answered", hasText);
    updateAnswerSheetItem(qid, hasText);
    updateAnsweredCounters();
    if (qid >= 71 && qid <= 75) {
      syncWritingChipsForQuestion(qid);
    }
  }

  function syncAllWritingChips() {
    for (let qid = 71; qid <= 75; qid++) {
      syncWritingChipsForQuestion(qid);
    }
  }

  function syncWritingChipsForQuestion(qid) {
    const val = state.answers[qid] || "";
    const row = document.querySelector(`[data-chips-qid="${qid}"]`);
    if (!row) return;
    let remaining = val;
    row.querySelectorAll(".word-chip-btn").forEach((chip) => {
      const w = chip.dataset.word;
      const idx = remaining.indexOf(w);
      if (idx !== -1) {
        chip.classList.add("used");
        remaining = remaining.slice(0, idx) + remaining.slice(idx + w.length);
      } else {
        chip.classList.remove("used");
      }
    });
  }

  // ==================== ANSWER SHEET SIDEBAR ====================
  function renderAnswerSheet(stage) {
    const { start, end, short } = getSectionRange(stage);
    $("sheet-title").textContent = `答题卡（${short} · ${start}–${end}）`;
    const cls = state.student.className ? ` · 班级 ${state.student.className}` : "";
    $("sheet-student-tag").textContent = `考生：${state.student.fullName}${cls}`;

    const grid = $("sheet-grid");
    let html = "";
    for (let id = start; id <= end; id++) {
      const done = !!(state.answers[id] && String(state.answers[id]).trim() !== "");
      html += `<button type="button" class="sheet-btn ${done ? "answered" : ""}" data-jump="${id}">${id}</button>`;
    }
    grid.innerHTML = html;

    grid.querySelectorAll("[data-jump]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = $(`q-card-${btn.dataset.jump}`);
        if (target) {
          target.scrollIntoView({ behavior: "smooth", block: "center" });
          $("answer-sheet-drawer").classList.remove("open");
        }
      });
    });
  }

  function updateAnswerSheetItem(qid, isAnswered) {
    const btn = document.querySelector(`.sheet-btn[data-jump="${qid}"]`);
    if (btn) btn.classList.toggle("answered", isAnswered);
  }

  function updateAnsweredCounters() {
    const { answered, total } = countAnsweredInSection(state.stage);
    $("topbar-answered").textContent = `已答 ${answered} / ${total}`;
  }

  // ==================== GRADING ENGINE ====================
  function normalizeChineseSentence(str) {
    return String(str || "")
      .replace(/[\s\u3000]+/g, "")
      .replace(/[。．.？?！!，,、；;：:]/g, "")
      .trim();
  }

  function normalizeSingleHanzi(str) {
    return String(str || "")
      .replace(/[\s\u3000。．.？?！!，,、]/g, "")
      .trim();
  }

  function buildAllQuestionRecords() {
    const records = [];
    const L = DATA.listening;
    const R = DATA.reading;
    const W = DATA.writing;
    const scripts = REVIEW.listeningScripts || {};
    const expls = REVIEW.explanations || {};

    // Listening 1-10
    L.part1.groups.forEach((grp) => {
      grp.questions.forEach((q) => {
        const sc = scripts[q.id] || null;
        records.push({
          id: q.id,
          section: "listening",
          sectionLabel: "听力 · 第一部分",
          stem: `听对话选图片（${grp.options[0]}–${grp.options[grp.options.length - 1]}）`,
          script: sc,
          reason: sc ? sc.reason : "",
          correct: q.answer,
          correctDisplay: `图片 ${q.answer}`,
          imagesMap: grp.images,
          thumbUrl: grp.images[q.answer],
          grade: (u) => u === q.answer
        });
      });
    });

    // Listening 11-20
    L.part2.questions.forEach((q) => {
      const sc = scripts[q.id] || null;
      records.push({
        id: q.id,
        section: "listening",
        sectionLabel: "听力 · 第二部分",
        stem: `★ ${q.statement}`,
        script: sc,
        reason: sc ? sc.reason : "",
        correct: q.answer,
        correctDisplay: q.answer === "√" ? "√（对）" : "×（错）",
        grade: (u) => u === q.answer
      });
    });

    // Listening 21-40
    [
      { part: L.part3, label: "听力 · 第三部分" },
      { part: L.part4, label: "听力 · 第四部分" }
    ].forEach(({ part, label }) => {
      part.questions.forEach((q) => {
        const sc = scripts[q.id] || null;
        records.push({
          id: q.id,
          section: "listening",
          sectionLabel: label,
          stem: "",
          script: sc,
          reason: sc ? sc.reason : "",
          correct: q.answer,
          correctDisplay: `${q.answer} ${q.options[q.answer]}`,
          options: q.options,
          showOptionsList: true,
          grade: (u) => u === q.answer
        });
      });
    });

    // Reading 41-50
    R.part1.groups.forEach((grp) => {
      grp.questions.forEach((q) => {
        records.push({
          id: q.id,
          section: "reading",
          sectionLabel: "阅读 · 第一部分（句子匹配）",
          stem: `题干：${q.prompt}`,
          fullSentenceHtml: `<strong>完整配对：</strong>${escapeHtml(q.prompt)}<br/><span class="filled-correct">${q.answer}</span> ${escapeHtml(grp.pool[q.answer])}`,
          reason: expls[q.id] || "",
          correct: q.answer,
          correctDisplay: `${q.answer}：${grp.pool[q.answer]}`,
          options: grp.pool,
          grade: (u) => u === q.answer
        });
      });
    });

    // Reading 51-60
    R.part2.groups.forEach((grp) => {
      grp.questions.forEach((q) => {
        const correctWord = grp.pool[q.answer];
        const filledTag = `<span class="filled-correct">${q.answer} ${escapeHtml(correctWord)}</span>`;
        let stem = "";
        let fullSentenceHtml = "";
        if (!grp.isDialogue) {
          stem = `${q.before}（  ）${q.after}`;
          fullSentenceHtml = `${escapeHtml(q.before)}${filledTag}${escapeHtml(q.after)}`;
        } else {
          const aPlain = q.speakerBlank === "A" ? `${q.lineA.before}（  ）${q.lineA.after}` : q.lineA;
          const bPlain = q.speakerBlank === "B" ? `${q.lineB.before}（  ）${q.lineB.after}` : q.lineB;
          stem = `A：${aPlain} / B：${bPlain}`;
          const aFull = q.speakerBlank === "A"
            ? `<strong>A：</strong>${escapeHtml(q.lineA.before)}${filledTag}${escapeHtml(q.lineA.after)}`
            : `<strong>A：</strong>${escapeHtml(q.lineA)}`;
          const bFull = q.speakerBlank === "B"
            ? `<strong>B：</strong>${escapeHtml(q.lineB.before)}${filledTag}${escapeHtml(q.lineB.after)}`
            : `<strong>B：</strong>${escapeHtml(q.lineB)}`;
          fullSentenceHtml = `${aFull}<br/>${bFull}`;
        }
        records.push({
          id: q.id,
          section: "reading",
          sectionLabel: "阅读 · 第二部分（选词填空）",
          stem,
          fullSentenceHtml,
          reason: expls[q.id] || "",
          correct: q.answer,
          correctDisplay: `${q.answer} ${correctWord}`,
          options: grp.pool,
          grade: (u) => u === q.answer
        });
      });
    });

    // Reading 61-70
    R.part3.questions.forEach((q) => {
      records.push({
        id: q.id,
        section: "reading",
        sectionLabel: "阅读 · 第三部分（短文阅读）",
        stem: `${q.passage}\n★ ${q.question}`,
        reason: expls[q.id] || "",
        correct: q.answer,
        correctDisplay: `${q.answer} ${q.options[q.answer]}`,
        options: q.options,
        showOptionsList: true,
        grade: (u) => u === q.answer
      });
    });

    // Writing 71-75
    W.part1.questions.forEach((q) => {
      const normalizedTargets = q.answers.map(normalizeChineseSentence);
      records.push({
        id: q.id,
        section: "writing",
        sectionLabel: "书写 · 第一部分（连词成句）",
        stem: `给出词语：${q.words.join("　")}`,
        fullSentenceHtml: `<strong>标准答案：</strong>${escapeHtml(q.displayAnswer)}`,
        reason: expls[q.id] || "",
        correct: q.displayAnswer,
        correctDisplay: q.displayAnswer,
        grade: (u) => {
          const nu = normalizeChineseSentence(u);
          return nu.length > 0 && normalizedTargets.includes(nu);
        }
      });
    });

    // Writing 76-80
    W.part2.questions.forEach((q) => {
      const normalizedTargets = q.answers.map(normalizeSingleHanzi);
      const filledTag = `<span class="filled-correct">${escapeHtml(q.displayAnswer)} (${escapeHtml(q.pinyin)})</span>`;
      records.push({
        id: q.id,
        section: "writing",
        sectionLabel: "书写 · 第二部分（看拼音写汉字）",
        stem: `${q.before}（${q.pinyin}）${q.after}`,
        fullSentenceHtml: `${escapeHtml(q.before)}${filledTag}${escapeHtml(q.after)}`,
        reason: expls[q.id] || "",
        correct: q.displayAnswer,
        correctDisplay: `${q.displayAnswer}（${q.pinyin}）`,
        grade: (u) => {
          const nu = normalizeSingleHanzi(u);
          return nu.length > 0 && normalizedTargets.includes(nu);
        }
      });
    });

    return records;
  }

  function gradeExam() {
    const records = buildAllQuestionRecords();
    let lCorrect = 0;
    let rCorrect = 0;
    let wCorrect = 0;

    const details = records.map((rec) => {
      const rawUser = (state.answers[rec.id] || "").trim();
      const isCorrect = rec.grade(rawUser);
      if (isCorrect) {
        if (rec.section === "listening") lCorrect++;
        else if (rec.section === "reading") rCorrect++;
        else if (rec.section === "writing") wCorrect++;
      }

      let userDisplay = rawUser || "未作答";
      if (rawUser && rec.options && rec.options[rawUser]) {
        userDisplay = `${rawUser}：${rec.options[rawUser]}`;
      } else if (rawUser && rec.imagesMap && rec.imagesMap[rawUser]) {
        userDisplay = `图片 ${rawUser}`;
      } else if (rawUser === "√") {
        userDisplay = "√（对）";
      } else if (rawUser === "×") {
        userDisplay = "×（错）";
      }

      return {
        id: rec.id,
        section: rec.section,
        sectionLabel: rec.sectionLabel,
        stem: rec.stem,
        script: rec.script || null,
        reason: rec.reason || "",
        fullSentenceHtml: rec.fullSentenceHtml || "",
        options: rec.options || null,
        showOptionsList: !!rec.showOptionsList,
        correctKey: rec.correct,
        userRaw: rawUser,
        userDisplay,
        correctDisplay: rec.correctDisplay,
        thumbUrl: rec.thumbUrl || null,
        userThumbUrl: rawUser && rec.imagesMap && rec.imagesMap[rawUser] ? rec.imagesMap[rawUser] : null,
        isCorrect
      };
    });

    const listeningScore = Math.round((lCorrect / 40) * 100);
    const readingScore = Math.round((rCorrect / 30) * 100);
    const writingScore = wCorrect * 10;
    const totalScore = listeningScore + readingScore + writingScore;
    const passed = totalScore >= CONFIG.passScore;

    return {
      listening: { correct: lCorrect, total: 40, score: listeningScore },
      reading: { correct: rCorrect, total: 30, score: readingScore },
      writing: { correct: wCorrect, total: 10, score: writingScore },
      totalCorrect: lCorrect + rCorrect + wCorrect,
      totalQuestions: 80,
      totalScore,
      passed,
      details
    };
  }

  function finalizeAndGradeExam() {
    clearInterval(timerInterval);
    try { audioEl.pause(); } catch {}
    releaseWakeLock();

    state.stage = "result";
    state.submitTimeIso = new Date().toISOString();
    state.lastResult = gradeExam();
    state.reportSent = false;
    saveState();

    renderResultScreen(state.lastResult);
    showScreen("result");
    sendResultToAppsScript(state.lastResult);
  }

  // ==================== RESULT SCREEN ====================
  function renderResultScreen(res) {
    $("res-total-score").textContent = res.totalScore;
    const passCard = $("res-pass-card");
    const passPill = $("res-pass-pill");
    passCard.classList.toggle("fail", !res.passed);
    passPill.textContent = res.passed ? "合格（通过 · Đạt）" : "未通过（Chưa đạt · < 180）";

    const st = state.student;
    const infoBits = [
      `<span>姓名：<strong>${escapeHtml(st.fullName)}</strong></span>`,
      st.chineseName ? `<span>中文姓名：<strong>${escapeHtml(st.chineseName)}</strong></span>` : "",
      st.className ? `<span>班级：<strong>${escapeHtml(st.className)}</strong></span>` : "",
      st.email ? `<span>邮箱：<strong>${escapeHtml(st.email)}</strong></span>` : "",
      `<span>开始：<strong>${escapeHtml(formatLocalDateTime(state.startTimeIso))}</strong></span>`,
      `<span>交卷：<strong>${escapeHtml(formatLocalDateTime(state.submitTimeIso))}</strong></span>`,
      `<span>用时：<strong>${escapeHtml(formatDurationText(state.startTimeIso, state.submitTimeIso))}</strong></span>`
    ].filter(Boolean);
    $("res-student-bar").innerHTML = infoBits.join("");

    // Skill cards
    const setSkill = (prefix, obj) => {
      const pct = Math.round((obj.correct / obj.total) * 100);
      $(`res-${prefix}-score`).textContent = obj.score;
      const bar = $(`res-${prefix}-bar`);
      bar.style.width = `${obj.score}%`;
      bar.classList.toggle("good", obj.score >= 60);
      $(`res-${prefix}-stats`).textContent = `答对 ${obj.correct} / ${obj.total} 题（正确率 ${pct}%）`;
    };
    setSkill("l", res.listening);
    setSkill("r", res.reading);
    setSkill("w", res.writing);

    // Strength / weakness analysis
    const skills = [
      { key: "listening", name: "听力 (Nghe)", score: res.listening.score },
      { key: "reading", name: "阅读 (Đọc)", score: res.reading.score },
      { key: "writing", name: "书写 (Viết)", score: res.writing.score }
    ].sort((a, b) => b.score - a.score);

    const strongest = skills[0];
    const weakest = skills[skills.length - 1];
    let diagHtml = `<strong>📊 强弱项分析（Đánh giá điểm mạnh / điểm yếu）：</strong>`;
    if (strongest.score === weakest.score) {
      diagHtml += `三项技能均衡发展（均为 <strong>${strongest.score} 分</strong>）。`;
    } else {
      diagHtml += `优势项为 <strong>${strongest.name}（${strongest.score} 分）</strong>；薄弱项为 <strong>${weakest.name}（${weakest.score} 分）</strong>，建议重点复习错题部分。`;
    }
    $("res-diagnosis").innerHTML = diagHtml;

    const wrongCount = res.details.filter((d) => !d.isCorrect).length;
    $("wrong-count-badge").textContent = wrongCount;

    currentReviewFilter = "all";
    document.querySelectorAll(".filter-tab").forEach((t) => {
      t.classList.toggle("active", t.dataset.filter === "all");
    });
    renderReviewList(res.details, "all");
  }

  function renderReviewList(details, filter) {
    const filtered = details.filter((d) => {
      if (filter === "wrong") return !d.isCorrect;
      if (filter === "listening" || filter === "reading" || filter === "writing") {
        return d.section === filter;
      }
      return true;
    });

    const listEl = $("review-list");
    if (filtered.length === 0) {
      listEl.innerHTML = `<div style="text-align:center;padding:32px;color:var(--emerald);font-weight:600;">🎉 恭喜！该分类下没有错题。</div>`;
      return;
    }

    listEl.innerHTML = filtered
      .map((item) => {
        const statusCls = item.isCorrect ? "ok" : "bad";
        const statusText = item.isCorrect ? "正确 ✓" : item.userRaw ? "错误 ✗" : "未作答";

        // 1. Listening transcript box (Q1-40)
        let scriptHtml = "";
        if (item.script && Array.isArray(item.script.lines)) {
          const linesHtml = item.script.lines.map((l) => `<div>${escapeHtml(l)}</div>`).join("");
          const qLine = item.script.question ? `<div class="review-script-q">${escapeHtml(item.script.question)}</div>` : "";
          scriptHtml = `<div class="review-script-box">
            <span class="review-script-label">🎧 听力原文</span>
            ${linesHtml}
            ${qLine}
          </div>`;
        }

        // 2. Question stem (skip duplicate stem when fullSentenceHtml replaces it for R51-60 / W76-80 / R41-50)
        const stemHtml = item.stem && !item.fullSentenceHtml
          ? `<div class="review-stem">${escapeHtml(item.stem).replace(/\n/g, "<br/>")}</div>`
          : item.stem && item.id >= 71 && item.id <= 75
          ? `<div class="review-stem">${escapeHtml(item.stem)}</div>`
          : "";

        // 3. Complete filled sentence / full answer display (Reading 41-60, Writing 71-80)
        const fullSentenceBox = item.fullSentenceHtml
          ? `<div class="review-full-sentence">${item.fullSentenceHtml}</div>`
          : "";

        // 4. Full options list (Listening 21-40 & Reading 61-70)
        let optionsHtml = "";
        if (item.showOptionsList && item.options) {
          optionsHtml = `<div class="review-options-list">${Object.entries(item.options)
            .map(([k, v]) => {
              let cls = "review-opt-pill";
              if (k === item.correctKey) cls += " opt-correct";
              else if (!item.isCorrect && k === item.userRaw) cls += " opt-user-wrong";
              return `<span class="${cls}"><strong>${k}</strong> ${escapeHtml(v)}${k === item.correctKey ? " ✓" : ""}</span>`;
            })
            .join("")}</div>`;
        }

        // 5. Image thumbnails comparison for Listening 1-10
        let thumbsHtml = "";
        if (item.thumbUrl) {
          const wrongThumb = !item.isCorrect && item.userThumbUrl
            ? `<div class="review-thumb-box bad"><img src="${item.userThumbUrl}" alt="你的选择" class="review-thumb" loading="lazy" /><span>你的选择：${escapeHtml(item.userRaw)}</span></div>`
            : "";
          thumbsHtml = `<div class="review-thumbs-row">
            ${wrongThumb}
            <div class="review-thumb-box ok"><img src="${item.thumbUrl}" alt="正确答案图片" class="review-thumb" loading="lazy" /><span>正确答案：${escapeHtml(item.correctKey)}</span></div>
          </div>`;
        }

        // 6. Concise explanation
        const reasonHtml = item.reason
          ? `<div class="review-reason">💡 <strong>解析：</strong>${escapeHtml(item.reason)}</div>`
          : "";

        return `<article class="review-item ${item.isCorrect ? "" : "wrong"}">
          <div class="review-item-head">
            <span class="review-q-label">第 ${item.id} 题 <small style="font-weight:500;color:var(--ink-muted);">· ${escapeHtml(item.sectionLabel)}</small></span>
            <span class="review-status-pill ${statusCls}">${statusText}</span>
          </div>
          ${scriptHtml}
          ${stemHtml}
          ${fullSentenceBox}
          ${optionsHtml}
          ${thumbsHtml}
          <div class="review-compare">
            <span>你的答案：<span class="ans-user ${statusCls}">${escapeHtml(item.userDisplay)}</span></span>
            <span>正确答案：<span class="ans-correct">${escapeHtml(item.correctDisplay)}</span></span>
          </div>
          ${reasonHtml}
        </article>`;
      })
      .join("");
  }

  // ==================== EMAIL & SHEET REPORT SYNC ====================
  function setSyncUI(dotState, text, showRetry = false) {
    $("sync-dot").className = "status-dot " + dotState;
    $("sync-text").textContent = text;
    $("btn-retry-sync").classList.toggle("hidden", !showRetry);
  }

  async function sendResultToAppsScript(res, attempt = 1) {
    const useAppsScript = Boolean(CONFIG.appsScriptUrl && CONFIG.appsScriptUrl.trim());
    const useFormSubmit = !useAppsScript && Boolean(CONFIG.formSubmitEndpoint && CONFIG.formSubmitEndpoint.trim());

    if (!useAppsScript && !useFormSubmit) {
      setSyncUI("ready", "成绩已在本地完成判分。", false);
      return;
    }

    if (state.reportSent) {
      setSyncUI("ready", `成绩已记录并发送至 ${CONFIG.teacherName} 老师邮箱${state.student.email ? "及您的个人邮箱" : ""}。`, false);
      return;
    }

    setSyncUI("loading", `正在将成绩发送至 ${CONFIG.teacherName} 老师邮箱（第 ${attempt} 次尝试）...`, false);

    const wrongQuestions = res.details
      .filter((d) => !d.isCorrect)
      .map((d) => ({
        id: d.id,
        section: d.sectionLabel,
        userAnswer: d.userDisplay,
        correctAnswer: d.correctDisplay
      }));

    const startTimeStr = formatLocalDateTime(state.startTimeIso);
    const submitTimeStr = formatLocalDateTime(state.submitTimeIso);
    const durationStr = formatDurationText(state.startTimeIso, state.submitTimeIso);
    const passLabel = res.passed ? "ĐẠT (合格)" : "CHƯA ĐẠT (未通过)";
    const classTag = state.student.className ? ` [Lớp ${state.student.className}]` : "";

    try {
      if (useAppsScript) {
        const payload = {
          examCode: CONFIG.examCode,
          examTitle: CONFIG.examTitleZh,
          teacherName: CONFIG.teacherName,
          teacherEmail: CONFIG.teacherEmail,
          student: state.student,
          startTime: startTimeStr,
          submitTime: submitTimeStr,
          duration: durationStr,
          scores: {
            listeningScore: res.listening.score,
            listeningCorrect: `${res.listening.correct}/40`,
            readingScore: res.reading.score,
            readingCorrect: `${res.reading.correct}/30`,
            writingScore: res.writing.score,
            writingCorrect: `${res.writing.correct}/10`,
            totalScore: res.totalScore,
            totalCorrect: `${res.totalCorrect}/80`,
            passed: res.passed
          },
          wrongQuestions
        };

        // Use text/plain to bypass CORS preflight on Google Apps Script Web App
        const resp = await fetch(CONFIG.appsScriptUrl, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(payload)
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      } else {
        // Default zero-setup delivery via FormSubmit AJAX directly to luuluyenthan@gmail.com
        const wrongSummary =
          wrongQuestions.length === 0
            ? "Không có câu sai (Đúng 80/80 câu)"
            : wrongQuestions
                .map((w) => `Câu ${w.id} [${w.section}]: Chọn "${w.userAnswer}" -> Đúng "${w.correctAnswer}"`)
                .join(" | ");

        const formPayload = {
          _subject: `[HSK 3]${classTag} ${state.student.fullName} — ${res.totalScore}/300 (${passLabel})`,
          _template: "table",
          _captcha: "false",
          "Thông báo": `Học viên ${state.student.fullName} vừa hoàn thành bài thi thử HSK 3`,
          "Họ và tên (姓名)": state.student.fullName,
          "Tên tiếng Trung (中文姓名)": state.student.chineseName || "(Không nhập)",
          "Lớp (班级)": state.student.className || "(Không nhập)",
          "Email học viên": state.student.email || "(Không nhập)",
          "Tổng điểm (/300)": `${res.totalScore} / 300 — ${passLabel}`,
          "一、听力 (Nghe)": `${res.listening.score}/100 (Đúng ${res.listening.correct}/40 câu)`,
          "二、阅读 (Đọc)": `${res.reading.score}/100 (Đúng ${res.reading.correct}/30 câu)`,
          "三、书写 (Viết)": `${res.writing.score}/100 (Đúng ${res.writing.correct}/10 câu)`,
          "Giờ bắt đầu": startTimeStr,
          "Giờ nộp bài": submitTimeStr,
          "Thời gian làm bài": durationStr,
          "Chi tiết câu sai": wrongSummary
        };

        const stEmail = (state.student.email || "").trim();
        if (stEmail && stEmail.toLowerCase() !== CONFIG.teacherEmail.toLowerCase()) {
          formPayload._cc = stEmail;
          formPayload._replyto = stEmail;
        }

        const resp = await fetch(CONFIG.formSubmitEndpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json"
          },
          body: JSON.stringify(formPayload)
        });

        let respData = {};
        try {
          respData = await resp.json();
        } catch {}

        if (!resp.ok) {
          throw new Error(respData.message || `HTTP ${resp.status}`);
        }

        const msgLower = String(respData.message || "").toLowerCase();
        if (respData.success === "false" && msgLower.includes("activation")) {
          setSyncUI(
            "ready",
            `首次使用通知：系统已向老师邮箱（${CONFIG.teacherEmail}）发送激活确认邮件，老师点击激活后即可自动接收所有成绩单。`,
            false
          );
          return;
        }
      }

      state.reportSent = true;
      saveState();
      const extra =
        state.student.email && state.student.email.toLowerCase() !== CONFIG.teacherEmail.toLowerCase()
          ? `，成绩单副本已同步抄送至 ${state.student.email}`
          : "";
      setSyncUI("ready", `成绩已成功发送至 ${CONFIG.teacherName} 老师邮箱（${CONFIG.teacherEmail}）${extra}。`, false);
    } catch (err) {
      console.warn("Report sync failed:", err);
      if (attempt < 3) {
        setTimeout(() => sendResultToAppsScript(res, attempt + 1), 2000);
      } else {
        setSyncUI("error", "网络异常，成绩邮件暂未发出（您的页面成绩不受影响）。请点击右侧重试。", true);
      }
    }
  }

  // ==================== RETAKE & SESSION RESUME ====================
  function resetExamForRetake(keepStudentInfo = true) {
    clearInterval(timerInterval);
    try { audioEl.pause(); audioEl.currentTime = 0; } catch {}
    releaseWakeLock();

    const prevStudent = keepStudentInfo ? Object.assign({}, state.student) : { fullName: "", chineseName: "", className: "", email: "" };
    state = createDefaultState();
    state.student = prevStudent;
    clearSavedState();

    $("input-name").value = prevStudent.fullName || "";
    $("input-zh-name").value = prevStudent.chineseName || "";
    $("input-class").value = prevStudent.className || "";
    $("input-email").value = prevStudent.email || "";

    showScreen("info");
  }

  function restoreSavedSessionIfAny() {
    const saved = loadState();
    if (!saved) return;

    // Only auto-restore an active mid-exam refresh within the same tab; never display previous students' results on cover
    if (saved.stage === "listening" || saved.stage === "reading" || saved.stage === "writing") {
      state = saved;
      if (state.sectionEndTime && Date.now() >= state.sectionEndTime) {
        if (state.stage === "listening") {
          enterExamSection("reading", false);
          return;
        }
        if (state.stage === "reading") {
          enterExamSection("writing", false);
          return;
        }
        if (state.stage === "writing") {
          finalizeAndGradeExam();
          return;
        }
      }

      enterExamSection(state.stage, true);
      if (state.stage === "listening" && state.listeningSubPhase === "audio") {
        $("audio-status-title").textContent = "页面已刷新 — 请点击右侧“继续播放”继续听力（倒计时仍在继续）";
        updateAudioToggleButton(true);
      }
    }
  }

  // ==================== EVENT WIRING ====================
  function wireEvents() {
    $("btn-enter-room").addEventListener("click", () => {
      // Begin full audio pre-buffering while student fills in personal info
      if (audioEl.preload !== "auto") {
        audioEl.preload = "auto";
        if (audioEl.readyState < 3) audioEl.load();
      }
      showScreen("info");
    });

    $("btn-back-cover").addEventListener("click", () => {
      showScreen("welcome");
    });

    $("btn-test-sound").addEventListener("click", playSoundTestChime);

    $("student-form").addEventListener("submit", (e) => {
      e.preventDefault();
      if (!validateInfoForm()) return;

      state = createDefaultState();
      state.student = {
        fullName: $("input-name").value.trim(),
        chineseName: $("input-zh-name").value.trim(),
        className: $("input-class").value.trim(),
        email: $("input-email").value.trim()
      };
      state.startTimeIso = new Date().toISOString();

      // Enter listening section AND trigger audio play synchronously inside submit gesture
      enterExamSection("listening", false);
      startListeningAudioDirect(0);
    });

    $("btn-next-section-bottom").addEventListener("click", handleNextSectionClick);
    $("btn-next-section-side").addEventListener("click", handleNextSectionClick);

    $("btn-toggle-drawer").addEventListener("click", () => {
      $("answer-sheet-drawer").classList.toggle("open");
    });

    $("btn-close-drawer").addEventListener("click", () => {
      $("answer-sheet-drawer").classList.remove("open");
    });

    $("answer-sheet-drawer").addEventListener("click", (e) => {
      if (e.target === $("answer-sheet-drawer")) {
        $("answer-sheet-drawer").classList.remove("open");
      }
    });

    $("modal-cancel").addEventListener("click", closeModal);
    $("modal-confirm").addEventListener("click", () => {
      const cb = modalConfirmCallback;
      closeModal();
      if (typeof cb === "function") cb();
    });

    $("review-filters").addEventListener("click", (e) => {
      const tab = e.target.closest(".filter-tab");
      if (!tab || !state.lastResult) return;
      currentReviewFilter = tab.dataset.filter;
      document.querySelectorAll(".filter-tab").forEach((t) => {
        t.classList.toggle("active", t === tab);
      });
      renderReviewList(state.lastResult.details, currentReviewFilter);
    });

    $("btn-retry-sync").addEventListener("click", () => {
      if (state.lastResult) sendResultToAppsScript(state.lastResult, 1);
    });

    $("btn-retake-exam").addEventListener("click", () => {
      openModal({
        icon: "🔄",
        title: "确认重新作答？",
        bodyHtml: "<p>重新作答将开启一次全新模拟考试（从第一部分听力重新开始）。您之前的成绩单仍会保留在老师记录中。</p>",
        confirmText: "开始重新作答",
        onConfirm: () => resetExamForRetake(true)
      });
    });

    $("btn-print-result").addEventListener("click", () => window.print());

    // Prevent accidental tab close while exam is active
    window.addEventListener("beforeunload", (e) => {
      if (state.stage === "listening" || state.stage === "reading" || state.stage === "writing") {
        saveState();
        e.preventDefault();
        e.returnValue = "";
      }
    });
  }

  // ==================== BOOTSTRAP ====================
  document.addEventListener("DOMContentLoaded", () => {
    populateCover();
    initAudioEngine();
    wireEvents();
    restoreSavedSessionIfAny();
  });
})();
