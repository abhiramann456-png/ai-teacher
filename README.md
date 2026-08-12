# AI Code Tutors

Pick a programming language, get a real AI teacher — with a face, a voice,
and a name — who teaches you, listens to you, and quizzes you until you've
actually learned something (not just watched a video).

## What's included

- **6 AI teachers**, one per language (Python, JavaScript, Java, C++, SQL,
  HTML/CSS), each with a distinct persona and system prompt — see
  `config/languages.js`.
- **Real conversation** via the Anthropic API (Claude), scoped to each
  teacher's persona.
- **Talking avatar video** via the D-ID API — the teacher's reply is
  rendered as a spoken, lip-synced video. If no D-ID key is configured,
  the app automatically falls back to browser text-to-speech with an
  animated avatar, so the app still works with zero paid services.
- **Voice input** via the browser's Web Speech API — no extra key needed.
- **"Is the student learning?" tracking** — done through graded quizzes
  (`data/quizzes.json`), not a webcam. Every quiz is graded server-side
  (answers never ship to the browser) and mastery is stored per language
  so the roster page shows real progress bars.

## Setup

```bash
npm install
cp .env.example .env
# then edit .env and add your keys
npm start
```

Open `http://localhost:3000`.

### API keys

| Key | Where to get it | What happens without it |
|---|---|---|
| `ANTHROPIC_API_KEY` | console.anthropic.com | `/api/chat` returns an error — this one is required |
| `DID_API_KEY` | d-id.com | App falls back to voice-only mode automatically |

Both keys are used **server-side only** (`routes/api.js`) — they're never
sent to the browser, which matters since D-ID and Anthropic keys are not
meant to be public.

## Project structure

```
server.js               Express entry point
routes/api.js            /api/chat, /api/avatar, /api/languages, /api/quiz
config/languages.js      Teacher personas — add a language by adding one entry here
data/quizzes.json        Quiz bank per language (server-graded)
public/
  index.html              Landing page — teacher roster
  teacher.html            Chat room — avatar + voice + transcript
  quiz.html               Code-check quiz + progress
  css/style.css           Shared design system
  js/                     Frontend logic (no build step — plain JS)
```

## Adding a new language

Add one object to the `LANGUAGES` array in `config/languages.js` (name,
accent color, D-ID presenter image + voice, system prompt), then add a
matching entry to `data/quizzes.json`. Nothing else needs to change —
the roster, chat room, and quiz page all read from those two files.

## Notes on scope

This is a working prototype, not a production app:
- Progress is stored in `localStorage`, per browser — no user accounts yet.
  A real deployment would move this to a database keyed by a logged-in user.
- D-ID renders take several seconds; the UI shows an "on camera" status
  while it waits and the video is served directly from D-ID's CDN URL.
- Quiz answers are graded server-side so they can't be read from the
  browser's network tab.
