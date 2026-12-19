const $ = (id) => document.getElementById(id);

const chatFeed = $("chatFeed");
const composer = $("composer");
const promptInput = $("prompt");
const charCount = $("charCount");
const sendBtn = $("sendBtn");
const sendBtnText = $("sendBtnText");
const suggestions = $("suggestions");

const stageBody = $("stageBody");
const tabCode = $("tabCode");
const tabSplit = $("tabSplit");
const tabPreview = $("tabPreview");
const refreshBtn = $("refreshBtn");
const downloadZipBtn = $("downloadZipBtn");

const fileChips = $("fileChips");
const codePath = $("codePath");
const codeView = $("codeView");
const copyBtn = $("copyBtn");
const downloadFileBtn = $("downloadFileBtn");
const previewFrame = $("previewFrame");
const previewUrl = $("previewUrl");
const openPreviewBtn = $("openPreviewBtn");
const toast = $("toast");

let pollTimer = null;
let busy = false;
let knownFiles = [];
let selectedFile = null;
let fileCache = new Map();

function showToast(message) {
  toast.textContent = message;
  toast.classList.remove("hidden");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.add("hidden"), 2200);
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function setBusy(value) {
  busy = value;
  sendBtn.disabled = value;
  sendBtnText.textContent = value ? "Working..." : "Generate";
}

function scrollChat() {
  chatFeed.scrollTop = chatFeed.scrollHeight;
}

function addUserMessage(text) {
  const el = document.createElement("div");
  el.className = "msg user";
  el.innerHTML = `
    <div class="avatar" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" />
      </svg>
    </div>
    <div class="bubble"><p>${escapeHtml(text)}</p></div>`;
  chatFeed.appendChild(el);
  scrollChat();
}

function addAssistantMessage(initialStatus) {
  const el = document.createElement("div");
  el.className = "msg assistant";
  el.innerHTML = `
    <div class="avatar" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 3v3M12 18v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M3 12h3M18 12h3M4.9 19.1 7 17M17 7l2.1-2.1" />
      </svg>
    </div>
    <div class="bubble">
      <div class="msg-status"><span class="spinner"></span><span class="status-text">${escapeHtml(initialStatus)}</span></div>
    </div>`;
  chatFeed.appendChild(el);
  scrollChat();

  const bubble = el.querySelector(".bubble");
  return {
    setStatus(text) {
      bubble.innerHTML = `<div class="msg-status"><span class="spinner"></span><span class="status-text">${escapeHtml(text)}</span></div>`;
      scrollChat();
    },
    setDone(title, files) {
      const tags = files.map((f) => `<span class="file-tag">${escapeHtml(f)}</span>`).join("");
      bubble.innerHTML = `
        <p>${escapeHtml(title)}</p>
        <p>Your project is ready. Open the files on the right, check the live preview, and download what you need.</p>
        <div class="files-done">${tags}</div>`;
      scrollChat();
    },
    setError(text) {
      bubble.classList.add("error");
      bubble.innerHTML = `
        <p>Sorry, the build did not finish.</p>
        <p class="err-text">${escapeHtml(text)}</p>`;
      scrollChat();
    },
  };
}

/* ---------- Files & code ---------- */

function fileColor(name) {
  const ext = name.split(".").pop().toLowerCase();
  if (ext === "html" || ext === "htm") return "#fb923c";
  if (ext === "css") return "#38bdf8";
  if (["js", "jsx", "ts", "tsx"].includes(ext)) return "#facc15";
  if (ext === "py") return "#4ade80";
  return "#94a3b8";
}

function fileIcon(name) {
  return `<svg viewBox="0 0 24 24" width="13" height="15" fill="none" stroke="${fileColor(name)}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" />
  </svg>`;
}

function renderFileChips(files) {
  knownFiles = files;
  downloadZipBtn.disabled = files.length === 0;

  if (!files.length) {
    fileChips.innerHTML = `<span class="empty-chip">No files yet</span>`;
    return;
  }

  fileChips.innerHTML = files
    .map(
      (file) => `
      <button type="button" role="tab" class="file-chip ${file === selectedFile ? "active" : ""}" data-file="${escapeHtml(file)}" title="${escapeHtml(file)}">
        ${fileIcon(file)}<span>${escapeHtml(file)}</span>
      </button>`
    )
    .join("");
}

