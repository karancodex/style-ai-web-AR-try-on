# StyleAI – AR Try‑On MVP (Next.js + TS + Tailwind + OpenAI)

A minimal end‑to‑end demo:
- Live AR lipstick overlay using **MediaPipe FaceMesh** (CDN).
- Next.js App Router, TypeScript, Tailwind CSS.
- OpenAI‑powered stylist tip via `/api/suggest` (Edge runtime).

## Quick Start

```bash
pnpm i   # or npm i / yarn
cp .env.example .env.local
pnpm dev
```

Open http://localhost:3000

> Allow camera permission. Choose a lip shade and tap **Get Tip** for an OpenAI suggestion.

## Environment
Create `.env.local`:

```
OPENAI_API_KEY=sk-...
```

## Notes
- FaceMesh scripts are loaded from jsDelivr. If company network blocks CDNs, host them locally.
- This is a simple demo (lip overlay only). Extend with foundation color, blush, contour using additional landmark regions.
- If camera fails, check HTTPS and device permissions; localhost is allowed.
