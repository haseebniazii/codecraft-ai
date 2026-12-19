const $ = (id) => document.getElementById(id);

const chatFeed = $("chatFeed");
const composer = $("composer");
const promptInput = $("prompt");
const charCount = $("charCount");
const sendBtn = $("sendBtn");
const sendBtnText = $("sendBtnText");
const newChatBtn = $("newChatBtn");
const toast = $("toast");

let pollTimer = null;
let busy = false;

const WELCOME_HTML = `
  <div class="msg assistant">
    <div class="avatar" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 3v3M12 18v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M3 12h3M18 12h3M4.9 19.1 7 17M17 7l2.1-2.1" />
      </svg>
    </div>
    <div class="bubble">
      <p>Hi! I am CodeCraft AI. Tell me what to build and I will write the code for you. Try one of these:</p>
      <div class="suggestions" id="suggestions">
        <button type="button" class="chip" data-prompt="Build a colorful modern todo app in HTML, CSS and JavaScript">Colorful todo app</button>
        <button type="button" class="chip" data-prompt="Build a simple calculator app in HTML, CSS and JavaScript">Calculator</button>
        <button type="button" class="chip" data-prompt="Build a modern landing page for a coffee shop in HTML and CSS">Coffee shop landing page</button>
        <button type="button" class="chip" data-prompt="Build a memory card matching game in HTML, CSS and JavaScript">Memory card game</button>
      </div>
    </div>
  </div>`;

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

/* ---------- Messages ---------- */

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
    setError(text) {
      bubble.classList.add("error");
      bubble.innerHTML = `
        <p>Sorry, the build did not finish.</p>
        <p class="err-text">${escapeHtml(text)}</p>`;
      scrollChat();
    },
    setProject(project) {
      bubble.classList.remove("error");
      bubble.innerHTML = "";
      bubble.appendChild(buildProjectCard(project));
      scrollChat();
    },
  };
}

/* ---------- Project card (code + actions inside chat) ---------- */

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

function buildProjectCard(project) {
  const { title, prompt, files, contents } = project;
  const card = document.createElement("div");
  card.className = "project-card";

  const head = document.createElement("div");
  head.className = "project-head";
  head.innerHTML = `
    <div>
      <p class="project-title">${escapeHtml(title)}</p>
      <p class="project-sub">${files.length} file${files.length === 1 ? "" : "s"} generated for "${escapeHtml(prompt)}"</p>
    </div>
    <a class="live-link" href="/preview/?t=${Date.now()}" target="_blank" rel="noopener">
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" /><circle cx="12" cy="12" r="3" />
      </svg>
      <span>Live preview</span>
    </a>`;
  card.appendChild(head);

  if (!files.length) {
    const empty = document.createElement("p");
    empty.className = "project-sub";
    empty.textContent = "No files were returned.";
    card.appendChild(empty);
    return card;
  }

  let selected = files.find((f) => /^index\.html?$/i.test(f)) || files[0];

  const box = document.createElement("div");
  box.className = "code-box";

  const tabs = document.createElement("div");
  tabs.className = "file-tabs";
  tabs.setAttribute("role", "tablist");

  const toolbar = document.createElement("div");
  toolbar.className = "code-toolbar";
  toolbar.innerHTML = `
    <span class="code-path"></span>
    <div class="toolbar-actions">
      <button class="btn btn-sm" type="button" data-act="copy">Copy</button>
      <button class="btn btn-sm" type="button" data-act="download">
        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M4 21h16" />
        </svg>
        <span>Download file</span>
      </button>
    </div>`;

  const pre = document.createElement("pre");
  pre.className = "code-view";
  const codeEl = document.createElement("code");
  pre.appendChild(codeEl);

  const actions = document.createElement("div");
  actions.className = "card-actions";
  actions.innerHTML = `
    <button class="btn btn-sm" type="button" data-act="zip">
      <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M4 21h16" />
      </svg>
      <span>Download ZIP</span>
    </button>`;

  box.append(tabs, toolbar, pre, actions);
  card.appendChild(box);

  const pathLabel = toolbar.querySelector(".code-path");
  const copyBtn = toolbar.querySelector('[data-act="copy"]');
  const downloadBtn = toolbar.querySelector('[data-act="download"]');
  const zipBtn = actions.querySelector('[data-act="zip"]');

  function renderTabs() {
    tabs.innerHTML = "";
    files.forEach((file) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "file-tab" + (file === selected ? " active" : "");
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(file === selected));
      btn.dataset.file = file;
      btn.innerHTML = `${fileIcon(file)}<span>${escapeHtml(file)}</span>`;
      btn.addEventListener("click", () => {
        selected = file;
        renderTabs();
        renderCode();
      });
      tabs.appendChild(btn);
    });
  }

  function renderCode() {
    pathLabel.textContent = selected;
    codeEl.textContent = contents.get(selected) ?? "";
    pre.scrollTop = 0;
    pre.scrollLeft = 0;
  }

  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(contents.get(selected) ?? "");
      showToast("Copied to clipboard.");
    } catch {
      showToast("Copy failed.");
    }
  });

  downloadBtn.addEventListener("click", () => {
    const content = contents.get(selected) ?? "";
    const name = selected.split("/").pop();
    saveBlob(new Blob([content], { type: mimeFor(selected) }), name);
    showToast(`Downloaded ${name}`);
  });

  zipBtn.addEventListener("click", () => {
    zipBtn.disabled = true;
    try {
      const entries = files.map((f) => ({ name: f, data: contents.get(f) ?? "" }));
      saveBlob(buildZip(entries), "codecraft-project.zip");
      showToast("Downloaded project ZIP.");
    } finally {
      zipBtn.disabled = false;
    }
  });

  renderTabs();
  renderCode();
  return card;
}

