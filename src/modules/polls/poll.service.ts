import { v4 as uuidv4 } from 'uuid';
import { memoryStore } from '../../storage/memory.store';
import { Poll, PollResult, PollVote } from '../../types';
import { AppError, ErrorCodes } from '../../utils/errors';
import { sanitizeText } from '../../utils/sanitize';
import { roomService } from '../rooms/room.service';
import { userService } from '../users/user.service';

export class PollService {
  public createPoll(
    creatorId: string,
    rawRoomCode: string,
    rawQuestion: string,
    rawOptions: string[]
  ): PollResult {
    const user = userService.getUserById(creatorId);
    const room = roomService.getRoomOrThrow(rawRoomCode);
    roomService.assertMember(room, user.id);

    const question = sanitizeText(rawQuestion);
    const options = rawOptions.map((text) => ({
      id: uuidv4(),
      text: sanitizeText(text),
    }));

    const poll: Poll = {
      id: uuidv4(),
      roomId: room.id,
      roomCode: room.code,
      question,
      options,
      createdBy: user.id,
      createdByUsername: user.username,
      createdAt: new Date().toISOString(),
      isClosed: false,
    };

    memoryStore.polls.set(poll.id, poll);
    memoryStore.votes.set(poll.id, new Map<string, PollVote>());

    const roomPollIds = memoryStore.roomPolls.get(room.code) || [];
    roomPollIds.push(poll.id);
    memoryStore.roomPolls.set(room.code, roomPollIds);

    return this.buildPollResult(poll);
  }

  public vote(
    voterId: string,
    pollId: string,
    optionId: string
  ): PollResult {
    const poll = memoryStore.polls.get(pollId);
    if (!poll) {
      throw new AppError(
        ErrorCodes.POLL_NOT_FOUND,
        'The requested poll does not exist',
        404
      );
    }

    if (poll.isClosed) {
      throw new AppError(
        ErrorCodes.POLL_CLOSED,
        'This poll is closed and no longer accepting votes',
        400
      );
    }

    const room = roomService.getRoomOrThrow(poll.roomCode);
    roomService.assertMember(room, voterId);

    const optionExists = poll.options.some((opt) => opt.id === optionId);
    if (!optionExists) {
      throw new AppError(
        ErrorCodes.POLL_OPTION_NOT_FOUND,
        'The selected poll option does not exist',
        404
      );
    }

    let pollVotes = memoryStore.votes.get(poll.id);
    if (!pollVotes) {
      pollVotes = new Map<string, PollVote>();
      memoryStore.votes.set(poll.id, pollVotes);
    }

    const existingVote = pollVotes.get(voterId);
    if (existingVote && existingVote.optionId === optionId) {
      throw new AppError(
        ErrorCodes.DUPLICATE_VOTE,
        'You have already voted for this option',
        409
      );
    }

    // Either records a new vote or changes the user's vote to the new option
    pollVotes.set(voterId, {
      pollId: poll.id,
      userId: voterId,
      optionId,
      votedAt: new Date().toISOString(),
    });

    return this.buildPollResult(poll);
  }

  public getPoll(requesterId: string, pollId: string): PollResult {
    const poll = memoryStore.polls.get(pollId);
    if (!poll) {
      throw new AppError(
        ErrorCodes.POLL_NOT_FOUND,
        'The requested poll does not exist',
        404
      );
    }

    const room = roomService.getRoomOrThrow(poll.roomCode);
    roomService.assertMember(room, requesterId);

    return this.buildPollResult(poll);
  }

  public buildPollResult(poll: Poll): PollResult {
    const pollVotes = memoryStore.votes.get(poll.id) || new Map<string, PollVote>();
    const votersByOption = new Map<string, string[]>();

    for (const opt of poll.options) {
      votersByOption.set(opt.id, []);
    }

    for (const vote of pollVotes.values()) {
      const list = votersByOption.get(vote.optionId);
      if (list) {
        list.push(vote.userId);
      }
    }

    const totalVotes = pollVotes.size;
    const options = poll.options.map((opt) => {
      const voters = votersByOption.get(opt.id) || [];
      const votes = voters.length;
      const percentage =
        totalVotes > 0 ? Math.round((votes / totalVotes) * 1000) / 10 : 0;
      return {
        id: opt.id,
        text: opt.text,
        votes,
        percentage,
        voters,
      };
    });

    return {
      id: poll.id,
      roomId: poll.roomId,
      roomCode: poll.roomCode,
      question: poll.question,
      createdBy: poll.createdBy,
      createdByUsername: poll.createdByUsername,
      createdAt: poll.createdAt,
      isClosed: poll.isClosed,
      totalVotes,
      options,
    };
  }
}

export const pollService = new PollService();
