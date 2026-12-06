# VibeChat — Frontend

React + Vite + TypeScript + Tailwind CSS v4 + Radix primitives (shadcn-style) + Zustand + Socket.IO client + Sonner.

## Run

```bash
npm install
cp .env.example .env   # already present for local dev
npm run dev            # http://localhost:5173
```

`.env`:

```
VITE_API_URL=http://localhost:4000/api
VITE_SOCKET_URL=http://localhost:4000
```

Other scripts: `npm run typecheck`, `npm run build`.

## Architecture

- `src/services/` — all network code. `api.ts` (fetch wrapper), `socket.ts` (single shared Socket.IO connection, `SOCKET_EVENTS` map, `emitAck`), plus `user|room|message|poll|game.service.ts`.
- `src/hooks/useSocket.ts` — the only place the socket connects/disconnects and registers listeners (all removed on unmount).
- `src/store/` — Zustand: `authStore` (persisted user, theme, sound, recent rooms), `chatStore` (live state).
- No mock data: every message, member, poll and game state comes from the backend. Failed requests surface as inline errors/toasts; socket emits that are not acknowledged are rejected, never faked as successful.

## ⚠️ Backend contract is ASSUMED

No `SOCKET_EVENTS.md` / API docs were available when this was written, so REST routes, socket event names and payloads are best guesses. They are isolated here — adjust only these:

- **Event names:** `SOCKET_EVENTS` in `src/services/socket.ts`
- **Routes & payloads:** the `request(...)` / `emitAck(...)` calls in `src/services/*.service.ts`
- **Response shapes:** the `normalize*` functions in the same files (they already accept `id`/`_id` and common envelope variants)

Assumed REST: `POST /users`, `PATCH /users/:id`, `GET /rooms`, `POST /rooms`, `POST /rooms/join`, `GET /rooms/:id/{members,messages,polls}`.
Assumed socket emits (with ack callback): `user:identify`, `room:join`, `room:leave`, `message:send|edit|delete|react`, `typing:start|stop`, `poll:create|vote`, `game:start|action|end`.
Assumed server events: `message:new`, `system:message`, `message:updated|deleted`, `room:members`, `typing:update`, `poll:created|updated`, `game:state`.

Game actions used by the UI: `choose` (`truth`|`dare`), `complete`, `skip`, `answer` (option index).

## Status

Type-checks and builds cleanly. **Not yet verified against a live backend or in a browser** — two-session chat, polls and games still need an end-to-end pass once the backend is up.
