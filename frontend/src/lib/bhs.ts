// Beck Hopelessness Scale. Questions from "Beck Hopelessness Scale.pdf",
// scoring from "beck-hopelessness-scale.pdf". The server re-scores every submission;
// this copy lets the form work (and show a result) before the user has an account.

export type Answers = boolean[]; // true = the student answered TRUE

export const BHS_INSTRUCTIONS =
  "Answer each statement TRUE or FALSE based on how you've been feeling for the past week, including today.";

export const BHS_QUESTIONS = [
  'I look forward to the future with hope and enthusiasm',
  "I might as well give up because I can't make things better for myself",
  "When things are going badly, I am helped by knowing they can't stay that way forever",
  "I can't imagine what my life would be like in 10 years",
  'I have enough time to accomplish the things I most want to do',
  'In the future, I expect to succeed in what concerns me most',
  'My future seems dark to me',
  'I expect to get more good things in life than the average person',
  "I just don't get the breaks, and there's no reason to believe I will in the future",
  'My past experiences have prepared me well for the future',
  'All I can see ahead of me is unpleasantness rather than pleasantness',
  "I don't expect to get what I really want",
  'When I look ahead to the future, I expect I will be happier than I am now',
  "Things just won't work out the way I want them to",
  'I have great faith in the future',
  "I never get what I want so it's foolish to want anything",
  'It is very unlikely that I will get any real satisfaction in the future',
  'The future seems vague and uncertain to me',
  'I can look forward to more good times than bad times',
  "There's no use in really trying to get something I want because I probably won't get it",
];

// Items (1-based) where FALSE scores a point. Every other item scores a point for TRUE.
const FALSE_SCORES = new Set([1, 3, 5, 6, 8, 10, 13, 15, 19]);

export type SeverityInfo = {
  severity: 'minimal' | 'mild' | 'moderate' | 'severe';
  label: string;
  range: string;
  summary: string;
};

export const SEVERITIES: SeverityInfo[] = [
  {
    severity: 'minimal',
    label: 'None or minimal',
    range: '0–3',
    summary: 'Your answers show little or no hopelessness right now.',
  },
  {
    severity: 'mild',
    label: 'Mild',
    range: '4–8',
    summary: 'Your answers show some hopelessness. Keep an eye on how you feel and reach out if it grows.',
  },
  {
    severity: 'moderate',
    label: 'Moderate',
    range: '9–14',
    summary:
      'Your answers show a moderate level of hopelessness.\nYour life matters. Talking to a counselor can really help.',
  },
  {
    severity: 'severe',
    label: 'Severe',
    range: '15–20',
    summary: 'Your answers show a high level of hopelessness. Please talk to someone today.',
  },
];

// Whether answer `answer` to question index `i` (0-based) adds a point.
export function itemScores(i: number, answer: boolean) {
  return FALSE_SCORES.has(i + 1) ? !answer : answer;
}

export function scoreToInfo(score: number) {
  const info =
    score <= 3 ? SEVERITIES[0] : score <= 8 ? SEVERITIES[1] : score <= 14 ? SEVERITIES[2] : SEVERITIES[3];
  return { score, ...info, can_book: info.severity === 'moderate' || info.severity === 'severe' };
}

export function scoreBhs(answers: Answers) {
  const score = answers.reduce((sum, answer, i) => sum + (itemScores(i, answer) ? 1 : 0), 0);
  return scoreToInfo(score);
}

export function severityInfo(severity: string) {
  return SEVERITIES.find((s) => s.severity === severity) ?? SEVERITIES[0];
}
