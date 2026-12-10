
"use strict";

// 1. Configuration

const CONFIG = {
    canvas: {
        width: 1080,
        height: 1920,
        background: "#00FF00",
        trackColor: "#FFFFFF",
        progressColor: "#FFD400",
        textColor: "#FFFFFF",
        lineWidth: 28,
        radius: 390,
        fontFamily: "Arial, sans-serif"
    },

    timer: {
        defaultTarget: 238.5,
        defaultDuration: 180000,
        decimalPlaces: 1
    },

    recording: {
        frameRate: 30,
        mimeTypes: [
            "video/webm;codecs=vp9",
            "video/webm;codecs=vp8",
            "video/webm",
            "video/mp4"
        ]
    },

    animation: {
        entranceDuration: 300,
        notificationDuration: 3000
    }
};


// 2. Application State

const state = {
    theme: "light",

    timer: {
        status: "ready",
        targetKcal: CONFIG.timer.defaultTarget,
        duration: CONFIG.timer.defaultDuration,
        elapsed: 0,
        startedAt: null,
        animationFrame: null
    },

    recording: {
        status: "idle",
        mediaRecorder: null,
        stream: null,
        chunks: [],
        blob: null,
        downloadUrl: null,
        mimeType: ""
    }
};

const elements = {};


// 3. Timer Engine

function startTimer() {
    if (state.timer.status === "running") return;

    if (state.timer.status === "completed") {
        resetTimer();
    }

    if (state.timer.duration <= 0 || state.timer.targetKcal <= 0) {
        showNotification("Masukkan target KCAL dan durasi yang valid.");
        return;
    }

    state.timer.startedAt = performance.now();
    state.timer.status = "running";

    startRecording();
    updateUI();
    timerLoop();
}

function pauseTimer() {
    if (state.timer.status !== "running") return;

    updateElapsedTime();

    state.timer.status = "paused";
    state.timer.startedAt = null;

    cancelAnimationFrame(state.timer.animationFrame);
    pauseRecording();

    drawCanvas();
    updateUI();
}

function resumeTimer() {
    if (state.timer.status !== "paused") return;

    state.timer.startedAt = performance.now();
    state.timer.status = "running";

    resumeRecording();
    updateUI();
    timerLoop();
}

function resetTimer() {
    cancelAnimationFrame(state.timer.animationFrame);

    state.timer.status = "ready";
    state.timer.elapsed = 0;
    state.timer.startedAt = null;

    stopRecording();
    drawCanvas();
    updateUI();
}

function updateElapsedTime() {
    if (state.timer.startedAt === null) return;

    const currentTime = performance.now();

    state.timer.elapsed += currentTime - state.timer.startedAt;
    state.timer.startedAt = currentTime;

    state.timer.elapsed = Math.min(
        state.timer.elapsed,
        state.timer.duration
    );
}

function timerLoop() {
    if (state.timer.status !== "running") return;

    updateElapsedTime();

    if (state.timer.elapsed >= state.timer.duration) {
        completeTimer();
        return;
    }

    drawCanvas();
    updateUI();

    state.timer.animationFrame = requestAnimationFrame(timerLoop);
}

function completeTimer() {
    state.timer.elapsed = state.timer.duration;
    state.timer.startedAt = null;
    state.timer.status = "completed";

    cancelAnimationFrame(state.timer.animationFrame);

    drawCanvas();
    stopRecording();
    updateUI();

    showNotification("Timer selesai! Target KCAL berhasil dicapai.");
}


// 4. KCAL Calculation

function calculateKcal() {
    const progress = Math.min(
        state.timer.elapsed / state.timer.duration,
        1
    );

    if (state.timer.status === "completed") {
        return state.timer.targetKcal;
    }

    return state.timer.targetKcal * progress;
}

function getFormattedKcal() {
    const value = calculateKcal();

    return new Intl.NumberFormat("id-ID", {
        minimumFractionDigits: CONFIG.timer.decimalPlaces,
        maximumFractionDigits: CONFIG.timer.decimalPlaces
    }).format(value);
}

