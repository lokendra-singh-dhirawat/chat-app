import { GameSession, Message, Poll, PollVote, Room, User } from '../types';

export class MemoryStore {
  public readonly users = new Map<string, User>();
  public readonly rooms = new Map<string, Room>(); // keyed by roomCode
  public readonly messages = new Map<string, Message>(); // keyed by messageId
  public readonly roomMessages = new Map<string, string[]>(); // roomCode -> messageIds in chronological order
  public readonly polls = new Map<string, Poll>(); // keyed by pollId
  public readonly roomPolls = new Map<string, string[]>(); // roomCode -> pollIds
  public readonly votes = new Map<string, Map<string, PollVote>>(); // pollId -> (userId -> PollVote)
  public readonly games = new Map<string, GameSession>(); // keyed by gameId
  public readonly roomActiveGame = new Map<string, string>(); // roomCode -> active gameId
  public readonly typingUsers = new Map<string, Set<string>>(); // roomCode -> Set<userId>
  public readonly cleanupTimers = new Map<string, NodeJS.Timeout>(); // roomCode -> timer

  public reset(): void {
    for (const timer of this.cleanupTimers.values()) {
      clearTimeout(timer);
    }
    this.cleanupTimers.clear();
    this.users.clear();
    this.rooms.clear();
    this.messages.clear();
    this.roomMessages.clear();
    this.polls.clear();
    this.roomPolls.clear();
    this.votes.clear();
    this.games.clear();
    this.roomActiveGame.clear();
    this.typingUsers.clear();
  }
}

export const memoryStore = new MemoryStore();
