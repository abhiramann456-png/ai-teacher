const express = require("express");
const router = express.Router();
const { getLanguage, publicLanguageList } = require("../config/languages");
const quizzes = require("../data/quizzes.json");

const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
const DID_BASE = "https://api.d-id.com";

// ---------------------------------------------------------------------------
// GET /api/languages  -> teacher roster for the landing page
// ---------------------------------------------------------------------------
router.get("/languages", (req, res) => {
  res.json(publicLanguageList());
});

// ---------------------------------------------------------------------------
// GET /api/quiz/:languageId -> quiz questions (answers stripped) + count
// ---------------------------------------------------------------------------
router.get("/quiz/:languageId", (req, res) => {
  const set = quizzes[req.params.languageId];
  if (!set) return res.status(404).json({ error: "No quiz for that language yet." });
  const questions = set.map(({ id, type, prompt, options }) => ({ id, type, prompt, options }));
  res.json({ languageId: req.params.languageId, questions });
});

// ---------------------------------------------------------------------------
// POST /api/quiz/:languageId/grade  { answers: { [questionId]: string } }
// Grades server-side so answers never ship to the client.
// ---------------------------------------------------------------------------
router.post("/quiz/:languageId/grade", (req, res) => {
  const set = quizzes[req.params.languageId];
  if (!set) return res.status(404).json({ error: "No quiz for that language yet." });
  const answers = req.body.answers || {};
  let correct = 0;
  const results = set.map((q) => {
    const given = (answers[q.id] || "").toString().trim();
    const isRight = given.toLowerCase() === q.answer.toLowerCase();
    if (isRight) correct++;
    return { id: q.id, correct: isRight, expected: q.answer };
  });
  res.json({
    score: correct,
    total: set.length,
    passed: correct / set.length >= 0.7,
    results,
  });
});

// ---------------------------------------------------------------------------
// POST /api/chat  { languageId, message, history }
// Talks to Claude with the teacher's persona as the system prompt.
// ---------------------------------------------------------------------------
router.post("/chat", async (req, res) => {
  const { languageId, message, history = [] } = req.body;
  const teacher = getLanguage(languageId);
  if (!teacher) return res.status(400).json({ error: "Unknown language/teacher." });
  if (!process.env.ANTHROPIC_API_KEY) {
    return res.status(500).json({ error: "Server is missing ANTHROPIC_API_KEY. Add it to your .env file." });
  }

  try {
    const response = await fetch(ANTHROPIC_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 400,
        system: teacher.systemPrompt,
        messages: [...history, { role: "user", content: message }],
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      return res.status(502).json({ error: `Anthropic API error: ${errText}` });
    }

    const data = await response.json();
    const reply = data.content.map((b) => (b.type === "text" ? b.text : "")).join("\n").trim();
    res.json({ reply });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------------------------------------------------------------------------
// POST /api/avatar  { languageId, text }
// Kicks off a D-ID talking-avatar render for the teacher's reply and polls
// until it's ready. This can take several seconds — the frontend shows a
// "teacher is on camera" state while it waits.
// ---------------------------------------------------------------------------
router.post("/avatar", async (req, res) => {
  const { languageId, text } = req.body;
  const teacher = getLanguage(languageId);
  if (!teacher) return res.status(400).json({ error: "Unknown language/teacher." });
  if (!process.env.DID_API_KEY) {
    return res.status(501).json({ error: "DID_API_KEY not set — avatar video is disabled, using voice-only mode." });
  }

  const auth = "Basic " + Buffer.from(process.env.DID_API_KEY).toString("base64");

  try {
    const createResp = await fetch(`${DID_BASE}/talks`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: auth },
      body: JSON.stringify({
        source_url: teacher.avatarImage,
        script: {
          type: "text",
          input: text,
          provider: teacher.didVoice,
        },
        config: { fluent: true, pad_audio: 0 },
      }),
    });

    if (!createResp.ok) {
      const errText = await createResp.text();
      return res.status(502).json({ error: `D-ID create error: ${errText}` });
    }

    const { id } = await createResp.json();

    // Poll until the render is done (D-ID renders are async).
    let videoUrl = null;
    for (let attempt = 0; attempt < 20; attempt++) {
      await new Promise((r) => setTimeout(r, 1500));
      const pollResp = await fetch(`${DID_BASE}/talks/${id}`, { headers: { authorization: auth } });
      const pollData = await pollResp.json();
      if (pollData.status === "done") {
        videoUrl = pollData.result_url;
        break;
      }
      if (pollData.status === "error") {
        return res.status(502).json({ error: "D-ID render failed." });
      }
    }

    if (!videoUrl) return res.status(504).json({ error: "Avatar render timed out." });
    res.json({ videoUrl });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
