# VibeChat — Frontend

React 19 + Vite + TypeScript + Tailwind CSS v4 + Radix primitives (shadcn-style) + Zustand + Socket.IO client + Sonner.
Talks to the VibeChat backend in the repo root (see `../SOCKET_EVENTS.md` and `../API_EXAMPLES.md`).

## Run

```bash
# 1. backend (repo root)            → http://localhost:4000
npm install && npm run dev

# 2. frontend (this folder)         → http://localhost:5173
cd frontend
npm install
cp .env.example .env
npm run dev
```

`.env`:

```
VITE_API_URL=http://localhost:4000/api
VITE_SOCKET_URL=http://localhost:4000
```

Scripts: `npm run dev`, `npm run typecheck`, `npm run build`.
The backend's default CORS allows `http://localhost:5173`.

## Architecture

- `src/services/` — all network code. `api.ts` (fetch + `{success,data}` envelope + Bearer token), `socket.ts` (single shared connection, token in handshake, `SOCKET_EVENTS`, ack-based `emitAck`), and `user|room|message|poll|game.service.ts`.
- `src/hooks/useSocket.ts` — the only place the socket connects and listeners are registered/removed.
- `src/store/` — Zustand: `authStore` (persisted session token, user, theme, sound, recent rooms), `chatStore` (live state keyed by room code).
- No mock data. Every request that fails shows a real error; socket emits are only "successful" when the server acks `{success:true}`.

## Backend behaviours the UI works around

- **No avatar field** — your avatar is chosen on the welcome screen and kept on this device; other users get an avatar derived from their id.
- **No room list / room privacy** — "Recent rooms" is remembered per browser; rooms that no longer exist are dropped when you open them. The Create modal has no privacy toggle.
- **No system messages from the server** — "X joined/left the room" and "X created a new poll" notices are generated locally from the real `user:joined`, `user:left` and `poll:created` events (they aren't kept across a page reload).
- **No endpoint to list polls or fetch the active game** — polls/games appear live while you're in the room; they won't reappear after a refresh.
- **Sessions live in server memory** — restarting the backend invalidates tokens; the UI signs you out with a message.
- Trivia has no timer in the backend, so there is no countdown; rounds auto-advance when everyone online has answered.

## Tested

Type-checks and builds clean. An automated two-browser run (Playwright, two real sessions against the live backend) covered: validation, create/join (valid/invalid codes), messaging, Shift+Enter, typing indicator, reply, reactions, edit, delete, context menu, emoji picker, polls (live votes, duplicate-vote error), Trivia and Truth or Dare, scroll-to-bottom, settings (rename, theme), offline → reconnect, tablet and mobile drawers — 29/29 passing.