async function fetchFileContent(path) {
  const res = await fetch(`/api/files/${path.split("/").map(encodeURIComponent).join("/")}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.detail || `Could not load ${path}`);
  fileCache.set(path, data.content);
  return data.content;
}

async function openFile(path) {
  selectedFile = path;
  renderFileChips(knownFiles);
  codePath.textContent = path;
  downloadFileBtn.disabled = false;

  try {
    const content = await fetchFileContent(path);
    if (selectedFile !== path) return;
    codeView.textContent = content;
    previewUrl.textContent = `/preview/${path}`;
  } catch (e) {
    codeView.textContent = `Error: ${e.message}`;
  }
}

function pickDefaultFile(files) {
  return files.find((f) => /^index\.html?$/i.test(f)) || files.find((f) => /\.html?$/i.test(f)) || files[0] || null;
}

async function loadFiles(autoSelect = true) {
  try {
    const res = await fetch("/api/files");
    if (!res.ok) return knownFiles;
    const files = await res.json();

    // Clear cached content when files change, so new writes show up.
    if (JSON.stringify(files) !== JSON.stringify(knownFiles)) {
      fileCache.clear();
    }
    renderFileChips(files);

    if (autoSelect) {
      if (!selectedFile || !files.includes(selectedFile)) {
        const next = pickDefaultFile(files);
        if (next) await openFile(next);
      } else if (fileCache.has(selectedFile)) {
        await openFile(selectedFile);
      }
    }
    return files;
  } catch {
    return knownFiles;
  }
}

function setView(view) {
  if (window.innerWidth <= 1000 && view === "split") view = "preview";
  stageBody.dataset.view = view;
  [tabCode, tabSplit, tabPreview].forEach((tab) => {
    const active = tab.dataset.view === view;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  try {
    localStorage.setItem("codecraft_view", view);
  } catch {
    // Storage can be blocked; ignore.
  }
}

function reloadPreview(bustCache = true) {
  previewFrame.src = bustCache ? `/preview/?t=${Date.now()}` : "/preview/";
}

/* ---------- Job polling ---------- */

function statusFor(job) {
  if (job.status === "queued") return "Starting the agent...";
  if (job.status === "running") {
    const count = Array.isArray(job.files) ? job.files.length : 0;
    return count
      ? `Writing your project... ${count} file${count === 1 ? "" : "s"} ready`
      : "Planning your project...";
  }
  return "Almost done...";
}

function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

async function pollJob(jobId, assistantMsg) {
  try {
    const res = await fetch(`/api/jobs/${jobId}`);
    if (res.status === 404) {
      stopPolling();
      setBusy(false);
      assistantMsg.setError("The job was lost. Please try again.");
      return;
    }
    if (!res.ok) return;

    const job = await res.json();

    if (job.status === "done") {
      stopPolling();
      const files = await loadFiles(true);
      assistantMsg.setDone(`Done! I built "${job.name || job.prompt}" with ${files.length} file${files.length === 1 ? "" : "s"}.`, files);
      reloadPreview();
      setBusy(false);
      showToast("Project ready.");
      return;
    }

    if (job.status === "failed") {
      stopPolling();
      setBusy(false);
      assistantMsg.setError(job.error || "Unknown error.");
      return;
    }

    assistantMsg.setStatus(statusFor(job));

    if (Array.isArray(job.files)) {
      const changed = JSON.stringify(job.files) !== JSON.stringify(knownFiles);
      if (changed) {
        fileCache.clear();
        renderFileChips(job.files);
        if (selectedFile && job.files.includes(selectedFile)) {
          openFile(selectedFile);
        } else {
          const next = pickDefaultFile(job.files);
          if (next) openFile(next);
        }
        reloadPreview();
      }
    }
  } catch {
    // Network hiccup: keep polling.
  }
}

function startPolling(jobId, assistantMsg) {
  stopPolling();
  pollTimer = setInterval(() => pollJob(jobId, assistantMsg), 2000);
  pollJob(jobId, assistantMsg);
}

/* ---------- Generate ---------- */

async function submitPrompt(text) {
  const prompt = text.trim();
  if (prompt.length < 5) {
    showToast("Write at least 5 characters.");
    return;
  }
  if (busy) return;

  setBusy(true);
  addUserMessage(prompt);
  promptInput.value = "";
  updateCharCount();
  autoGrow();

  const assistantMsg = addAssistantMessage("Sending your request...");

  try {
    const res = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt, recursion_limit: 100 }),
    });
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      setBusy(false);
      assistantMsg.setError(data.detail || `Request failed (${res.status}).`);
      return;
    }

    assistantMsg.setStatus("Starting the agent...");
    startPolling(data.job_id, assistantMsg);
  } catch {
    setBusy(false);
    assistantMsg.setError("Cannot reach the server. Check that it is running, then try again.");
  }
}

/* ---------- Downloads ---------- */

const MIME = {
  html: "text/html",
  htm: "text/html",
  css: "text/css",
  js: "text/javascript",
  json: "application/json",
  md: "text/markdown",
  py: "text/x-python",
  txt: "text/plain",
  svg: "image/svg+xml",
};

function mimeFor(name) {
  const ext = name.split(".").pop().toLowerCase();
  return MIME[ext] || "application/octet-stream";
}

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function downloadFile() {
  if (!selectedFile) return;
  try {
    const content = await fetchFileContent(selectedFile);
    const name = selectedFile.split("/").pop();
    saveBlob(new Blob([content], { type: mimeFor(selectedFile) }), name);
    showToast(`Downloaded ${name}`);
  } catch (e) {
    showToast(`Download failed: ${e.message}`);
  }
}

/* Minimal ZIP builder (store only, no compression). */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(date) {
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
  const day = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  return { time, day };
}

function buildZip(entries) {
  const encoder = new TextEncoder();
  const { time, day } = dosDateTime(new Date());
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const { name, data } of entries) {
    const nameBytes = encoder.encode(name);
    const bytes = encoder.encode(data);
    const crc = crc32(bytes);

    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true); // UTF-8 file names
    local.setUint16(8, 0, true); // store
    local.setUint16(10, time, true);
    local.setUint16(12, day, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, bytes.length, true);
    local.setUint32(22, bytes.length, true);
    local.setUint16(26, nameBytes.length, true);
    local.setUint16(28, 0, true);

    localParts.push(new Uint8Array(local.buffer), nameBytes, bytes);

    const central = new DataView(new ArrayBuffer(46));
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(4, 20, true);
    central.setUint16(6, 20, true);
    central.setUint16(8, 0x0800, true);
    central.setUint16(10, 0, true);
    central.setUint16(12, time, true);
    central.setUint16(14, day, true);
    central.setUint32(16, crc, true);
    central.setUint32(20, bytes.length, true);
    central.setUint32(24, bytes.length, true);
    central.setUint16(28, nameBytes.length, true);
    central.setUint16(30, 0, true);
    central.setUint16(32, 0, true);
    central.setUint16(34, 0, true);
    central.setUint16(36, 0, true);
    central.setUint32(38, 0, true);
    central.setUint32(42, offset, true);

    centralParts.push(new Uint8Array(central.buffer), nameBytes);
    offset += 30 + nameBytes.length + bytes.length;
  }

  const centralSize = centralParts.reduce((sum, p) => sum + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(4, 0, true);
  end.setUint16(6, 0, true);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);
  end.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, new Uint8Array(end.buffer)], {
    type: "application/zip",
  });
}

async function downloadZip() {
  if (!knownFiles.length) return;
  downloadZipBtn.disabled = true;
  try {
    const entries = [];
    for (const file of knownFiles) {
      entries.push({ name: file, data: await fetchFileContent(file) });
    }
    saveBlob(buildZip(entries), "codecraft-project.zip");
    showToast("Downloaded project ZIP.");
  } catch (e) {
    showToast(`ZIP failed: ${e.message}`);
  } finally {
    downloadZipBtn.disabled = knownFiles.length === 0;
  }
}

/* ---------- Events ---------- */

function updateCharCount() {
  charCount.textContent = `${promptInput.value.length} / 4000`;
}

function autoGrow() {
  promptInput.style.height = "auto";
  promptInput.style.height = `${Math.min(promptInput.scrollHeight, 160)}px`;
}

composer.addEventListener("submit", (event) => {
  event.preventDefault();
  submitPrompt(promptInput.value);
});

promptInput.addEventListener("input", () => {
  updateCharCount();
  autoGrow();
});

promptInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    submitPrompt(promptInput.value);
  }
});

suggestions.addEventListener("click", (event) => {
  const chip = event.target.closest(".chip");
  if (!chip) return;
  promptInput.value = chip.dataset.prompt;
  updateCharCount();
  autoGrow();
  promptInput.focus();
});

fileChips.addEventListener("click", (event) => {
  const chip = event.target.closest(".file-chip");
  if (chip) openFile(chip.dataset.file);
});

[tabCode, tabSplit, tabPreview].forEach((tab) => {
  tab.addEventListener("click", () => setView(tab.dataset.view));
});

refreshBtn.addEventListener("click", async () => {
  await loadFiles(true);
  reloadPreview();
  showToast("Refreshed.");
});

copyBtn.addEventListener("click", async () => {
  if (!selectedFile) return;
  try {
    await navigator.clipboard.writeText(codeView.textContent);
    showToast("Copied to clipboard.");
  } catch {
    showToast("Copy failed.");
  }
});

downloadFileBtn.addEventListener("click", downloadFile);
downloadZipBtn.addEventListener("click", downloadZip);

/* ---------- Init ---------- */

(function init() {
  let savedView = "split";
  try {
    savedView = localStorage.getItem("codecraft_view") || "split";
  } catch {
    // ignore
  }
  setView(window.innerWidth <= 1000 ? "preview" : savedView);
  loadFiles(true);
  reloadPreview();
})();
