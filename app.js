/*
 * Living ASCII Studio UI Controller
 * Wires photo upload, drag-and-drop, webcam capture, sample presets,
 * live engine sliders/themes, eye/chin calibration, and exports.
 */
(() => {
  "use strict";

  const engine = window.AsciiStudioEngine;
  const samples = window.ASCII_SAMPLES || [];

  const el = {
    topbar: document.getElementById("topbar"),
    panel: document.getElementById("studio-panel"),
    dropOverlay: document.getElementById("drop-overlay"),
    fileInput: document.getElementById("file-input"),
    btnTogglePanel: document.getElementById("btn-toggle-panel"),
    btnZen: document.getElementById("btn-zen"),
    btnExitZen: document.getElementById("btn-exit-zen"),
    btnCalibrate: document.getElementById("btn-calibrate"),
    calibBar: document.getElementById("calib-bar"),
    calibInstruction: document.getElementById("calib-instruction"),
    btnCalibCancel: document.getElementById("btn-calib-cancel"),
    calibSteps: Array.from(document.querySelectorAll(".calib-step")),
    sampleList: document.getElementById("sample-list"),
    themeChips: document.getElementById("theme-chips"),
    rampChips: document.getElementById("ramp-chips"),
    customRampWrap: document.getElementById("custom-ramp-wrap"),
    inCustomChars: document.getElementById("in-custom-chars"),
    customModeChips: document.getElementById("custom-mode-chips"),
    bgChips: document.getElementById("bg-chips"),
    bgThreshWrap: document.getElementById("bg-thresh-wrap"),
    slBgThresh: document.getElementById("sl-bg-thresh"),
    valBgThresh: document.getElementById("val-bg-thresh"),
    slSize: document.getElementById("sl-size"),
    valSize: document.getElementById("val-size"),
    slGlow: document.getElementById("sl-glow"),
    valGlow: document.getElementById("val-glow"),
    slWind: document.getElementById("sl-wind"),
    valWind: document.getElementById("val-wind"),
    slContrast: document.getElementById("sl-contrast"),
    valContrast: document.getElementById("val-contrast"),
    btnReplay: document.getElementById("btn-replay"),
    btnDebug: document.getElementById("btn-debug"),
    btnSavePng: document.getElementById("btn-save-png"),
    btnSaveTransparent: document.getElementById("btn-save-transparent"),
    btnSaveTxt: document.getElementById("btn-save-txt"),
    btnRecord: document.getElementById("btn-record"),
    btnExportHtml: document.getElementById("btn-export-html"),
    btnDownloadMenu: document.getElementById("btn-download-menu"),
    downloadMenu: document.getElementById("download-menu"),
    btnWebcam: document.getElementById("btn-webcam"),
    webcamModal: document.getElementById("webcam-modal"),
    webcamVideo: document.getElementById("webcam-video"),
    camCountdown: document.getElementById("cam-countdown"),
    btnCamClose: document.getElementById("btn-cam-close"),
    btnCamTimer: document.getElementById("btn-cam-timer"),
    btnCamSnap: document.getElementById("btn-cam-snap"),
    toast: document.getElementById("toast")
  };

  let toastTimer = null;
  let camStream = null;
  let countdownTimer = null;
  let isRecording = false;
  let zenMode = false;
  let hasUserPhoto = false;

  const CALIB_TEXT = [
    "Click the centre of the LEFT eye on screen",
    "Click the centre of the RIGHT eye on screen",
    "Click the bottom of the CHIN"
  ];

  function showToast(msg, ms = 3600) {
    clearTimeout(toastTimer);
    if (!msg) {
      el.toast.hidden = true;
      return;
    }
    el.toast.textContent = msg;
    el.toast.hidden = false;
    if (ms > 0) {
      toastTimer = setTimeout(() => { el.toast.hidden = true; }, ms);
    }
  }

  function setActiveChip(container, attr, value) {
    container.querySelectorAll(".chip").forEach((c) => {
      c.classList.toggle("active", c.dataset[attr] === value);
    });
  }

  function syncSlidersToConfig() {
    const cfg = engine.getConfig();
    el.slBgThresh.value = Math.round(cfg.bgThreshold * 100);
    el.valBgThresh.textContent = `${Math.round(cfg.bgThreshold * 100)}%`;
    el.bgThreshWrap.style.display = cfg.bgMode === "auto" ? "grid" : "none";

    el.slSize.value = cfg.charSize;
    el.valSize.textContent = `${cfg.charSize}px`;

    el.slGlow.value = Math.round(cfg.bloomAlpha * 100);
    el.valGlow.textContent = `${Math.round(cfg.bloomAlpha * 100)}%`;

    el.slWind.value = cfg.windStrength;
    el.valWind.textContent = `${Number(cfg.windStrength).toFixed(1)}×`;

    el.slContrast.value = cfg.contrast;
    el.valContrast.textContent = Number(cfg.contrast).toFixed(1);
  }

  // ---------- Sample Portraits ----------
  function renderSamples() {
    el.sampleList.innerHTML = "";
    samples.forEach((sample, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip" + (idx === 0 ? " active" : "");
      btn.dataset.sample = sample.id;
      btn.textContent = sample.name;
      btn.addEventListener("click", () => {
        setActiveChip(el.sampleList, "sample", sample.id);
        cancelCalibrationUI();
        const theme = sample.theme || "dark";
        setActiveChip(el.themeChips, "theme", theme);
        if (hasUserPhoto) {
          engine.setConfig({ theme }, false);
        } else {
          engine.setConfig({ theme }, false);
          engine.loadImage(sample.src, sample.settings);
        }
      });
      el.sampleList.appendChild(btn);
    });
  }

  // ---------- File Upload & Drag-and-Drop ----------
  function loadUserDataUrl(dataUrl) {
    hasUserPhoto = true;
    setActiveChip(el.sampleList, "sample", "__none__");
    cancelCalibrationUI();
    const defaultSettings = {
      eyes: [
        { x: 0.41, y: 0.38, w: 0.08, h: 0.04 },
        { x: 0.59, y: 0.38, w: 0.08, h: 0.04 }
      ],
      face: { x: 0.5, y: 0.43, w: 0.21, h: 0.26 },
      wind: { x: 1, y: -0.15 },
      body: []
    };
    engine.loadImage(dataUrl, defaultSettings).then(() => {
      showToast("Photo loaded! Click 'Set Eyes' (or press C) to align blinking & eye tracking.", 5500);
    });
  }

  function loadUserFile(file) {
    if (!file || !file.type.startsWith("image/")) {
      showToast("Please select a valid image file (PNG, JPG, WebP).");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => loadUserDataUrl(reader.result);
    reader.readAsDataURL(file);
  }

  el.fileInput.addEventListener("change", () => {
    if (el.fileInput.files[0]) loadUserFile(el.fileInput.files[0]);
    el.fileInput.value = "";
  });

  let dragDepth = 0;
  window.addEventListener("dragenter", (e) => {
    e.preventDefault();
    dragDepth++;
    el.dropOverlay.hidden = false;
  });
  window.addEventListener("dragover", (e) => e.preventDefault());
  window.addEventListener("dragleave", () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) el.dropOverlay.hidden = true;
  });
  window.addEventListener("drop", (e) => {
    e.preventDefault();
    dragDepth = 0;
    el.dropOverlay.hidden = true;
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) loadUserFile(file);
  });

  // ---------- Webcam Capture ----------
  async function openWebcam() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showToast("Webcam access is unavailable in this browser context.");
      return;
    }
    try {
      camStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 960 }, height: { ideal: 720 } },
        audio: false
      });
      el.webcamVideo.srcObject = camStream;
      el.webcamModal.hidden = false;
    } catch (err) {
      showToast("Camera permission denied or no camera found.");
    }
  }

  function closeWebcam() {
    clearInterval(countdownTimer);
    el.camCountdown.hidden = true;
    el.webcamModal.hidden = true;
    if (camStream) {
      camStream.getTracks().forEach((t) => t.stop());
      camStream = null;
    }
    el.webcamVideo.srcObject = null;
  }

  function snapWebcam() {
    const video = el.webcamVideo;
    if (!video.videoWidth) return;
    const cap = document.createElement("canvas");
    cap.width = video.videoWidth;
    cap.height = video.videoHeight;
    const cctx = cap.getContext("2d");
    // Mirror horizontally to match the preview
    cctx.translate(cap.width, 0);
    cctx.scale(-1, 1);
    cctx.drawImage(video, 0, 0, cap.width, cap.height);
    const dataUrl = cap.toDataURL("image/jpeg", 0.92);
    closeWebcam();
    // Switch to full-frame if room background is dark, or keep current setting
    loadUserDataUrl(dataUrl);
  }

  el.btnWebcam.addEventListener("click", openWebcam);
  el.btnCamClose.addEventListener("click", closeWebcam);
  el.btnCamSnap.addEventListener("click", snapWebcam);
  el.btnCamTimer.addEventListener("click", () => {
    clearInterval(countdownTimer);
    let left = 3;
    el.camCountdown.textContent = String(left);
    el.camCountdown.hidden = false;
    countdownTimer = setInterval(() => {
      left--;
      if (left <= 0) {
        clearInterval(countdownTimer);
        el.camCountdown.hidden = true;
        snapWebcam();
      } else {
        el.camCountdown.textContent = String(left);
      }
    }, 1000);
  });

  // ---------- Calibration ----------
  function updateCalibUI(stepIdx, finished) {
    if (finished) {
      el.calibBar.hidden = true;
      el.btnCalibrate.classList.remove("active");
      showToast("Eyes & face calibrated! Blinking and gaze tracking are active.", 4000);
      return;
    }
    el.calibBar.hidden = false;
    el.btnCalibrate.classList.add("active");
    el.calibInstruction.textContent = CALIB_TEXT[stepIdx] || CALIB_TEXT[0];
    el.calibSteps.forEach((node, i) => {
      node.classList.toggle("done", i < stepIdx);
      node.classList.toggle("current", i === stepIdx);
    });
  }

  function startCalibrationUI() {
    showToast("");
    engine.startCalibration(updateCalibUI);
  }

  function cancelCalibrationUI() {
    engine.cancelCalibration();
    el.calibBar.hidden = true;
    el.btnCalibrate.classList.remove("active");
  }

  el.btnCalibrate.addEventListener("click", startCalibrationUI);
  el.btnCalibCancel.addEventListener("click", cancelCalibrationUI);

  // ---------- Controls Wiring ----------
  el.btnTogglePanel.addEventListener("click", () => {
    el.panel.classList.toggle("collapsed");
  });

  function setZen(enable) {
    zenMode = enable;
    el.topbar.classList.toggle("ui-hidden", zenMode);
    el.panel.classList.toggle("collapsed", zenMode);
    el.btnExitZen.hidden = !zenMode;
  }

  el.btnZen.addEventListener("click", () => setZen(true));
  el.btnExitZen.addEventListener("click", () => setZen(false));

  el.themeChips.addEventListener("click", (e) => {
    const btn = e.target.closest(".chip");
    if (!btn) return;
    const theme = btn.dataset.theme;
    setActiveChip(el.themeChips, "theme", theme);
    engine.setConfig({ theme }, false);
  });

  el.rampChips.addEventListener("click", (e) => {
    const btn = e.target.closest(".chip");
    if (!btn) return;
    const rampKey = btn.dataset.ramp;
    setActiveChip(el.rampChips, "ramp", rampKey);
    el.customRampWrap.hidden = rampKey !== "custom";
    engine.setConfig({ rampKey }, false);
    if (rampKey === "custom") el.inCustomChars.focus();
  });

  el.inCustomChars.addEventListener("input", () => {
    engine.setConfig({ customChars: el.inCustomChars.value || "0123456789" }, false);
  });

  el.customModeChips.addEventListener("click", (e) => {
    const btn = e.target.closest(".chip");
    if (!btn) return;
    const customMode = btn.dataset.cmode;
    setActiveChip(el.customModeChips, "cmode", customMode);
    engine.setConfig({ customMode }, false);
  });

  el.bgChips.addEventListener("click", (e) => {
    const btn = e.target.closest(".chip");
    if (!btn) return;
    const bgMode = btn.dataset.bg;
    setActiveChip(el.bgChips, "bg", bgMode);
    engine.setConfig({ bgMode }, true);
    syncSlidersToConfig();
  });

  el.slBgThresh.addEventListener("input", () => {
    const v = Number(el.slBgThresh.value) / 100;
    el.valBgThresh.textContent = `${el.slBgThresh.value}%`;
    engine.setConfig({ bgThreshold: v }, true);
  });

  el.slSize.addEventListener("input", () => {
    const v = Number(el.slSize.value);
    el.valSize.textContent = `${v}px`;
    engine.setConfig({ charSize: v }, true);
  });

  el.slGlow.addEventListener("input", () => {
    const v = Number(el.slGlow.value) / 100;
    el.valGlow.textContent = `${el.slGlow.value}%`;
    engine.setConfig({ bloomAlpha: v }, false);
  });

  el.slWind.addEventListener("input", () => {
    const v = Number(el.slWind.value);
    el.valWind.textContent = `${v.toFixed(1)}×`;
    engine.setConfig({ windStrength: v }, false);
  });

  el.slContrast.addEventListener("input", () => {
    const v = Number(el.slContrast.value);
    el.valContrast.textContent = v.toFixed(1);
    engine.setConfig({ contrast: v }, true);
  });

  // ---------- Actions & Exports ----------
  el.btnReplay.addEventListener("click", () => engine.replay());

  el.btnDebug.addEventListener("click", () => {
    const active = engine.toggleDebug();
    el.btnDebug.classList.toggle("active", active);
  });

  function triggerDownload(href, filename, revokeAfterMs = 0) {
    const a = document.createElement("a");
    a.download = filename;
    a.href = href;
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (revokeAfterMs > 0) setTimeout(() => URL.revokeObjectURL(href), revokeAfterMs);
  }

  function savePng() {
    triggerDownload(engine.capturePngDataUrl(), "living-ascii-portrait.png");
    showToast("Downloaded PNG picture!");
  }

  function saveTransparentPng() {
    triggerDownload(engine.captureTransparentPngDataUrl(), "living-ascii-portrait-transparent.png");
    showToast("Downloaded transparent 2× HD PNG!");
  }

  function saveAsciiTxt() {
    const text = engine.exportAsciiText();
    if (!text) {
      showToast("Portrait is still loading.");
      return;
    }
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    triggerDownload(url, "living-ascii-portrait.txt", 5000);
    showToast("Downloaded ASCII text (.txt)!");
  }

  el.btnSavePng.addEventListener("click", savePng);
  el.btnSaveTransparent.addEventListener("click", saveTransparentPng);
  el.btnSaveTxt.addEventListener("click", saveAsciiTxt);

  function recordClip() {
    if (isRecording) return;
    const canvas = engine.getCanvas();
    if (!canvas.captureStream || typeof MediaRecorder === "undefined") {
      showToast("Video recording is not supported in this browser.");
      return;
    }
    const mimeTypes = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
    const mimeType = mimeTypes.find((m) => MediaRecorder.isTypeSupported(m)) || "";
    const stream = canvas.captureStream(30);
    const chunks = [];
    let recorder;
    try {
      recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    } catch {
      showToast("Could not initialize video recorder.");
      return;
    }

    isRecording = true;
    el.btnRecord.classList.add("recording");
    el.btnRecord.textContent = "Recording…";
    showToast("Recording 5-second animated clip…", 5200);

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };
    recorder.onstop = () => {
      isRecording = false;
      el.btnRecord.classList.remove("recording");
      el.btnRecord.textContent = "Record 5s";
      const blob = new Blob(chunks, { type: mimeType || "video/webm" });
      const url = URL.createObjectURL(blob);
      triggerDownload(url, "living-ascii-portrait.webm", 5000);
      showToast("Downloaded 5-second WebM video!");
    };

    recorder.start();
    setTimeout(() => {
      if (recorder.state === "recording") recorder.stop();
    }, 5000);
  }
  el.btnRecord.addEventListener("click", recordClip);

  function downloadStandaloneHtml() {
    const state = engine.getState();
    const bootstrapSource = window.AsciiEngineBootstrap.toString().replace(/<\/script/gi, "<\\/script");
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>My Living ASCII Portrait</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { height: 100%; overflow: hidden; background: #050506; user-select: none; }
    body[data-theme="paper"] { background: #f2f2f2; }
    #portrait { position: fixed; inset: 0; display: block; cursor: crosshair; touch-action: none; }
  </style>
</head>
<body>
  <canvas id="portrait" aria-label="Animated ASCII portrait"></canvas>
  <script>
    (${bootstrapSource})();
    window.AsciiStudioEngine.setConfig(${JSON.stringify(state.config)}, false);
    window.AsciiStudioEngine.loadImage(${JSON.stringify(state.src)}, ${JSON.stringify(state.settings)});
    window.addEventListener("keydown", function(e) {
      var k = e.key.toLowerCase();
      if (k === "r") window.AsciiStudioEngine.replay();
      if (k === "t") {
        var cur = window.AsciiStudioEngine.getConfig().theme;
        window.AsciiStudioEngine.setConfig({ theme: cur === "dark" ? "paper" : "dark" }, false);
      }
      if (k === "s") {
        var a = document.createElement("a");
        a.download = "ascii-portrait.png";
        a.href = window.AsciiStudioEngine.capturePngDataUrl();
        a.click();
      }
    });
  </script>
</body>
</html>`;
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    triggerDownload(url, "my-living-ascii-portrait.html", 5000);
    showToast("Downloaded standalone HTML! Double-click it anywhere to run.");
  }
  el.btnExportHtml.addEventListener("click", downloadStandaloneHtml);

  // ---------- Top Bar Download Dropdown ----------
  function setDownloadMenu(open) {
    el.downloadMenu.hidden = !open;
    el.btnDownloadMenu.setAttribute("aria-expanded", String(open));
  }

  el.btnDownloadMenu.addEventListener("click", (e) => {
    e.stopPropagation();
    setDownloadMenu(el.downloadMenu.hidden);
  });

  el.downloadMenu.addEventListener("click", (e) => {
    const item = e.target.closest(".menu-item");
    if (!item) return;
    setDownloadMenu(false);
    const kind = item.dataset.export;
    if (kind === "png") savePng();
    else if (kind === "png-transparent") saveTransparentPng();
    else if (kind === "txt") saveAsciiTxt();
    else if (kind === "webm") recordClip();
    else if (kind === "html") downloadStandaloneHtml();
  });

  document.addEventListener("click", (e) => {
    if (!el.downloadMenu.hidden && !e.target.closest(".dropdown-wrap")) {
      setDownloadMenu(false);
    }
  });

  // ---------- Keyboard Shortcuts ----------
  const THEME_ORDER = ["dark", "paper", "matrix", "amber", "cyber", "editorial"];
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    const k = e.key.toLowerCase();
    if (k === "escape") {
      setDownloadMenu(false);
      if (!el.webcamModal.hidden) closeWebcam();
      else cancelCalibrationUI();
      return;
    }
    if (!el.webcamModal.hidden) return;
    if (k === "c") startCalibrationUI();
    else if (k === "r") engine.replay();
    else if (k === "d") {
      const active = engine.toggleDebug();
      el.btnDebug.classList.toggle("active", active);
    } else if (k === "s") savePng();
    else if (k === "h") setZen(!zenMode);
    else if (k === "t") {
      const cur = engine.getConfig().theme;
      const next = THEME_ORDER[(THEME_ORDER.indexOf(cur) + 1) % THEME_ORDER.length];
      setActiveChip(el.themeChips, "theme", next);
      engine.setConfig({ theme: next }, false);
    }
  });

  // ---------- Boot ----------
  renderSamples();
  syncSlidersToConfig();
  if (samples[0]) {
    engine.loadImage(samples[0].src, samples[0].settings);
  }
})();
