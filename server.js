require("dotenv").config();
const express = require("express");
const path = require("path");
const apiRoutes = require("./routes/api");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));
app.use("/api", apiRoutes);

app.listen(PORT, () => {
  console.log(`AI Code Tutors running at http://localhost:${PORT}`);
  if (!process.env.ANTHROPIC_API_KEY) {
    console.warn("⚠️  ANTHROPIC_API_KEY is not set — /api/chat will return an error until it is.");
  }
  if (!process.env.DID_API_KEY) {
    console.warn("⚠️  DID_API_KEY is not set — the teacher will fall back to voice-only (no avatar video) until it is.");
  }
});