function updateTargetKcal(value) {
    const target = Number(value);

    if (!Number.isFinite(target) || target <= 0) {
        showNotification("Target KCAL harus lebih besar dari 0.");
        return false;
    }

    if (state.timer.status === "running" ||
        state.timer.status === "paused") {
        showNotification("Reset timer sebelum mengubah target.");
        return false;
    }

    state.timer.targetKcal = target;
    drawCanvas();
    updateUI();

    return true;
}

function updateDuration(minutes) {
    const duration = Number(minutes);

    if (!Number.isFinite(duration) || duration <= 0) {
        showNotification("Durasi harus lebih besar dari 0.");
        return false;
    }

    if (state.timer.status === "running" ||
        state.timer.status === "paused") {
        showNotification("Reset timer sebelum mengubah durasi.");
        return false;
    }

    state.timer.duration = duration * 60000;
    drawCanvas();
    updateUI();

    return true;
}

function getProgress() {
    return Math.min(
        state.timer.elapsed / state.timer.duration,
        1
    );
}


// 5. Canvas Renderer

function initializeCanvas() {
    if (!elements.canvas) return;

    elements.canvas.width = CONFIG.canvas.width;
    elements.canvas.height = CONFIG.canvas.height;

    drawCanvas();
}

function drawCanvas() {
    if (!elements.canvas || !elements.ctx) return;

    const canvas = elements.canvas;
    const ctx = elements.ctx;

    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;

    const radius = CONFIG.canvas.radius;
    const lineWidth = CONFIG.canvas.lineWidth;

    const progress = getProgress();

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = CONFIG.canvas.background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Background circle

    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.strokeStyle = CONFIG.canvas.trackColor;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = "round";
    ctx.stroke();

    // Progress circle

    if (progress > 0) {
        const startAngle = -Math.PI / 2;
        const endAngle = startAngle + (Math.PI * 2 * progress);

        ctx.beginPath();
        ctx.arc(
            centerX,
            centerY,
            radius,
            startAngle,
            endAngle
        );

        ctx.strokeStyle = CONFIG.canvas.progressColor;
        ctx.lineWidth = lineWidth;
        ctx.lineCap = "round";
        ctx.stroke();
    }

    // KCAL number

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = CONFIG.canvas.textColor;
    ctx.font = `bold 150px ${CONFIG.canvas.fontFamily}`;

    ctx.fillText(
        getFormattedKcal(),
        centerX,
        centerY - 25
    );

    // KCAL label

    ctx.font = `bold 62px ${CONFIG.canvas.fontFamily}`;

    ctx.fillText(
        "KCAL",
        centerX,
        centerY + 100
    );
}


// 6. Animation Engine

function animateEntrance() {
    const items = document.querySelectorAll("[data-animate]");

    items.forEach((item, index) => {
        item.style.opacity = "0";
        item.style.transform = "translateY(18px)";

        item.style.transition = `
            opacity ${CONFIG.animation.entranceDuration}ms ease,
            transform ${CONFIG.animation.entranceDuration}ms ease
        `;

        setTimeout(() => {
            item.style.opacity = "1";
            item.style.transform = "translateY(0)";
        }, index * 100 + 50);
    });
}

function animateButton(button) {
    if (!button) return;

    button.classList.remove("button-active");

    void button.offsetWidth;

    button.classList.add("button-active");

    setTimeout(() => {
        button.classList.remove("button-active");
    }, 200);
}


// 7. Recording Engine

function getSupportedMimeType() {
    if (typeof MediaRecorder === "undefined") return "";

    return CONFIG.recording.mimeTypes.find(type =>
        MediaRecorder.isTypeSupported(type)
    ) || "";
}

