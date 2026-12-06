# VibeChat Backend

A locally runnable, real-time group chat backend built with **Node.js**, **Express.js**, **TypeScript**, **Socket.IO**, and **Zod**, using centralized in-memory storage.

## Features

- **User Management**: Join with a username, receive a unique user ID and HMAC-signed session token, update username, prevent duplicate active usernames per room, and handle unexpected disconnections and token-based reconnections.
- **Chat Rooms**: Create independent rooms with unique 6-character codes, join/leave rooms, inspect room details & members, admin member removal, automatic admin transfer on admin leave, and automatic empty-room cleanup.
- **Real-Time Messaging**: Send, broadcast, reply to, edit, delete, and react to messages with emojis, plus message history retrieval and strict input validation/sanitization.
- **Online Presence & Typing Indicators**: Room-specific online member lists/counts, join/leave/disconnect notifications, and typing indicators broadcast only to other room members.
- **Live Polls**: Create polls in rooms, vote, change votes, prevent duplicate votes, and broadcast live results.
- **Mini Games**: Built-in **Truth or Dare** and **Quick Trivia** using locally stored predefined prompts/questions (no external AI APIs).
- **Security & Validation**: Zod schemas on all REST and Socket.IO inputs, signed session tokens (prevents user impersonation), CORS configuration, Helmet headers, and REST API rate limiting.

## Prerequisites

- **Node.js** v18+ (tested on Node.js v26)
- **npm** v9+

## Installation

```bash
npm install
```

## Environment Configuration

Copy `.env.example` to `.env` and adjust values if needed (all variables have sensible local defaults):

```bash
cp .env.example .env
```

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `4000` | HTTP and Socket.IO server port |
| `NODE_ENV` | `development` | Runtime environment (`development`, `production`, `test`) |
| `CORS_ORIGINS` | `http://localhost:3000,http://localhost:5173` | Comma-separated allowed origins (or `*`) |
| `TOKEN_SECRET` | `vibechat-local-dev-secret-change-in-production` | HMAC-SHA256 secret for signing session tokens |
| `RATE_LIMIT_WINDOW_MS` | `60000` | REST API rate-limit window in milliseconds |
| `RATE_LIMIT_MAX_REQUESTS` | `120` | Max REST requests per IP per window |
| `ROOM_CLEANUP_DELAY_MS` | `30000` | Delay before deleting a room whose members all disconnected unexpectedly |

## Starting the Backend

### Development mode (auto-reload)

```bash
npm run dev
```

### Production build

```bash
npm run build
npm start
```

### Type-check and tests

```bash
npm run typecheck
npm test
```

The server listens on **http://localhost:4000** for both REST APIs and Socket.IO connections.

## REST API Overview

All responses follow a consistent JSON envelope:

```json
// Success
{
  "success": true,
  "data": {},
  "message": "Operation completed successfully"
}

// Error
{
  "success": false,
  "error": {
    "code": "ROOM_NOT_FOUND",
    "message": "The requested room does not exist"
  }
}
```

Authenticated endpoints require the header `Authorization: Bearer <token>` (or `x-session-token: <token>`) returned by `POST /api/users/join` or the `user:join` socket event.

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | No | Server health and live store stats |
| `POST` | `/api/users/join` | No | Create a user and receive a signed session token |
| `PATCH` | `/api/users/:userId` | Yes (self) | Update your own username |
| `POST` | `/api/rooms` | Yes | Create a new room (creator becomes admin) |
| `POST` | `/api/rooms/join` | Yes | Join an existing room by 6-char `roomCode` |
| `GET` | `/api/rooms/:roomCode` | Yes | Get room metadata |
| `GET` | `/api/rooms/:roomCode/members` | Yes (member) | Get room members and online count |
| `GET` | `/api/rooms/:roomCode/messages` | Yes (member) | Get recent message history (`?limit=50&before=<msgId>`) |
| `DELETE` | `/api/rooms/:roomCode/members/:userId` | Yes (admin) | Remove a member from a room |
| `PATCH` | `/api/messages/:messageId` | Yes (sender) | Edit your own message |
| `DELETE` | `/api/messages/:messageId` | Yes (sender) | Delete your own message |
| `POST` | `/api/rooms/:roomCode/polls` | Yes (member) | Create a poll in a room |
| `POST` | `/api/polls/:pollId/vote` | Yes (member) | Cast or change your vote on a poll |
| `GET` | `/api/polls/:pollId` | Yes (member) | Retrieve poll details and live vote tallies |

