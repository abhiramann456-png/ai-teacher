const params = new URLSearchParams(location.search);
const languageId = params.get("lang");
const el = (id) => document.getElementById(id);

el("backLink").href = languageId ? `/teacher.html?lang=${languageId}` : "/";

let questions = [];

async function loadQuiz() {
  if (!languageId) {
    el("quizPanel").innerHTML = "<p style='color:var(--muted)'>No language selected. <a href='/'>Go back</a>.</p>";
    return;
  }
  const langsRes = await fetch("/api/languages");
  const langs = await langsRes.json();
  const teacher = langs.find((t) => t.id === languageId);
  if (teacher) {
    el("quizTitle").textContent = `${teacher.language} check-in`;
    document.documentElement.style.setProperty("--tile-accent", teacher.accent);
  }

  const res = await fetch(`/api/quiz/${languageId}`);
  const data = await res.json();
  if (!res.ok) {
    el("quizPanel").innerHTML = `<p style='color:var(--muted)'>${data.error}</p>`;
    return;
  }
  questions = data.questions;
  renderQuestions();
}

function renderQuestions() {
  el("questionList").innerHTML = questions
    .map((q, i) => {
      if (q.type === "mcq") {
        return `
        <div class="q-card">
          <div class="q-prompt">Q${i + 1}. ${escapeHtml(q.prompt)}</div>
          <div class="q-options">
            ${q.options
              .map(
                (opt) => `
              <label class="q-option">
                <input type="radio" name="${q.id}" value="${escapeHtml(opt)}" />
                ${escapeHtml(opt)}
              </label>`
              )
              .join("")}
          </div>
        </div>`;
      }
      return `
        <div class="q-card">
          <div class="q-prompt">Q${i + 1}. ${escapeHtml(q.prompt)}</div>
          <input class="q-code-input" type="text" name="${q.id}" placeholder="type your answer" />
        </div>`;
    })
    .join("");
}

function escapeHtml(s) {
  const d = document.createElement("div");
  d.textContent = s;
  return d.innerHTML;
}

function collectAnswers() {
  const answers = {};
  questions.forEach((q) => {
    if (q.type === "mcq") {
      const checked = document.querySelector(`input[name="${q.id}"]:checked`);
      answers[q.id] = checked ? checked.value : "";
    } else {
      const input = document.querySelector(`input[name="${q.id}"]`);
      answers[q.id] = input ? input.value : "";
    }
  });
  return answers;
}

async function submitQuiz() {
  const answers = collectAnswers();
  const res = await fetch(`/api/quiz/${languageId}/grade`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ answers }),
  });
  const data = await res.json();
  if (!res.ok) return;

  localStorage.setItem(`mastery:${languageId}`, JSON.stringify({ score: data.score, total: data.total }));

  const pct = Math.round((data.score / data.total) * 100);
  el("progressBar").style.width = `${pct}%`;

  const banner = el("resultBanner");
  banner.className = `result-banner ${data.passed ? "pass" : "fail"}`;
  banner.innerHTML = data.passed
    ? `✅ ${data.score}/${data.total} correct — you're learning this. Nice work.`
    : `↻ ${data.score}/${data.total} correct — not quite mastery yet. Go ask your teacher about the ones you missed.`;
}

el("submitBtn").addEventListener("click", submitQuiz);
loadQuiz();
