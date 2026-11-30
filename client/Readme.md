# HealthVerse — Frontend

A calm, proactive AI health coach. Snap a meal → get an honest, explainable verdict. Connect habits to lab trends. Mobile-first, works beautifully on desktop, dark mode included.

> Educational only. HealthVerse does not diagnose or change medication.

## Stack

- **React 18** + **Vite 5**
- **Tailwind CSS v4** (via `@tailwindcss/vite` — no PostCSS config, no `tailwind.config.js`)
- **Framer Motion** for purposeful motion (page transitions, score ring, streak, badges)
- **TanStack Query** for data + caching
- **React Router v6**
- **Recharts** for trend lines
- **react-markdown + remark-gfm** for all AI-generated text
- **lucide-react** for icons
- **Web Speech API** for voice (dictation + playback), opt-in, graceful fallback

## Requirements

- Node 18+
- Backend running at `http://localhost:8000` (FastAPI). Interactive docs at `/docs`.

## Setup

```bash
cp .env.example .env
# edit VITE_API_URL if your backend lives elsewhere
npm install
npm run dev
```
