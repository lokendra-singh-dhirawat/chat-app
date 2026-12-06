import { AddressInfo } from 'net';
import { io as ioClient, Socket as ClientSocket } from 'socket.io-client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createVibeChatServer } from '../src/server';
import { SOCKET_EVENTS } from '../src/sockets/events';
import { memoryStore } from '../src/storage/memory.store';

function emitWithAck<T = any>(
  socket: ClientSocket,
  event: string,
  payload: unknown
): Promise<{ success: boolean; data?: T; error?: { code: string; message: string } }> {
  return new Promise((resolve) => {
    socket.emit(event, payload, (response: any) => resolve(response));
  });
}

function waitForEvent<T = any>(socket: ClientSocket, event: string, timeoutMs = 4000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for event "${event}"`));
    }, timeoutMs);

    socket.once(event, (data: T) => {
      clearTimeout(timer);
      resolve(data);
    });
  });
}

describe('VibeChat Real-Time Socket.IO Communication', () => {
  let baseUrl: string;
  let closeServer: () => Promise<void>;
  const activeClients: ClientSocket[] = [];

  function connectClient(token?: string): Promise<ClientSocket> {
    return new Promise((resolve, reject) => {
      const client = ioClient(baseUrl, {
        transports: ['websocket'],
        forceNew: true,
        ...(token ? { auth: { token } } : {}),
      });
      activeClients.push(client);
      client.once('connect', () => resolve(client));
      client.once('connect_error', reject);
    });
  }

  beforeAll(async () => {
    const { httpServer, io } = createVibeChatServer();
    await new Promise<void>((resolve) => httpServer.listen(0, resolve));
    const { port } = httpServer.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;
    closeServer = async () => {
      await new Promise<void>((resolve) => io.close(() => resolve()));
    };
  });

  beforeEach(() => {
    memoryStore.reset();
  });

  afterEach(() => {
    while (activeClients.length > 0) {
      const client = activeClients.pop();
      if (client?.connected) {
        client.disconnect();
      }
    }
  });

  afterAll(async () => {
    await closeServer();
  });

  it('broadcasts messages, replies, edits, deletions, and reactions between two clients in the same room', async () => {
    const alice = await connectClient();
    const bob = await connectClient();

    const aliceJoin = await emitWithAck(alice, SOCKET_EVENTS.CLIENT.USER_JOIN, {
      username: 'Alice',
    });
    expect(aliceJoin.success).toBe(true);

    const bobJoin = await emitWithAck(bob, SOCKET_EVENTS.CLIENT.USER_JOIN, {
      username: 'Bob',
    });
    expect(bobJoin.success).toBe(true);

    const created = await emitWithAck(alice, SOCKET_EVENTS.CLIENT.ROOM_CREATE, {
      name: 'Dev Chat',
    });
    expect(created.success).toBe(true);
    const roomCode = created.data.room.code;

    const aliceNotifiedJoin = waitForEvent(alice, SOCKET_EVENTS.SERVER.USER_JOINED);
    const bobRoomJoin = await emitWithAck(bob, SOCKET_EVENTS.CLIENT.ROOM_JOIN, {
      roomCode,
    });
    expect(bobRoomJoin.success).toBe(true);
    expect(bobRoomJoin.data.members.onlineCount).toBe(2);

    const joinedNotice = await aliceNotifiedJoin;
    expect(joinedNotice.user.username).toBe('Bob');

    // Alice sends a message -> Bob receives message:new
    const bobMsgPromise = waitForEvent(bob, SOCKET_EVENTS.SERVER.MESSAGE_NEW);
    const sendAck = await emitWithAck(alice, SOCKET_EVENTS.CLIENT.MESSAGE_SEND, {
      roomCode,
      content: 'Hey Bob!',
    });
    expect(sendAck.success).toBe(true);
    const sentMsg = sendAck.data.message;

    const bobReceived = await bobMsgPromise;
    expect(bobReceived.message.id).toBe(sentMsg.id);
    expect(bobReceived.message.content).toBe('Hey Bob!');
    expect(bobReceived.message.senderUsername).toBe('Alice');

    // Bob replies to Alice's message
    const aliceReplyPromise = waitForEvent(alice, SOCKET_EVENTS.SERVER.MESSAGE_NEW);
    const replyAck = await emitWithAck(bob, SOCKET_EVENTS.CLIENT.MESSAGE_SEND, {
      roomCode,
      content: 'Hi Alice!',
      replyTo: sentMsg.id,
    });
    expect(replyAck.success).toBe(true);
    const replyReceived = await aliceReplyPromise;
    expect(replyReceived.message.replyTo).toBe(sentMsg.id);

    // Bob reacts to Alice's message
    const aliceReactPromise = waitForEvent(alice, SOCKET_EVENTS.SERVER.MESSAGE_REACTION);
    const reactAck = await emitWithAck(bob, SOCKET_EVENTS.CLIENT.MESSAGE_REACT, {
      messageId: sentMsg.id,
      emoji: '🔥',
    });
    expect(reactAck.success).toBe(true);
    const reactEvent = await aliceReactPromise;
    expect(reactEvent.reactions['🔥']).toContain(bobJoin.data.user.id);

    // Bob cannot edit Alice's message (unauthorized)
    const unauthorizedEdit = await emitWithAck(bob, SOCKET_EVENTS.CLIENT.MESSAGE_EDIT, {
      messageId: sentMsg.id,
      content: 'Hacked',
    });
    expect(unauthorizedEdit.success).toBe(false);
    expect(unauthorizedEdit.error?.code).toBe('FORBIDDEN');

    // Alice edits her message -> Bob receives message:updated
    const bobEditPromise = waitForEvent(bob, SOCKET_EVENTS.SERVER.MESSAGE_UPDATED);
    const editAck = await emitWithAck(alice, SOCKET_EVENTS.CLIENT.MESSAGE_EDIT, {
      messageId: sentMsg.id,
      content: 'Hey Bob! (edited)',
    });
    expect(editAck.success).toBe(true);
    const editEvent = await bobEditPromise;
    expect(editEvent.message.content).toBe('Hey Bob! (edited)');
    expect(editEvent.message.editedAt).toBeTruthy();

    // Alice deletes her message -> Bob receives message:deleted
    const bobDeletePromise = waitForEvent(bob, SOCKET_EVENTS.SERVER.MESSAGE_DELETED);
    const deleteAck = await emitWithAck(alice, SOCKET_EVENTS.CLIENT.MESSAGE_DELETE, {
      messageId: sentMsg.id,
    });
    expect(deleteAck.success).toBe(true);
    const deleteEvent = await bobDeletePromise;
    expect(deleteEvent.messageId).toBe(sentMsg.id);
  });

  it('broadcasts typing indicators to other room members and never back to the sender', async () => {
    const alice = await connectClient();
    const bob = await connectClient();

    await emitWithAck(alice, SOCKET_EVENTS.CLIENT.USER_JOIN, { username: 'Alice' });
    await emitWithAck(bob, SOCKET_EVENTS.CLIENT.USER_JOIN, { username: 'Bob' });

    const created = await emitWithAck(alice, SOCKET_EVENTS.CLIENT.ROOM_CREATE, {
      name: 'Typing Room',
    });
    const roomCode = created.data.room.code;
    await emitWithAck(bob, SOCKET_EVENTS.CLIENT.ROOM_JOIN, { roomCode });

    let aliceReceivedOwnTyping = false;
    alice.on(SOCKET_EVENTS.SERVER.TYPING_UPDATE, () => {
      aliceReceivedOwnTyping = true;
    });

    const bobTypingStart = waitForEvent(bob, SOCKET_EVENTS.SERVER.TYPING_UPDATE);
    await emitWithAck(alice, SOCKET_EVENTS.CLIENT.TYPING_START, { roomCode });
    const startEvent = await bobTypingStart;
    expect(startEvent.isTyping).toBe(true);
    expect(startEvent.username).toBe('Alice');

    const bobTypingStop = waitForEvent(bob, SOCKET_EVENTS.SERVER.TYPING_UPDATE);
    await emitWithAck(alice, SOCKET_EVENTS.CLIENT.TYPING_STOP, { roomCode });
    const stopEvent = await bobTypingStop;
    expect(stopEvent.isTyping).toBe(false);
    expect(stopEvent.typingUsers).toHaveLength(0);

    // Give event loop a brief tick to confirm sender never got typing:update
    await new Promise((r) => setTimeout(r, 80));
    expect(aliceReceivedOwnTyping).toBe(false);
  });

  it('handles online presence, disconnect notifications, token reconnection, and empty room cleanup', async () => {
    const alice = await connectClient();
    const bob = await connectClient();

    await emitWithAck(alice, SOCKET_EVENTS.CLIENT.USER_JOIN, { username: 'Alice' });
    const bobJoin = await emitWithAck(bob, SOCKET_EVENTS.CLIENT.USER_JOIN, {
      username: 'Bob',
    });
    const bobToken = bobJoin.data.token;

    const created = await emitWithAck(alice, SOCKET_EVENTS.CLIENT.ROOM_CREATE, {
      name: 'Presence Room',
    });
    const roomCode = created.data.room.code;

    const membersAfterJoin = waitForEvent(alice, SOCKET_EVENTS.SERVER.ROOM_MEMBERS);
    await emitWithAck(bob, SOCKET_EVENTS.CLIENT.ROOM_JOIN, { roomCode });
    const joinedMembers = await membersAfterJoin;
    expect(joinedMembers.onlineCount).toBe(2);

    // Bob disconnects -> Alice receives user:left and updated onlineCount = 1
    const leftPromise = waitForEvent(alice, SOCKET_EVENTS.SERVER.USER_LEFT);
    const membersAfterDisconnect = waitForEvent(alice, SOCKET_EVENTS.SERVER.ROOM_MEMBERS);
    bob.disconnect();

    const leftEvent = await leftPromise;
    expect(leftEvent.username).toBe('Bob');
    expect(leftEvent.reason).toBe('disconnected');

    const membersEvent = await membersAfterDisconnect;
    expect(membersEvent.onlineCount).toBe(1);
    expect(membersEvent.totalCount).toBe(2);

    // Bob reconnects with his signed token -> Alice sees onlineCount = 2 again
    const membersAfterReconnect = waitForEvent(alice, SOCKET_EVENTS.SERVER.ROOM_MEMBERS);
    const bobReconnected = await connectClient(bobToken);
    const reconnectedMembers = await membersAfterReconnect;
    expect(reconnectedMembers.onlineCount).toBe(2);

    // Both leave -> room is automatically cleaned up
    await emitWithAck(bobReconnected, SOCKET_EVENTS.CLIENT.ROOM_LEAVE, { roomCode });
    const aliceLeave = await emitWithAck(alice, SOCKET_EVENTS.CLIENT.ROOM_LEAVE, {
      roomCode,
    });
    expect(aliceLeave.success).toBe(true);
    expect(aliceLeave.data.roomDeleted).toBe(true);
    expect(memoryStore.rooms.has(roomCode)).toBe(false);
  });

  it('rejects empty messages and unauthenticated socket operations', async () => {
    const unauth = await connectClient();
    const res = await emitWithAck(unauth, SOCKET_EVENTS.CLIENT.ROOM_CREATE, {
      name: 'Should Fail',
    });
    expect(res.success).toBe(false);
    expect(res.error?.code).toBe('UNAUTHORIZED');

    await emitWithAck(unauth, SOCKET_EVENTS.CLIENT.USER_JOIN, { username: 'Tester' });
    const room = await emitWithAck(unauth, SOCKET_EVENTS.CLIENT.ROOM_CREATE, {
      name: 'Valid Room',
    });
    const emptyMsg = await emitWithAck(unauth, SOCKET_EVENTS.CLIENT.MESSAGE_SEND, {
      roomCode: room.data.room.code,
      content: '    ',
    });
    expect(emptyMsg.success).toBe(false);
    expect(emptyMsg.error?.code).toBe('VALIDATION_ERROR');
  });
});
