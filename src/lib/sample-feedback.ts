import type { FeedbackReport, SessionConfig, TranscriptEntry } from "./types";

export const SAMPLE_CONFIG: SessionConfig = {
  mode: "interview",
  accentId: "us",
  pace: "natural",
  scenarioId: "general-hr",
  cebuanoCoaching: true,
  interviewerStyle: "professional",
  targetRole: "Project Coordinator",
};

export const SAMPLE_TRANSCRIPT: TranscriptEntry[] = [
  {
    id: "sample-1",
    source: "model",
    text: "Hi there! Thanks for joining me today. I'm Jordan, hiring for our Project Coordinator role. Could you briefly walk me through your background and what drew you to this team?",
    isFinal: true,
    timestamp: Date.now() - 180000,
  },
  {
    id: "sample-2",
    source: "user",
    text: "Hi Jordan, thank you for having me. I've spent the past three years coordinating schedules, tracking deadlines, and working with international teammates across different time zones. Usually when a deadline shifts, I make sure I will revert back to everyone once the new plan is sorted.",
    isFinal: true,
    timestamp: Date.now() - 150000,
  },
  {
    id: "sample-3",
    source: "model",
    text: "That's great experience—keeping distributed teammates aligned is right in our wheelhouse. Can you share a quick example of a stressful project turn-around you helped pull off, and what the result was?",
    isFinal: true,
    timestamp: Date.now() - 120000,
  },
  {
    id: "sample-4",
    source: "user",
    text: "Yes, um, there was one launch where a supplier delayed delivery two days before our event. First I stayed calm and aligned with my manager, then I called two backup vendors and shared a quick timeline update with the whole group. We launched on time and got really positive feedback afterward.",
    isFinal: true,
    timestamp: Date.now() - 80000,
  },
];

export const SAMPLE_FEEDBACK_REPORT: FeedbackReport = {
  overallScore: 84,
  summary:
    "Strong, composed interview presence! Your real coordination experience came through clearly, your STAR story had a concrete result (launched on time), and your tone stayed calm and professional.",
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
      note: "Warm tone; swapping one common phrase will make you sound even more natural.",
    },
    roleReadiness: {
      score: 89,
      note: "You hit calm ownership, proactive updates, and clear outcomes naturally.",
    },
  },
  strengths: [
    "Strong opening showing 3 years of cross-time-zone teamwork immediately",
    "Clear problem-solving structure ('First I stayed calm... then I called two backup vendors')",
    "Ended your story with a concrete outcome (launched on time with positive feedback)",
  ],
  naturalUpgrades: [
    {
      youSaid: "I will revert back to everyone once the new plan is sorted.",
      nativeAlternative:
        "I follow up with everyone as soon as the new plan is locked in.",
      why: "'Revert back' is redundant and sounds slightly stiff to global teams. 'Follow up' or 'get back to everyone' sounds effortless.",
    },
    {
      youSaid: "there was one launch where a supplier delayed delivery",
      nativeAlternative: "I once handled a launch where a supplier delayed delivery",
      why: "Starts with action and ownership ('I once handled...') which feels stronger in any job interview.",
    },
  ],
  pronunciationAndHabitTips: [
    "Practice light word stress in 'co-OR-di-na-ting' and 'al-TER-na-tive' so multi-syllable words roll out smoothly at normal speed.",
    "Watch out for blending short /ɪ/ and long /iː/ vowels ('fill' vs. 'feel', 'live' vs. 'leave') when speaking fast under interview pressure.",
    "Replace 'um' pauses with a brief 1-second silent breath—it sounds noticeably more confident on voice calls.",
  ],
  retryChallenge: {
    question:
      "Tell me about a time you had to push back politely on an unrealistic deadline.",
    tip: "Use the same calm structure: acknowledge the goal first, explain the risk clearly, then suggest the next best realistic option.",
  },
};
