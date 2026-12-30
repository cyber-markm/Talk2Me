import type { FeedbackReport, SessionConfig, TranscriptEntry } from "./types";

export const SAMPLE_CONFIG: SessionConfig = {
  mode: "interview",
  accentId: "us",
  pace: "natural",
  scenarioId: "bpo-csr",
  cebuanoCoaching: true,
  interviewerStyle: "professional",
  targetRole: "International Customer Support Specialist",
};

export const SAMPLE_TRANSCRIPT: TranscriptEntry[] = [
  {
    id: "sample-1",
    source: "model",
    text: "Hi there! Thanks for joining me today. I'm Jordan, hiring for our International Customer Support Specialist role. Could you briefly walk me through your background and experience handling global customers?",
    isFinal: true,
    timestamp: Date.now() - 180000,
  },
  {
    id: "sample-2",
    source: "user",
    text: "Hi Jordan, thank you for having me. I worked as a customer service representative here in Cebu for more than three years, handling US accounts for billing and delivery concerns. Usually I calm down upset callers and make sure I will revert back to them once their refund is sorted.",
    isFinal: true,
    timestamp: Date.now() - 150000,
  },
  {
    id: "sample-3",
    source: "model",
    text: "That's great experience—three years with US billing accounts is right in our wheelhouse. Can you share a quick example of a really upset caller you turned around, and what the result was?",
    isFinal: true,
    timestamp: Date.now() - 120000,
  },
  {
    id: "sample-4",
    source: "user",
    text: "Yes, um, there was one customer who got double-charged right before her flight. First I apologized sincerely, let her finish talking without cutting her off, then I checked the duplicate hold and filed an expedited refund right away. She calmed down and even gave me a high CSAT survey after.",
    isFinal: true,
    timestamp: Date.now() - 80000,
  },
];

export const SAMPLE_FEEDBACK_REPORT: FeedbackReport = {
  overallScore: 84,
  summary:
    "Strong, composed interview presence! Your real CSR experience came through clearly, your STAR story had a concrete result (high CSAT), and your tone stayed calm and professional.",
  metrics: {
    clarity: {
      score: 86,
      note: "Ideas were easy to follow and logically ordered from start to finish.",
    },
    confidenceAndPacing: {
      score: 81,
      note: "Steady, polite delivery with only one brief filler hesitation ('um').",
    },
    naturalness: {
      score: 80,
      note: "Warm tone; swapping one common corporate phrase will make you sound even more native.",
    },
    roleReadiness: {
      score: 89,
      note: "You hit empathy, active listening, ownership, and CSAT impact naturally.",
    },
  },
  strengths: [
    "Strong opening showing 3+ years of US-account experience immediately",
    "Great active-listening instinct ('let her finish talking without cutting her off')",
    "Ended your behavioral answer with a measurable outcome (high CSAT survey)",
  ],
  naturalUpgrades: [
    {
      youSaid: "I will revert back to them once their refund is sorted.",
      nativeAlternative:
        "I follow up with them personally as soon as their refund goes through.",
      why: "'Revert back' is a very common Philippine/Indian corporate phrasing that sounds stiff or redundant to US recruiters. 'Follow up' or 'get back to them' sounds effortless.",
    },
    {
      youSaid: "there was one customer who got double-charged",
      nativeAlternative: "I once helped a customer who was double-charged",
      why: "Starts with action and ownership ('I once helped...') which feels stronger in behavioral interviews.",
    },
  ],
  pronunciationAndHabitTips: [
    "Practice light word stress in 'ex-PE-di-ted' and 'du-pli-cate' so multi-syllable support terms roll out smoothly at native speed.",
    "For Cebuano speakers: watch out for blending short /ɪ/ and long /iː/ vowels ('fill' vs. 'feel', 'live' vs. 'leave') when speaking fast under interview pressure.",
    "Replace 'um' pauses with a brief 1-second silent breath—it sounds noticeably more confident on voice calls.",
  ],
  retryChallenge: {
    question:
      "Tell me about a time you had to deliver bad news to a customer—for example, a refund you could not approve.",
    tip: "Use the same calm structure: empathy first, clear policy explanation without sounding robotic, then the next best alternative you offered.",
  },
};
