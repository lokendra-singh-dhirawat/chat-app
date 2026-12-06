# VibeChat Socket.IO Events Reference

Socket.IO runs on the same server as the REST API (`http://localhost:4000`).

## Authentication & Reconnection

1. **New user**: Emit `user:join` with `{ username }`. The server responds with `{ user, token }`.
2. **Existing / reconnecting user**: Pass `{ auth: { token } }` when initializing `io('http://localhost:4000', { auth: { token } })`, **or** emit `user:join` with `{ token }`. The server re-attaches the socket and automatically re-joins all rooms the user belongs to.
3. **Acknowledgements**: Every client-to-server event accepts an optional final callback `(res) => void` returning either `{ success: true, data }` or `{ success: false, error: { code, message, details? } }`.

---

## Client -> Server Events

### `user:join`

Register a new user or re-authenticate an existing session token.

```json
{ "username": "Alice" }
```
or
```json
{ "token": "<HMAC_SIGNED_SESSION_TOKEN>" }
```

### `room:create`

Create a new chat room (caller becomes room admin and joins the room).

```json
{
  "name": "Dev Lounge",
  "description": "Optional description (max 200 chars)"
}
```

### `room:join`

Join an existing room using its 6-character code.

```json
{ "roomCode": "K7M4XP" }
```

### `room:leave`

Leave a room. If the room becomes empty it is automatically deleted. If the admin leaves while others remain, admin role transfers to the next member.

```json
{ "roomCode": "K7M4XP" }
```

### `message:send`

Send a real-time message to a room (1-2000 characters, optional `replyTo` message UUID).

```json
{
  "roomCode": "K7M4XP",
  "content": "Hello everyone!",
  "replyTo": "optional-message-uuid"
}
```

### `message:edit`

Edit a message you sent.

```json
{
  "messageId": "<MESSAGE_UUID>",
  "content": "Edited text"
}
```

### `message:delete`

Delete a message you sent.

```json
{ "messageId": "<MESSAGE_UUID>" }
```

### `message:react`

Toggle an emoji reaction on a message in a room you belong to.

```json
{
  "messageId": "<MESSAGE_UUID>",
  "emoji": "🔥"
}
```

### `typing:start`

Notify other room members that you started typing (never broadcast back to sender).

```json
{ "roomCode": "K7M4XP" }
```

### `typing:stop`

Notify other room members that you stopped typing (never broadcast back to sender).

```json
{ "roomCode": "K7M4XP" }
```

### `poll:create`

Create a poll inside a room (2-10 unique options).

```json
{
  "roomCode": "K7M4XP",
  "question": "Best runtime?",
  "options": ["Node.js", "Deno", "Bun"]
}
```

### `poll:vote`

Cast or change your vote on a poll (voting for the same option twice returns `DUPLICATE_VOTE`).

```json
{
  "pollId": "<POLL_UUID>",
  "optionId": "<OPTION_UUID>"
}
```

### `game:start`

Start a mini game (`truth_or_dare` or `trivia`) in a room.

```json
{
  "roomCode": "K7M4XP",
  "gameType": "truth_or_dare"
}
```
or
```json
{
  "roomCode": "K7M4XP",
  "gameType": "trivia",
  "totalRounds": 5
}
```

### `game:action`

Perform an action in the room's active game.

- **Truth or Dare**:
  - Choose prompt: `{ "roomCode": "K7M4XP", "gameId": "<UUID>", "action": "choose", "choice": "truth" | "dare" }`
  - Complete turn: `{ "roomCode": "K7M4XP", "gameId": "<UUID>", "action": "complete" }`
  - Skip turn: `{ "roomCode": "K7M4XP", "gameId": "<UUID>", "action": "skip" }`
  - End game (starter/admin): `{ "roomCode": "K7M4XP", "gameId": "<UUID>", "action": "end" }`
- **Quick Trivia**:
  - Submit answer: `{ "roomCode": "K7M4XP", "gameId": "<UUID>", "action": "answer", "optionIndex": 0 }` (0-3)
  - Advance round manually (starter/admin): `{ "roomCode": "K7M4XP", "gameId": "<UUID>", "action": "next" }`
  - End game (starter/admin): `{ "roomCode": "K7M4XP", "gameId": "<UUID>", "action": "end" }`

---

## Server -> Client Events

### `user:joined`

Emitted to the joining client on `user:join` (includes `token`), and to room members when a user joins or reconnects to a room.

```json
{
  "roomCode": "K7M4XP",
  "user": {
    "id": "<USER_UUID>",
    "username": "Bob",
    "isOnline": true,
    "createdAt": "2026-12-06T16:45:00.000Z",
    "updatedAt": "2026-12-06T16:45:00.000Z"
  }
}
```

### `user:left`