/* ---------- Files from server ---------- */

async function fetchFileContent(path) {
  const res = await fetch(`/api/files/${path.split("/").map(encodeURIComponent).join("/")}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.detail || `Could not load ${path}`);
  return data.content;
}

async function loadProjectContents(files) {
  const contents = new Map();
  for (const file of files) {
    contents.set(file, await fetchFileContent(file));
  }
  return contents;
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

async function pollJob(jobId, prompt, assistantMsg) {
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
      try {
        let files = Array.isArray(job.files) ? job.files : [];
        if (!files.length) {
          const listRes = await fetch("/api/files");
          if (listRes.ok) files = await listRes.json();
        }
        const contents = await loadProjectContents(files);
        const name = job.name || "Your project";
        assistantMsg.setProject({
          title: `Done! I built "${name}" with ${files.length} file${files.length === 1 ? "" : "s"}.`,
          prompt,
          files,
          contents,
        });
      } catch (e) {
        assistantMsg.setError(e.message || "Could not load the generated files.");
      }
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
  } catch {
    // Network hiccup: keep polling.
  }
}

function startPolling(jobId, prompt, assistantMsg) {
  stopPolling();
  pollTimer = setInterval(() => pollJob(jobId, prompt, assistantMsg), 2000);
  pollJob(jobId, prompt, assistantMsg);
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
    startPolling(data.job_id, prompt, assistantMsg);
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
    local.setUint16(6, 0x0800, true);
    local.setUint16(8, 0, true);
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

/* ---------- Events ---------- */

function updateCharCount() {
  charCount.textContent = `${promptInput.value.length} / 4000`;
}

function autoGrow() {
  promptInput.style.height = "auto";
  promptInput.style.height = `${Math.min(promptInput.scrollHeight, 160)}px`;
}

function resetChat() {
  if (busy) {
    showToast("Wait for the current build to finish.");
    return;
  }
  stopPolling();
  chatFeed.innerHTML = WELCOME_HTML;
  chatFeed.scrollTop = 0;
  promptInput.value = "";
  updateCharCount();
  autoGrow();
  promptInput.focus();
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

chatFeed.addEventListener("click", (event) => {
  const chip = event.target.closest(".chip");
  if (!chip) return;
  promptInput.value = chip.dataset.prompt;
  updateCharCount();
  autoGrow();
  promptInput.focus();
});

newChatBtn.addEventListener("click", resetChat);

/* ---------- Init ---------- */

chatFeed.innerHTML = WELCOME_HTML;
updateCharCount();
promptInput.focus();
