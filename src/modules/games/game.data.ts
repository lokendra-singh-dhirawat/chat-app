import { TriviaQuestion } from '../../types';

export const TRUTH_PROMPTS: string[] = [
  'What is the most embarrassing bug you have ever shipped or caused?',
  'What is a hobby you have always wanted to try but never started?',
  'What is the strangest food combination you secretly enjoy?',
  'If you could switch lives with anyone in this room for a day, who would it be and why?',
  'What is one habit you are proud of breaking?',
  'What is the last thing you searched for online?',
  'What song do you sing when nobody is listening?',
  'What is the funniest misunderstanding you have ever had?',
  'If you could travel anywhere tomorrow, where would you go?',
  'What is a movie everyone loves that you secretly dislike?',
  'What is the most spontaneous thing you have ever done?',
  'What is a skill you pretend to be better at than you actually are?',
];

export const DARE_PROMPTS: string[] = [
  'Send your next two chat messages using only emojis.',
  'Write a two-line poem about the last person who spoke in the room.',
  'Type a compliment for every online member in the room.',
  'Describe your favorite movie without naming it and let the room guess.',
  'Share your most unpopular harmless opinion in the chat.',
  'Send a message spelling your username backwards.',
  'Write a dramatic movie trailer narration about making coffee.',
  'Speak like a pirate in your next three messages.',
  'Invent a terrible startup idea and pitch it to the room in one sentence.',
  'Share three fun facts about yourself — two true and one false.',
  'Give a 1-sentence motivational speech about Mondays.',
  'Name five things within arm’s reach right now.',
];

export const TRIVIA_QUESTIONS: TriviaQuestion[] = [
  {
    id: 'triv-1',
    category: 'Technology',
    question: 'Which protocol is primarily used to establish real-time bidirectional communication in web browsers?',
    options: ['FTP', 'WebSocket', 'SMTP', 'SNMP'],
    correctOptionIndex: 1,
  },
  {
    id: 'triv-2',
    category: 'Science',
    question: 'Which planet in our solar system has the most known moons?',
    options: ['Mars', 'Jupiter', 'Saturn', 'Neptune'],
    correctOptionIndex: 2,
  },
  {
    id: 'triv-3',
    category: 'Technology',
    question: 'What HTTP status code indicates "Too Many Requests"?',
    options: ['403', '409', '422', '429'],
    correctOptionIndex: 3,
  },
  {
    id: 'triv-4',
    category: 'Geography',
    question: 'Which country has the longest coastline in the world?',
    options: ['Russia', 'Canada', 'Indonesia', 'Australia'],
    correctOptionIndex: 1,
  },
  {
    id: 'triv-5',
    category: 'Science',
    question: 'What is the chemical symbol for gold?',
    options: ['Gd', 'Go', 'Ag', 'Au'],
    correctOptionIndex: 3,
  },
  {
    id: 'triv-6',
    category: 'Technology',
    question: 'In JavaScript, which method converts a JSON string into a JavaScript object?',
    options: ['JSON.parse()', 'JSON.stringify()', 'JSON.decode()', 'JSON.toObject()'],
    correctOptionIndex: 0,
  },
  {
    id: 'triv-7',
    category: 'History',
    question: 'In which year did the World Wide Web become publicly available?',
    options: ['1985', '1991', '1995', '1999'],
    correctOptionIndex: 1,
  },
  {
    id: 'triv-8',
    category: 'General',
    question: 'How many players are on a standard soccer (football) team on the field at once?',
    options: ['9', '10', '11', '12'],
    correctOptionIndex: 2,
  },
  {
    id: 'triv-9',
    category: 'Science',
    question: 'What is the powerhouse organelle of a eukaryotic cell?',
    options: ['Ribosome', 'Nucleus', 'Mitochondrion', 'Golgi apparatus'],
    correctOptionIndex: 2,
  },
  {
    id: 'triv-10',
    category: 'Technology',
    question: 'Which data structure operates on a Last-In, First-Out (LIFO) principle?',
    options: ['Queue', 'Stack', 'Linked List', 'Hash Map'],
    correctOptionIndex: 1,
  },
];
