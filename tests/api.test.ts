import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { messageService } from '../src/modules/messages/message.service';
import { memoryStore } from '../src/storage/memory.store';

describe('VibeChat REST API', () => {
  const app = createApp();

  beforeEach(() => {
    memoryStore.reset();
  });

  it('GET /api/health returns healthy status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.stats).toEqual({
      users: 0,
      rooms: 0,
      messages: 0,
      polls: 0,
      activeGames: 0,
    });
  });

  it('creates a user, issues a signed token, and updates own username', async () => {
    const joinRes = await request(app)
      .post('/api/users/join')
      .send({ username: 'Alice' });

    expect(joinRes.status).toBe(201);
    expect(joinRes.body.success).toBe(true);
    expect(joinRes.body.data.user.username).toBe('Alice');
    expect(joinRes.body.data.user.id).toBeTruthy();
    expect(joinRes.body.data.token).toBeTruthy();

    const { user, token } = joinRes.body.data;

    const updateRes = await request(app)
      .patch(`/api/users/${user.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ username: 'AliceUpdated' });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.success).toBe(true);
    expect(updateRes.body.data.user.username).toBe('AliceUpdated');
  });

  it('prevents impersonating another user when updating username', async () => {
    const alice = await request(app)
      .post('/api/users/join')
      .send({ username: 'Alice' });
    const bob = await request(app)
      .post('/api/users/join')
      .send({ username: 'Bob' });

    const res = await request(app)
      .patch(`/api/users/${alice.body.data.user.id}`)
      .set('Authorization', `Bearer ${bob.body.data.token}`)
      .send({ username: 'HackedAlice' });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('creates rooms with 6-char codes, joins rooms, prevents duplicate usernames, and handles invalid rooms', async () => {
    const alice = await request(app)
      .post('/api/users/join')
      .send({ username: 'Alice' });
    const bob = await request(app)
      .post('/api/users/join')
      .send({ username: 'Bob' });
    const aliceDup = await request(app)
      .post('/api/users/join')
      .send({ username: 'alice' });

    const createRes = await request(app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${alice.body.data.token}`)
      .send({ name: 'General Lounge', description: 'Hangout room' });

    expect(createRes.status).toBe(201);
    const roomCode: string = createRes.body.data.room.code;
    expect(roomCode).toMatch(/^[A-Z0-9]{6}$/);

    // Bob joins room
    const joinRes = await request(app)
      .post('/api/rooms/join')
      .set('Authorization', `Bearer ${bob.body.data.token}`)
      .send({ roomCode });
    expect(joinRes.status).toBe(200);
    expect(joinRes.body.data.members.totalCount).toBe(2);

    // Duplicate username in same room rejected
    const dupRes = await request(app)
      .post('/api/rooms/join')
      .set('Authorization', `Bearer ${aliceDup.body.data.token}`)
      .send({ roomCode });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('DUPLICATE_USERNAME');

    // Non-existent room rejected
    const missingRes = await request(app)
      .post('/api/rooms/join')
      .set('Authorization', `Bearer ${bob.body.data.token}`)
      .send({ roomCode: 'ZZZZ99' });
    expect(missingRes.status).toBe(404);
    expect(missingRes.body.error.code).toBe('ROOM_NOT_FOUND');

    // Invalid room code format rejected
    const invalidRes = await request(app)
      .get('/api/rooms/bad-code')
      .set('Authorization', `Bearer ${bob.body.data.token}`);
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.error.code).toBe('VALIDATION_ERROR');

    // Retrieve room details & members
    const detailsRes = await request(app)
      .get(`/api/rooms/${roomCode}`)
      .set('Authorization', `Bearer ${alice.body.data.token}`);
    expect(detailsRes.status).toBe(200);
    expect(detailsRes.body.data.room.name).toBe('General Lounge');

    const membersRes = await request(app)
      .get(`/api/rooms/${roomCode}/members`)
      .set('Authorization', `Bearer ${bob.body.data.token}`);
    expect(membersRes.status).toBe(200);
    expect(membersRes.body.data.members).toHaveLength(2);
  });

  it('allows admin to remove a member and blocks non-admin removal', async () => {
    const admin = await request(app)
      .post('/api/users/join')
      .send({ username: 'Admin' });
    const member = await request(app)
      .post('/api/users/join')
      .send({ username: 'Member' });

    const roomRes = await request(app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${admin.body.data.token}`)
      .send({ name: 'Moderated Room' });
    const roomCode = roomRes.body.data.room.code;

    await request(app)
      .post('/api/rooms/join')
      .set('Authorization', `Bearer ${member.body.data.token}`)
      .send({ roomCode });

    // Non-admin attempts to kick admin -> 403
    const forbiddenKick = await request(app)
      .delete(`/api/rooms/${roomCode}/members/${admin.body.data.user.id}`)
      .set('Authorization', `Bearer ${member.body.data.token}`);
    expect(forbiddenKick.status).toBe(403);
    expect(forbiddenKick.body.error.code).toBe('FORBIDDEN');

    // Admin kicks member -> 200
    const kickRes = await request(app)
      .delete(`/api/rooms/${roomCode}/members/${member.body.data.user.id}`)
      .set('Authorization', `Bearer ${admin.body.data.token}`);
    expect(kickRes.status).toBe(200);
    expect(kickRes.body.data.members.totalCount).toBe(1);
  });

  it('edits and deletes own messages via REST while blocking unauthorized edits/deletes', async () => {
    const alice = await request(app)
      .post('/api/users/join')
      .send({ username: 'Alice' });
    const bob = await request(app)
      .post('/api/users/join')
      .send({ username: 'Bob' });

    const roomRes = await request(app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${alice.body.data.token}`)
      .send({ name: 'Chat Room' });
    const roomCode = roomRes.body.data.room.code;

    await request(app)
      .post('/api/rooms/join')
      .set('Authorization', `Bearer ${bob.body.data.token}`)
      .send({ roomCode });

    const msg = messageService.sendMessage(
      alice.body.data.user.id,
      roomCode,
      'Hello world'
    );

    // Bob cannot edit Alice's message
    const forbiddenEdit = await request(app)
      .patch(`/api/messages/${msg.id}`)
      .set('Authorization', `Bearer ${bob.body.data.token}`)
      .send({ content: 'Tampered' });
    expect(forbiddenEdit.status).toBe(403);

    // Alice edits her own message
    const editRes = await request(app)
      .patch(`/api/messages/${msg.id}`)
      .set('Authorization', `Bearer ${alice.body.data.token}`)
      .send({ content: 'Hello edited world' });
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.message.content).toBe('Hello edited world');
    expect(editRes.body.data.message.editedAt).toBeTruthy();

    // Retrieve room message history
    const historyRes = await request(app)
      .get(`/api/rooms/${roomCode}/messages`)
      .set('Authorization', `Bearer ${bob.body.data.token}`);
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.data.messages).toHaveLength(1);
    expect(historyRes.body.data.messages[0].content).toBe('Hello edited world');

    // Bob cannot delete Alice's message
    const forbiddenDelete = await request(app)
      .delete(`/api/messages/${msg.id}`)
      .set('Authorization', `Bearer ${bob.body.data.token}`);
    expect(forbiddenDelete.status).toBe(403);

    // Alice deletes her own message
    const deleteRes = await request(app)
      .delete(`/api/messages/${msg.id}`)
      .set('Authorization', `Bearer ${alice.body.data.token}`);
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.data.messageId).toBe(msg.id);
  });

  it('rejects missing/tampered tokens and malformed JSON gracefully', async () => {
    const noToken = await request(app)
      .post('/api/rooms')
      .send({ name: 'No Auth Room' });
    expect(noToken.status).toBe(401);
    expect(noToken.body.error.code).toBe('UNAUTHORIZED');

    const badToken = await request(app)
      .post('/api/rooms')
      .set('Authorization', 'Bearer invalid.token.value')
      .send({ name: 'Bad Auth Room' });
    expect(badToken.status).toBe(401);
    expect(badToken.body.error.code).toBe('UNAUTHORIZED');

    const badJson = await request(app)
      .post('/api/users/join')
      .set('Content-Type', 'application/json')
      .send('{"username":');
    expect(badJson.status).toBe(400);
    expect(badJson.body.error.code).toBe('INVALID_JSON');
  });
});