See [API_EXAMPLES.md](./API_EXAMPLES.md) for full sample requests and responses.

## Socket.IO Events Summary

**Client -> Server**: `user:join`, `room:create`, `room:join`, `room:leave`, `message:send`, `message:edit`, `message:delete`, `message:react`, `typing:start`, `typing:stop`, `poll:create`, `poll:vote`, `game:start`, `game:action`.

**Server -> Client**: `user:joined`, `user:left`, `room:created`, `room:joined`, `room:members`, `message:new`, `message:updated`, `message:deleted`, `message:reaction`, `typing:update`, `poll:created`, `poll:updated`, `game:started`, `game:updated`, `error`.

Every client-to-server event also supports an optional Socket.IO acknowledgement callback `(res) => void`.

See [SOCKET_EVENTS.md](./SOCKET_EVENTS.md) for exact payload schemas for every event.

## Quick Code Examples

### Connecting with Socket.IO

```ts
import { io } from 'socket.io-client';

const socket = io('http://localhost:4000', {
  transports: ['websocket'],
});

socket.on('connect', () => {
  socket.emit('user:join', { username: 'Alice' }, (res) => {
    if (res.success) {
      localStorage.setItem('vibechat_token', res.data.token);
      console.log('Joined as', res.data.user);
    }
  });
});
```

### Creating a Room

```ts
socket.emit(
  'room:create',
  { name: 'Weekend Hangout', description: 'Chill chat & trivia' },
  (res) => {
    if (res.success) {
      console.log('Share room code:', res.data.room.code);
    }
  }
);
```

### Joining a Room

```ts
socket.emit('room:join', { roomCode: 'K7M4XP' }, (res) => {
  if (res.success) {
    console.log('Room:', res.data.room);
    console.log('Members:', res.data.members);
    console.log('Recent messages:', res.data.messages);
  }
});
```

### Sending Messages & Listening for Broadcasts

```ts
socket.on('message:new', ({ message }) => {
  console.log(`${message.senderUsername}: ${message.content}`);
});

socket.emit('message:send', {
  roomCode: 'K7M4XP',
  content: 'Hello everyone!',
});
```

## Connecting a React Frontend

1. Install `socket.io-client` in your React project:
   ```bash
   npm install socket.io-client
   ```
2. Ensure your React dev server origin (e.g. `http://localhost:5173` for Vite or `http://localhost:3000` for CRA) is listed in `CORS_ORIGINS` in `.env`.
3. Create a singleton socket module and pass any stored token in `auth` for seamless reconnection:
   ```ts
   import { io } from 'socket.io-client';

   export function createChatSocket(token?: string) {
     return io('http://localhost:4000', {
       transports: ['websocket'],
       auth: token ? { token } : undefined,
     });
   }
   ```
4. Use the same `token` as `Authorization: Bearer ${token}` for REST requests such as fetching paginated message history (`GET /api/rooms/:roomCode/messages`) or updating usernames (`PATCH /api/users/:userId`).

## Testing with Multiple Browser Clients

1. Start the backend with `npm run dev`.
2. Open your React app (or two browser tabs / incognito windows) pointing to `http://localhost:4000`.
3. In Tab 1, join as `Alice` and emit `room:create` to obtain the 6-character `roomCode`.
4. In Tab 2, join as `Bob` and emit `room:join` with that `roomCode`.
5. Send messages, trigger `typing:start`/`typing:stop`, create polls, and start Truth or Dare or Quick Trivia to observe live synchronized updates in both tabs.

## Known Limitations (In-Memory Storage)

- **No persistence across restarts**: All users, rooms, messages, polls, votes, and active games live in memory (`src/storage/memory.store.ts`) and are cleared when the server restarts.
- **Single-instance only**: Designed for local development and demonstration; horizontal scaling across multiple Node processes would require a shared store and Socket.IO adapter.
- **No password/OAuth authentication**: Session tokens prevent impersonation within a running server session, but there are no user accounts or password logins.