Emitted to room members when a user leaves, disconnects, or is removed by an admin.

```json
{
  "roomCode": "K7M4XP",
  "userId": "<USER_UUID>",
  "username": "Bob",
  "reason": "left"
}
```
(`reason` is `"left"`, `"disconnected"`, or `"removed"`.)

### `room:created`

Emitted to the creator after `room:create`.

```json
{
  "room": { "id": "...", "code": "K7M4XP", "name": "Dev Lounge", "adminId": "...", "memberCount": 1, "onlineCount": 1 },
  "members": { "roomId": "...", "roomCode": "K7M4XP", "adminId": "...", "members": [], "onlineCount": 1, "totalCount": 1 }
}
```

### `room:joined`

Emitted to the joining user after `room:join` with room metadata, members, and recent message history.

```json
{
  "room": { "id": "...", "code": "K7M4XP", "name": "Dev Lounge" },
  "members": { "roomId": "...", "roomCode": "K7M4XP", "adminId": "...", "members": [], "onlineCount": 2, "totalCount": 2 },
  "messages": []
}
```

### `room:members`

Broadcast to a room whenever membership, online presence, or usernames change.

```json
{
  "roomId": "<ROOM_UUID>",
  "roomCode": "K7M4XP",
  "adminId": "<ADMIN_UUID>",
  "members": [
    {
      "id": "<USER_UUID>",
      "username": "Alice",
      "isOnline": true,
      "isAdmin": true,
      "createdAt": "...",
      "updatedAt": "..."
    }
  ],
  "onlineCount": 1,
  "totalCount": 1
}
```

### `message:new`

Broadcast to all members of a room when a message is sent.

```json
{
  "message": {
    "id": "<MESSAGE_UUID>",
    "roomId": "<ROOM_UUID>",
    "roomCode": "K7M4XP",
    "senderId": "<USER_UUID>",
    "senderUsername": "Alice",
    "content": "Hello everyone!",
    "type": "text",
    "timestamp": "2026-12-06T16:47:00.000Z",
    "replyTo": "<OPTIONAL_MESSAGE_UUID>",
    "reactions": {}
  }
}
```

### `message:updated`

Broadcast to a room when a message is edited.

```json
{
  "message": {
    "id": "<MESSAGE_UUID>",
    "content": "Edited text",
    "editedAt": "2026-12-06T16:48:00.000Z"
  }
}
```

### `message:deleted`

Broadcast to a room when a message is deleted.

```json
{
  "messageId": "<MESSAGE_UUID>",
  "roomCode": "K7M4XP",
  "roomId": "<ROOM_UUID>"
}
```

### `message:reaction`

Broadcast to a room when a reaction is added or removed.

```json
{
  "messageId": "<MESSAGE_UUID>",
  "roomCode": "K7M4XP",
  "emoji": "🔥",
  "action": "added",
  "reactions": {
    "🔥": ["<USER_UUID>"]
  }
}
```

### `typing:update`

Broadcast to other room members (excluding the typing user).

```json
{
  "roomCode": "K7M4XP",
  "userId": "<USER_UUID>",
  "username": "Alice",
  "isTyping": true,
  "typingUsers": [
    { "userId": "<USER_UUID>", "username": "Alice" }
  ]
}
```

### `poll:created` / `poll:updated`

Broadcast to a room when a poll is created or receives a vote.

```json
{
  "poll": {
    "id": "<POLL_UUID>",
    "roomId": "<ROOM_UUID>",
    "roomCode": "K7M4XP",
    "question": "Best runtime?",
    "createdBy": "<USER_UUID>",
    "createdByUsername": "Alice",
    "createdAt": "...",
    "isClosed": false,
    "totalVotes": 1,
    "options": [
      { "id": "<OPT_UUID>", "text": "Node.js", "votes": 1, "percentage": 100, "voters": ["<USER_UUID>"] }
    ]
  }
}
```

### `game:started` / `game:updated`

Broadcast to a room when a mini game starts or its state changes.

```json
{
  "game": {
    "id": "<GAME_UUID>",
    "roomId": "<ROOM_UUID>",
    "roomCode": "K7M4XP",
    "type": "truth_or_dare",
    "status": "active",
    "startedBy": "<USER_UUID>",
    "startedAt": "...",
    "updatedAt": "...",
    "truthOrDare": {
      "currentPlayerId": "<USER_UUID>",
      "currentPlayerUsername": "Bob",
      "choice": "truth",
      "prompt": "What is the most embarrassing bug you have ever shipped or caused?",
      "turnNumber": 1,
      "completedTurns": 0,
      "skippedTurns": 0
    }
  }
}
```

### `error`

Emitted to the offending socket whenever validation, authorization, or business rules fail.

```json
{
  "code": "FORBIDDEN",
  "message": "You can only edit your own messages"
}
```
