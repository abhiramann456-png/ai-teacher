const params = new URLSearchParams(location.search);
const languageId = params.get("lang");
let teacher = null;
let history = []; // Anthropic-style [{role, content}]

const el = (id) => document.getElementById(id);

async function init() {
  if (!languageId) {
    document.body.innerHTML = "<p style='padding:40px;color:var(--muted)'>No teacher selected. <a href='/'>Go back</a>.</p>";
    return;
  }

  const res = await fetch("/api/languages");
  const teachers = await res.json();
  teacher = teachers.find((t) => t.id === languageId);
  if (!teacher) {
    document.body.innerHTML = "<p style='padding:40px;color:var(--muted)'>Unknown teacher. <a href='/'>Go back</a>.</p>";
    return;
  }

  el("room").style.display = "grid";
  document.getElementById("room").style.setProperty("--tile-accent", teacher.accent);
  el("avatarFrame").style.setProperty("--tile-accent", teacher.accent);
  el("teacherName").textContent = teacher.teacherName;
  el("teacherLang").textContent = teacher.language;
  el("avatarGlyph").textContent = teacher.teacherName.replace(/^(Prof\.|Dr\.|Ms\.|Coach|Auntie|Stylist)\s/, "")[0];
  el("quizLink").href = `/quiz.html?lang=${languageId}`;

  addMessage("system", `You're now in ${teacher.teacherName}'s room. Ask a question to get started.`);

  setupSpeechRecognition();
}

function addMessage(role, text) {
  const div = document.createElement("div");
  div.className = `msg ${role}`;
  div.textContent = text;
  el("chatLog").appendChild(div);
  el("chatLog").scrollTop = el("chatLog").scrollHeight;
}

async function sendMessage(text) {
  if (!text.trim()) return;
  addMessage("student", text);
  history.push({ role: "user", content: text });
  el("avatarStatus").textContent = `${teacher.teacherName} is thinking…`;

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ languageId, message: text, history: history.slice(0, -1) }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Chat failed");

    history.push({ role: "assistant", content: data.reply });
    addMessage("teacher", data.reply);
    await speak(data.reply);
  } catch (err) {
    addMessage("system", `⚠️ ${err.message}`);
    el("avatarStatus").textContent = "idle — waiting for your message";
  }
}

// Tries a D-ID rendered video first; falls back to browser speech synthesis
// with a pulsing avatar glyph if no DID_API_KEY is configured server-side.
async function speak(text) {
  el("avatarStatus").textContent = `${teacher.teacherName} is on camera…`;
  try {
    const res = await fetch("/api/avatar", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ languageId, text }),
    });
    const data = await res.json();
    if (res.ok && data.videoUrl) {
      playVideo(data.videoUrl);
      return;
    }
    throw new Error(data.error || "avatar unavailable");
  } catch (err) {
    speakWithBrowserVoice(text);
  }
}

function playVideo(url) {
  const frame = el("avatarFrame");
  let video = frame.querySelector("video");
  if (!video) {
    video = document.createElement("video");
    video.autoplay = true;
    video.playsInline = true;
    frame.insertBefore(video, frame.firstChild);
  }
  video.src = url;
  video.onended = () => { el("avatarStatus").textContent = "idle — waiting for your message"; };
  video.play();
  el("avatarStatus").textContent = `${teacher.teacherName} is speaking…`;
}

function speakWithBrowserVoice(text) {
  const glyph = el("avatarGlyph");
  if (!("speechSynthesis" in window)) {
    el("avatarStatus").textContent = "idle — (voice unavailable in this browser)";
    return;
  }
  const utter = new SpeechSynthesisUtterance(text);
  utter.rate = 1.0;
  glyph.classList.add("speaking");
  el("avatarStatus").textContent = `${teacher.teacherName} is speaking (voice-only mode)…`;
  utter.onend = () => {
    glyph.classList.remove("speaking");
    el("avatarStatus").textContent = "idle — waiting for your message";
  };
  speechSynthesis.cancel();
  speechSynthesis.speak(utter);
}

function setupSpeechRecognition() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const micBtn = el("micBtn");
  if (!SR) {
    el("speechSupport").textContent = "voice input not supported in this browser — typing works fine";
    micBtn.disabled = true;
    return;
  }
  el("speechSupport").textContent = "voice input ready";

  const recognition = new SR();
  recognition.lang = "en-US";
  recognition.interimResults = false;

  let listening = false;
  micBtn.addEventListener("click", () => {
    if (listening) { recognition.stop(); return; }
    recognition.start();
  });
  recognition.onstart = () => { listening = true; micBtn.classList.add("listening"); micBtn.textContent = "🔴 Listening… click to stop"; };
  recognition.onend = () => { listening = false; micBtn.classList.remove("listening"); micBtn.textContent = "🎙️ Talk instead of type"; };
  recognition.onresult = (e) => {
    const said = e.results[0][0].transcript;
    el("chatInput").value = said;
    sendMessage(said);
    el("chatInput").value = "";
  };
}

el("chatForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const input = el("chatInput");
  const text = input.value;
  input.value = "";
  sendMessage(text);
});

init();