function startRecording() {
    if (!elements.canvas) return;

    if (typeof MediaRecorder === "undefined" ||
        !elements.canvas.captureStream) {
        showNotification("Browser tidak mendukung perekaman video.");
        return;
    }

    if (state.recording.mediaRecorder &&
        state.recording.mediaRecorder.state !== "inactive") {
        return;
    }

    try {
        const stream = elements.canvas.captureStream(
            CONFIG.recording.frameRate
        );

        const mimeType = getSupportedMimeType();

        const options = mimeType ? { mimeType } : {};

        const recorder = new MediaRecorder(stream, options);

        state.recording.stream = stream;
        state.recording.mediaRecorder = recorder;
        state.recording.chunks = [];
        state.recording.mimeType = recorder.mimeType || mimeType;

        state.recording.status = "recording";

        recorder.ondataavailable = event => {
            if (event.data && event.data.size > 0) {
                state.recording.chunks.push(event.data);
            }
        };

        recorder.onstop = handleRecordingComplete;

        recorder.onerror = () => {
            state.recording.status = "idle";
            showNotification("Terjadi kesalahan saat merekam video.");
            updateUI();
        };

        recorder.start(1000);

        updateUI();

    } catch (error) {
        state.recording.status = "idle";

        showNotification("Perekaman gagal dimulai.");
        console.error("Recording error:", error);

        updateUI();
    }
}

function pauseRecording() {
    const recorder = state.recording.mediaRecorder;

    if (!recorder || recorder.state !== "recording") return;

    if (typeof recorder.pause === "function") {
        recorder.pause();
        state.recording.status = "paused";
    }

    updateUI();
}

function resumeRecording() {
    const recorder = state.recording.mediaRecorder;

    if (!recorder || recorder.state !== "paused") return;

    if (typeof recorder.resume === "function") {
        recorder.resume();
        state.recording.status = "recording";
    }

    updateUI();
}

function stopRecording() {
    const recorder = state.recording.mediaRecorder;

    if (!recorder || recorder.state === "inactive") {
        return;
    }

    try {
        recorder.stop();
    } catch (error) {
        console.error("Unable to stop recording:", error);
    }

    if (state.recording.stream) {
        state.recording.stream.getTracks().forEach(track => {
            track.stop();
        });
    }
}

function handleRecordingComplete() {
    const mimeType = state.recording.mimeType || "video/webm";

    const blob = new Blob(state.recording.chunks, {
        type: mimeType
    });

    if (blob.size > 0) {
        state.recording.blob = blob;
        state.recording.status = "ready";

        showNotification("Video selesai dan siap diunduh.");
    } else {
        state.recording.status = "idle";
    }

    if (state.recording.stream) {
        state.recording.stream.getTracks().forEach(track => {
            track.stop();
        });

        state.recording.stream = null;
    }

    updateUI();
}

function downloadRecording() {
    const blob = state.recording.blob;

    if (!blob || blob.size === 0) {
        showNotification("Belum ada video yang bisa diunduh.");
        return;
    }

    if (state.recording.downloadUrl) {
        URL.revokeObjectURL(state.recording.downloadUrl);
    }

    const extension = blob.type.includes("mp4") ? "mp4" : "webm";

    const filename = `kcal-timer-${Date.now()}.${extension}`;

    state.recording.downloadUrl = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = state.recording.downloadUrl;
    link.download = filename;

    document.body.appendChild(link);
    link.click();
    link.remove();

    showNotification("Video berhasil disiapkan untuk diunduh.");
}


// 8. UI Controller

function cacheElements() {
    elements.canvas = document.getElementById("kcalCanvas");

    elements.targetInput = document.getElementById("targetKcal");
    elements.durationInput = document.getElementById("durationMinutes");

    elements.startBtn = document.getElementById("startBtn");
    elements.pauseBtn = document.getElementById("pauseBtn");
    elements.resumeBtn = document.getElementById("resumeBtn");
    elements.resetBtn = document.getElementById("resetBtn");

    elements.stopRecordingBtn = document.getElementById("stopRecordingBtn");
    elements.downloadBtn = document.getElementById("downloadBtn");

    elements.themeToggle = document.getElementById("themeToggle");

    elements.statusLabel = document.getElementById("timerStatus");
    elements.recordingStatus = document.getElementById("recordingStatus");
    elements.kcalDisplay = document.getElementById("kcalDisplay");

    elements.notification = document.getElementById("notification");

    elements.ctx = elements.canvas
        ? elements.canvas.getContext("2d")
        : null;
}

