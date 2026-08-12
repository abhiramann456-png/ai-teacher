function getMastery(languageId) {
  const raw = localStorage.getItem(`mastery:${languageId}`);
  if (!raw) return 0;
  const { score, total } = JSON.parse(raw);
  return total ? Math.round((score / total) * 100) : 0;
}

async function loadRoster() {
  const grid = document.getElementById("teacherGrid");
  try {
    const res = await fetch("/api/languages");
    const teachers = await res.json();

    grid.innerHTML = teachers
      .map((t) => {
        const initial = t.teacherName.replace("Prof. ", "").replace("Dr. ", "").replace("Ms. ", "").replace("Coach ", "").replace("Auntie ", "").replace("Stylist ", "")[0];
        const mastery = getMastery(t.id);
        return `
        <a class="tile" style="--tile-accent:${t.accent}" href="/teacher.html?lang=${t.id}">
          <div class="tile-video">
            <span class="tile-live"><span class="rec"></span>LIVE</span>
            <div class="tile-avatar-glyph">${initial}</div>
          </div>
          <div class="tile-body">
            <div class="name">${t.teacherName}</div>
            <div class="lang">${t.language}</div>
            <div class="tagline">${t.tagline}</div>
            <div class="tile-progress"><span style="width:${mastery}%"></span></div>
          </div>
        </a>`;
      })
      .join("");
  } catch (err) {
    grid.innerHTML = `<p style="color:var(--muted)">Couldn't reach the server. Is it running? (${err.message})</p>`;
  }
}

loadRoster();
