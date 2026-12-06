export interface User {
  id: string;
  username: string;
  socketId: string | null;
  isOnline: boolean;
  rooms: Set<string>; // roomCodes
  createdAt: string;
  updatedAt: string;
}

export interface PublicUser {
  id: string;
  username: string;
  isOnline: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RoomMember extends PublicUser {
  isAdmin: boolean;
}

export interface Room {
  id: string;
  code: string;
  name: string;
  description?: string;
  adminId: string;
  memberIds: Set<string>;
  createdAt: string;
  updatedAt: string;
}

export interface PublicRoom {
  id: string;
  code: string;
  name: string;
  description?: string;
  adminId: string;
  memberCount: number;
  onlineCount: number;
  createdAt: string;
  updatedAt: string;
}

export type MessageType = 'text' | 'system';

export interface Message {
  id: string;
  roomId: string;
  roomCode: string;
  senderId: string;
  senderUsername: string;
  content: string;
  type: MessageType;
  timestamp: string;
  replyTo?: string;
  editedAt?: string;
  reactions: Record<string, string[]>; // emoji -> userIds
}

export interface PollOption {
  id: string;
  text: string;
}

export interface Poll {
  id: string;
  roomId: string;
  roomCode: string;
  question: string;
  options: PollOption[];
  createdBy: string;
  createdByUsername: string;
  createdAt: string;
  isClosed: boolean;
}

export interface PollVote {
  pollId: string;
  userId: string;
  optionId: string;
  votedAt: string;
}

export interface PollOptionResult {
  id: string;
  text: string;
  votes: number;
  percentage: number;
  voters: string[];
}

export interface PollResult {
  id: string;
  roomId: string;
  roomCode: string;
  question: string;
  createdBy: string;
  createdByUsername: string;
  createdAt: string;
  isClosed: boolean;
  totalVotes: number;
  options: PollOptionResult[];
}

export type GameType = 'truth_or_dare' | 'trivia';
export type GameStatus = 'active' | 'ended';

export interface TruthOrDareState {
  currentPlayerId: string;
  currentPlayerUsername: string;
  choice: 'truth' | 'dare' | null;
  prompt: string | null;
  turnNumber: number;
  completedTurns: number;
  skippedTurns: number;
  usedPromptIndices: {
    truth: number[];
    dare: number[];
  };
}

export interface TriviaQuestion {
  id: string;
  question: string;
  options: string[];
  correctOptionIndex: number;
  category: string;
}

export interface PublicTriviaQuestion {
  id: string;
  question: string;
  options: string[];
  category: string;
}

export interface TriviaRoundResult {
  round: number;
  question: string;
  correctOptionIndex: number;
  correctAnswer: string;
  playerAnswers: Record<
    string,
    {
      username: string;
      optionIndex: number;
      isCorrect: boolean;
    }
  >;
}

export interface TriviaState {
  currentRound: number;
  totalRounds: number;
  questionIds: string[];
  currentAnswers: Record<string, number>; // userId -> optionIndex
  scores: Record<string, number>; // userId -> score
  lastRoundResult: TriviaRoundResult | null;
}

export interface GameSession {
  id: string;
  roomId: string;
  roomCode: string;
  type: GameType;
  status: GameStatus;
  startedBy: string;
  startedAt: string;
  updatedAt: string;
  truthOrDare?: TruthOrDareState;
  trivia?: TriviaState;
}

export interface PublicGameSession {
  id: string;
  roomId: string;
  roomCode: string;
  type: GameType;
  status: GameStatus;
  startedBy: string;
  startedAt: string;
  updatedAt: string;
  truthOrDare?: {
    currentPlayerId: string;
    currentPlayerUsername: string;
    choice: 'truth' | 'dare' | null;
    prompt: string | null;
    turnNumber: number;
    completedTurns: number;
    skippedTurns: number;
  };
  trivia?: {
    currentRound: number;
    totalRounds: number;
    currentQuestion: PublicTriviaQuestion | null;
    answeredUserIds: string[];
    scores: Array<{
      userId: string;
      username: string;
      score: number;
    }>;
    lastRoundResult: TriviaRoundResult | null;
  };
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  message: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}