function updateUI() {
    const timerStatus = state.timer.status;
    const recordingStatus = state.recording.status;

    if (elements.statusLabel) {
        const labels = {
            ready: "READY",
            running: "RUNNING",
            paused: "PAUSED",
            completed: "COMPLETED"
        };

        elements.statusLabel.textContent = labels[timerStatus];
    }

    if (elements.recordingStatus) {
        const labels = {
            idle: "NOT RECORDING",
            recording: "RECORDING",
            paused: "RECORDING PAUSED",
            ready: "RECORDING COMPLETE"
        };

        elements.recordingStatus.textContent =
            labels[recordingStatus] || "NOT RECORDING";
    }

    if (elements.kcalDisplay) {
        elements.kcalDisplay.textContent = getFormattedKcal();
    }

    if (elements.startBtn) {
        elements.startBtn.disabled =
            timerStatus === "running" ||
            timerStatus === "paused";
    }

    if (elements.pauseBtn) {
        elements.pauseBtn.disabled = timerStatus !== "running";
    }

    if (elements.resumeBtn) {
        elements.resumeBtn.disabled = timerStatus !== "paused";
    }

    if (elements.resetBtn) {
        elements.resetBtn.disabled = timerStatus === "ready";
    }

    if (elements.stopRecordingBtn) {
        elements.stopRecordingBtn.disabled =
            !["recording", "paused"].includes(recordingStatus);
    }

    if (elements.downloadBtn) {
        elements.downloadBtn.disabled = !state.recording.blob;
    }

    if (elements.targetInput) {
        elements.targetInput.disabled =
            timerStatus === "running" ||
            timerStatus === "paused";
    }

    if (elements.durationInput) {
        elements.durationInput.disabled =
            timerStatus === "running" ||
            timerStatus === "paused";
    }
}

function setTheme(theme) {
    if (!["light", "dark"].includes(theme)) return;

    state.theme = theme;

    document.documentElement.dataset.theme = theme;

    if (elements.themeToggle) {
        elements.themeToggle.setAttribute(
            "aria-pressed",
            String(theme === "dark")
        );
    }
}

function toggleTheme() {
    const newTheme = state.theme === "light" ? "dark" : "light";

    setTheme(newTheme);
}

function showNotification(message) {
    if (!elements.notification) {
        console.info(message);
        return;
    }

    elements.notification.textContent = message;
    elements.notification.classList.add("show");

    clearTimeout(elements.notification.timeout);

    elements.notification.timeout = setTimeout(() => {
        elements.notification.classList.remove("show");
    }, CONFIG.animation.notificationDuration);
}

function bindEvents() {
    if (elements.startBtn) {
        elements.startBtn.addEventListener("click", () => {
            animateButton(elements.startBtn);
            startTimer();
        });
    }

    if (elements.pauseBtn) {
        elements.pauseBtn.addEventListener("click", () => {
            animateButton(elements.pauseBtn);
            pauseTimer();
        });
    }

    if (elements.resumeBtn) {
        elements.resumeBtn.addEventListener("click", () => {
            animateButton(elements.resumeBtn);
            resumeTimer();
        });
    }

    if (elements.resetBtn) {
        elements.resetBtn.addEventListener("click", () => {
            animateButton(elements.resetBtn);
            resetTimer();
        });
    }

    if (elements.stopRecordingBtn) {
        elements.stopRecordingBtn.addEventListener("click", () => {
            stopRecording();
        });
    }

    if (elements.downloadBtn) {
        elements.downloadBtn.addEventListener("click", downloadRecording);
    }

    if (elements.themeToggle) {
        elements.themeToggle.addEventListener("click", toggleTheme);
    }

    if (elements.targetInput) {
        elements.targetInput.addEventListener("change", event => {
            updateTargetKcal(event.target.value);
        });
    }

    if (elements.durationInput) {
        elements.durationInput.addEventListener("change", event => {
            updateDuration(event.target.value);
        });
    }
}


// 9. Initialization

function initializeApp() {
    cacheElements();

    if (!elements.canvas || !elements.ctx) {
        console.error("Canvas element #kcalCanvas was not found.");
        return;
    }

    initializeCanvas();
    bindEvents();
    setTheme("light");
    updateUI();
    animateEntrance();

    console.log("KCAL Timer initialized.");
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeApp);
} else {
    initializeApp();
}
