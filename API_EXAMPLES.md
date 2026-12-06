# VibeChat REST API Examples

Base URL: `http://localhost:4000`

All authenticated requests include:

```http
Authorization: Bearer <SESSION_TOKEN>
```

---

## 1. Health Check

### Request

```bash
curl http://localhost:4000/api/health
```

### Response (`200 OK`)

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "uptimeSeconds": 12,
    "timestamp": "2026-12-06T16:45:00.000Z",
    "stats": {
      "users": 2,
      "rooms": 1,
      "messages": 4,
      "polls": 1,
      "activeGames": 0
    }
  },
  "message": "VibeChat backend is healthy"
}
```

---

## 2. Users

### Join (`POST /api/users/join`)

```bash
curl -X POST http://localhost:4000/api/users/join \
  -H "Content-Type: application/json" \
  -d '{"username": "Alice"}'
```

Response (`201 Created`):

```json
{
  "success": true,
  "data": {
    "user": {
      "id": "8f1d2e34-6c5b-4a8e-9c0f-1234567890ab",
      "username": "Alice",
      "isOnline": false,
      "createdAt": "2026-12-06T16:45:05.000Z",
      "updatedAt": "2026-12-06T16:45:05.000Z"
    },
    "token": "<HMAC_SIGNED_SESSION_TOKEN>"
  },
  "message": "User joined successfully"
}
```

### Update Username (`PATCH /api/users/:userId`)

```bash
curl -X PATCH http://localhost:4000/api/users/8f1d2e34-6c5b-4a8e-9c0f-1234567890ab \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"username": "AliceDev"}'
```

Response (`200 OK`):

```json
{
  "success": true,
  "data": {
    "user": {
      "id": "8f1d2e34-6c5b-4a8e-9c0f-1234567890ab",
      "username": "AliceDev",
      "isOnline": false,
      "createdAt": "2026-12-06T16:45:05.000Z",
      "updatedAt": "2026-12-06T16:46:10.000Z"
    }
  },
  "message": "Username updated successfully"
}
```

---

## 3. Rooms

### Create Room (`POST /api/rooms`)

```bash
curl -X POST http://localhost:4000/api/rooms \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"name": "General Lounge", "description": "Daily chat"}'
```

Response (`201 Created`):

```json
{
  "success": true,
  "data": {
    "room": {
      "id": "2c8c2a1b-1111-4222-8333-444455556666",
      "code": "K7M4XP",
      "name": "General Lounge",
      "description": "Daily chat",
      "adminId": "8f1d2e34-6c5b-4a8e-9c0f-1234567890ab",
      "memberCount": 1,
      "onlineCount": 0,
      "createdAt": "2026-12-06T16:46:20.000Z",
      "updatedAt": "2026-12-06T16:46:20.000Z"
    },
    "members": {
      "roomId": "2c8c2a1b-1111-4222-8333-444455556666",
      "roomCode": "K7M4XP",
      "adminId": "8f1d2e34-6c5b-4a8e-9c0f-1234567890ab",
      "members": [
        {
          "id": "8f1d2e34-6c5b-4a8e-9c0f-1234567890ab",
          "username": "AliceDev",
          "isOnline": false,
          "isAdmin": true,
          "createdAt": "2026-12-06T16:45:05.000Z",
          "updatedAt": "2026-12-06T16:46:10.000Z"
        }
      ],
      "onlineCount": 0,
      "totalCount": 1
    }
  },
  "message": "Room created successfully"
}
```

### Join Room (`POST /api/rooms/join`)

```bash
curl -X POST http://localhost:4000/api/rooms/join \
  -H "Authorization: Bearer <BOB_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"roomCode": "K7M4XP"}'
```

### Get Room Details (`GET /api/rooms/:roomCode`)

```bash
curl http://localhost:4000/api/rooms/K7M4XP \
  -H "Authorization: Bearer <TOKEN>"
```

### Get Room Members (`GET /api/rooms/:roomCode/members`)

```bash
curl http://localhost:4000/api/rooms/K7M4XP/members \
  -H "Authorization: Bearer <TOKEN>"
```

### Get Room Message History (`GET /api/rooms/:roomCode/messages`)

```bash
curl "http://localhost:4000/api/rooms/K7M4XP/messages?limit=50" \
  -H "Authorization: Bearer <TOKEN>"
```

### Remove Member — Admin Only (`DELETE /api/rooms/:roomCode/members/:userId`)

```bash
curl -X DELETE http://localhost:4000/api/rooms/K7M4XP/members/<BOB_USER_ID> \
  -H "Authorization: Bearer <ADMIN_TOKEN>"
```

---

## 4. Messages

### Edit Own Message (`PATCH /api/messages/:messageId`)

```bash
curl -X PATCH http://localhost:4000/api/messages/<MESSAGE_ID> \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"content": "Updated message content"}'
```

Response (`200 OK`):

```json
{
  "success": true,
  "data": {
    "message": {
      "id": "<MESSAGE_ID>",
      "roomId": "<ROOM_ID>",
      "roomCode": "K7M4XP",
      "senderId": "<USER_ID>",
      "senderUsername": "AliceDev",
      "content": "Updated message content",
      "type": "text",
      "timestamp": "2026-12-06T16:47:00.000Z",
      "editedAt": "2026-12-06T16:48:00.000Z",
      "reactions": {}
    }
  },
  "message": "Message updated successfully"
}
```

### Delete Own Message (`DELETE /api/messages/:messageId`)

```bash
curl -X DELETE http://localhost:4000/api/messages/<MESSAGE_ID> \
  -H "Authorization: Bearer <TOKEN>"
```

---

## 5. Polls

### Create Poll (`POST /api/rooms/:roomCode/polls`)

```bash
curl -X POST http://localhost:4000/api/rooms/K7M4XP/polls \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "question": "What should we play next?",
    "options": ["Truth or Dare", "Quick Trivia"]
  }'
```

### Vote on Poll (`POST /api/polls/:pollId/vote`)

```bash
curl -X POST http://localhost:4000/api/polls/<POLL_ID>/vote \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"optionId": "<OPTION_ID>"}'
```

### Get Poll Results (`GET /api/polls/:pollId`)

```bash
curl http://localhost:4000/api/polls/<POLL_ID> \
  -H "Authorization: Bearer <TOKEN>"
```

Response (`200 OK`):

```json
{
  "success": true,
  "data": {
    "poll": {
      "id": "<POLL_ID>",
      "roomId": "<ROOM_ID>",
      "roomCode": "K7M4XP",
      "question": "What should we play next?",
      "createdBy": "<USER_ID>",
      "createdByUsername": "AliceDev",
      "createdAt": "2026-12-06T16:49:00.000Z",
      "isClosed": false,
      "totalVotes": 1,
      "options": [
        {
          "id": "<OPT_1_ID>",
          "text": "Truth or Dare",
          "votes": 1,
          "percentage": 100,
          "voters": ["<USER_ID>"]
        },
        {
          "id": "<OPT_2_ID>",
          "text": "Quick Trivia",
          "votes": 0,
          "percentage": 0,
          "voters": []
        }
      ]
    }
  },
  "message": "Poll retrieved successfully"
}
```

---

## 6. Error Response Example

```json
{
  "success": false,
  "error": {
    "code": "ROOM_NOT_FOUND",
    "message": "The requested room does not exist"
  }
}
```
