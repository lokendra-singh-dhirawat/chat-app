import { AddressInfo } from 'net';
import { io as ioClient, Socket as ClientSocket } from 'socket.io-client';
import request from 'supertest';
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

describe('VibeChat Polls & Mini Games', () => {
  let baseUrl: string;
  let app: ReturnType<typeof createVibeChatServer>['app'];
  let closeServer: () => Promise<void>;
  const activeClients: ClientSocket[] = [];

  function connectClient(): Promise<ClientSocket> {
    return new Promise((resolve, reject) => {
      const client = ioClient(baseUrl, {
        transports: ['websocket'],
        forceNew: true,
      });
      activeClients.push(client);
      client.once('connect', () => resolve(client));
      client.once('connect_error', reject);
    });
  }

  beforeAll(async () => {
    const server = createVibeChatServer();
    app = server.app;
    await new Promise<void>((resolve) => server.httpServer.listen(0, resolve));
    const { port } = server.httpServer.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;
    closeServer = async () => {
      await new Promise<void>((resolve) => server.io.close(() => resolve()));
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

  it('creates polls, votes, prevents duplicate votes, allows changing votes, and blocks non-members', async () => {
    const alice = await connectClient();
    const bob = await connectClient();
    const outsider = await connectClient();

    const aliceJoin = await emitWithAck(alice, SOCKET_EVENTS.CLIENT.USER_JOIN, {
      username: 'Alice',
    });
    await emitWithAck(bob, SOCKET_EVENTS.CLIENT.USER_JOIN, { username: 'Bob' });
    const outsiderJoin = await emitWithAck(outsider, SOCKET_EVENTS.CLIENT.USER_JOIN, {
      username: 'Outsider',
    });

    const room = await emitWithAck(alice, SOCKET_EVENTS.CLIENT.ROOM_CREATE, {
      name: 'Poll Room',
    });
    const roomCode = room.data.room.code;
    await emitWithAck(bob, SOCKET_EVENTS.CLIENT.ROOM_JOIN, { roomCode });

    const bobPollCreated = waitForEvent(bob, SOCKET_EVENTS.SERVER.POLL_CREATED);
    const pollAck = await emitWithAck(alice, SOCKET_EVENTS.CLIENT.POLL_CREATE, {
      roomCode,
      question: 'Best backend runtime?',
      options: ['Node.js', 'Deno', 'Bun'],
    });
    expect(pollAck.success).toBe(true);
    const poll = pollAck.data.poll;
    expect(poll.options).toHaveLength(3);

    const createdEvent = await bobPollCreated;
    expect(createdEvent.poll.id).toBe(poll.id);

    const opt0 = poll.options[0].id;
    const opt1 = poll.options[1].id;

    // Bob votes for Node.js
    const alicePollUpdated = waitForEvent(alice, SOCKET_EVENTS.SERVER.POLL_UPDATED);
    const vote1 = await emitWithAck(bob, SOCKET_EVENTS.CLIENT.POLL_VOTE, {
      pollId: poll.id,
      optionId: opt0,
    });
    expect(vote1.success).toBe(true);
    expect(vote1.data.poll.totalVotes).toBe(1);
    await alicePollUpdated;

    // Bob tries duplicate vote for same option -> rejected
    const dupVote = await emitWithAck(bob, SOCKET_EVENTS.CLIENT.POLL_VOTE, {
      pollId: poll.id,
      optionId: opt0,
    });
    expect(dupVote.success).toBe(false);
    expect(dupVote.error?.code).toBe('DUPLICATE_VOTE');

    // Bob changes vote to Deno -> succeeds, totalVotes stays 1
    const changeVote = await emitWithAck(bob, SOCKET_EVENTS.CLIENT.POLL_VOTE, {
      pollId: poll.id,
      optionId: opt1,
    });
    expect(changeVote.success).toBe(true);
    expect(changeVote.data.poll.totalVotes).toBe(1);
    expect(changeVote.data.poll.options[0].votes).toBe(0);
    expect(changeVote.data.poll.options[1].votes).toBe(1);

    // Outsider cannot vote via REST
    const outsiderVote = await request(app)
      .post(`/api/polls/${poll.id}/vote`)
      .set('Authorization', `Bearer ${outsiderJoin.data.token}`)
      .send({ optionId: opt0 });
    expect(outsiderVote.status).toBe(403);
    expect(outsiderVote.body.error.code).toBe('NOT_A_ROOM_MEMBER');

    // Alice can fetch poll results via REST
    const getPoll = await request(app)
      .get(`/api/polls/${poll.id}`)
      .set('Authorization', `Bearer ${aliceJoin.data.token}`);
    expect(getPoll.status).toBe(200);
    expect(getPoll.body.data.poll.totalVotes).toBe(1);
  });

  it('runs a full Truth or Dare game flow with turn enforcement, skip, and completion', async () => {
    const alice = await connectClient();
    const bob = await connectClient();

    const aliceJoin = await emitWithAck(alice, SOCKET_EVENTS.CLIENT.USER_JOIN, {
      username: 'Alice',
    });
    const bobJoin = await emitWithAck(bob, SOCKET_EVENTS.CLIENT.USER_JOIN, {
      username: 'Bob',
    });

    const room = await emitWithAck(alice, SOCKET_EVENTS.CLIENT.ROOM_CREATE, {
      name: 'Game Room',
    });
    const roomCode = room.data.room.code;
    await emitWithAck(bob, SOCKET_EVENTS.CLIENT.ROOM_JOIN, { roomCode });

    const bobStarted = waitForEvent(bob, SOCKET_EVENTS.SERVER.GAME_STARTED);
    const startAck = await emitWithAck(alice, SOCKET_EVENTS.CLIENT.GAME_START, {
      roomCode,
      gameType: 'truth_or_dare',
    });
    expect(startAck.success).toBe(true);
    const game = startAck.data.game;
    expect(game.type).toBe('truth_or_dare');
    await bobStarted;

    const selectedIsAlice =
      game.truthOrDare.currentPlayerId === aliceJoin.data.user.id;
    const activeSocket = selectedIsAlice ? alice : bob;
    const waitingSocket = selectedIsAlice ? bob : alice;

    // Non-selected player cannot choose
    const wrongTurn = await emitWithAck(waitingSocket, SOCKET_EVENTS.CLIENT.GAME_ACTION, {
      roomCode,
      gameId: game.id,
      action: 'choose',
      choice: 'truth',
    });
    expect(wrongTurn.success).toBe(false);
    expect(wrongTurn.error?.code).toBe('NOT_YOUR_TURN');

    // Selected player chooses truth -> prompt is generated
    const chooseAck = await emitWithAck(activeSocket, SOCKET_EVENTS.CLIENT.GAME_ACTION, {
      roomCode,
      gameId: game.id,
      action: 'choose',
      choice: 'truth',
    });
    expect(chooseAck.success).toBe(true);
    expect(chooseAck.data.game.truthOrDare.choice).toBe('truth');
    expect(chooseAck.data.game.truthOrDare.prompt).toBeTruthy();

    // Selected player completes turn -> turn advances to the other player
    const completeAck = await emitWithAck(
      activeSocket,
      SOCKET_EVENTS.CLIENT.GAME_ACTION,
      {
        roomCode,
        gameId: game.id,
        action: 'complete',
      }
    );
    expect(completeAck.success).toBe(true);
    expect(completeAck.data.game.truthOrDare.completedTurns).toBe(1);
    expect(completeAck.data.game.truthOrDare.turnNumber).toBe(2);
    expect(completeAck.data.game.truthOrDare.currentPlayerId).toBe(
      selectedIsAlice ? bobJoin.data.user.id : aliceJoin.data.user.id
    );

    // Next player skips turn
    const skipAck = await emitWithAck(waitingSocket, SOCKET_EVENTS.CLIENT.GAME_ACTION, {
      roomCode,
      gameId: game.id,
      action: 'skip',
    });
    expect(skipAck.success).toBe(true);
    expect(skipAck.data.game.truthOrDare.skippedTurns).toBe(1);

    // Starter ends game
    const endAck = await emitWithAck(alice, SOCKET_EVENTS.CLIENT.GAME_ACTION, {
      roomCode,
      gameId: game.id,
      action: 'end',
    });
    expect(endAck.success).toBe(true);
    expect(endAck.data.game.status).toBe('ended');
  });

  it('runs a Quick Trivia game, tracks scores, prevents duplicate answers, and finishes automatically', async () => {
    const alice = await connectClient();
    const bob = await connectClient();

    await emitWithAck(alice, SOCKET_EVENTS.CLIENT.USER_JOIN, { username: 'Alice' });
    await emitWithAck(bob, SOCKET_EVENTS.CLIENT.USER_JOIN, { username: 'Bob' });

    const room = await emitWithAck(alice, SOCKET_EVENTS.CLIENT.ROOM_CREATE, {
      name: 'Trivia Room',
    });
    const roomCode = room.data.room.code;
    await emitWithAck(bob, SOCKET_EVENTS.CLIENT.ROOM_JOIN, { roomCode });

    const startAck = await emitWithAck(alice, SOCKET_EVENTS.CLIENT.GAME_START, {
      roomCode,
      gameType: 'trivia',
      totalRounds: 2,
    });
    expect(startAck.success).toBe(true);
    const game = startAck.data.game;
    expect(game.trivia.currentRound).toBe(1);
    expect(game.trivia.totalRounds).toBe(2);
    expect(game.trivia.currentQuestion.options).toHaveLength(4);
    // Correct answer should not be leaked in public question
    expect(game.trivia.currentQuestion.correctOptionIndex).toBeUndefined();

    // Alice answers round 1
    const r1Alice = await emitWithAck(alice, SOCKET_EVENTS.CLIENT.GAME_ACTION, {
      roomCode,
      gameId: game.id,
      action: 'answer',
      optionIndex: 0,
    });
    expect(r1Alice.success).toBe(true);
    expect(r1Alice.data.game.trivia.currentRound).toBe(1);

    // Alice cannot answer round 1 twice
    const dupAnswer = await emitWithAck(alice, SOCKET_EVENTS.CLIENT.GAME_ACTION, {
      roomCode,
      gameId: game.id,
      action: 'answer',
      optionIndex: 1,
    });
    expect(dupAnswer.success).toBe(false);
    expect(dupAnswer.error?.code).toBe('ALREADY_ANSWERED');

    // Bob answers round 1 -> auto-advances to round 2 and reveals round 1 result
    const r1Bob = await emitWithAck(bob, SOCKET_EVENTS.CLIENT.GAME_ACTION, {
      roomCode,
      gameId: game.id,
      action: 'answer',
      optionIndex: 1,
    });
    expect(r1Bob.success).toBe(true);
    expect(r1Bob.data.game.trivia.currentRound).toBe(2);
    expect(r1Bob.data.game.trivia.lastRoundResult.round).toBe(1);
    expect(r1Bob.data.game.trivia.lastRoundResult.correctAnswer).toBeTruthy();

    // Both answer round 2 -> game automatically ends
    await emitWithAck(alice, SOCKET_EVENTS.CLIENT.GAME_ACTION, {
      roomCode,
      gameId: game.id,
      action: 'answer',
      optionIndex: 2,
    });
    const r2Bob = await emitWithAck(bob, SOCKET_EVENTS.CLIENT.GAME_ACTION, {
      roomCode,
      gameId: game.id,
      action: 'answer',
      optionIndex: 3,
    });
    expect(r2Bob.success).toBe(true);
    expect(r2Bob.data.game.status).toBe('ended');
    expect(r2Bob.data.game.trivia.scores).toHaveLength(2);
  });
});
