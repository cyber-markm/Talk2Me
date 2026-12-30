export interface OfflineInterviewQuestion {
  question: string;
  tip: string;
}

export const OFFLINE_INTERVIEW_DECKS: Record<
  string,
  OfflineInterviewQuestion[]
> = {
  "bpo-csr": [
    {
      question: "Tell me about yourself and your customer service experience.",
      tip: "Share your years of experience, the types of customers you helped, and one strength that sets you apart — in under 60 seconds.",
    },
    {
      question:
        "How do you handle an angry customer who keeps interrupting you?",
      tip: "Lead with patience: listen fully, acknowledge their frustration sincerely, then focus on the exact next step you can take.",
    },
    {
      question:
        "Tell me about a time you had to say 'no' to a customer request.",
      tip: "Explain the situation, how you kept your tone warm without sounding robotic, and what alternative you offered.",
    },
    {
      question:
        "How do you balance solving a problem thoroughly with keeping calls quick?",
      tip: "Mention active listening, asking clear clarifying questions early, and confirming the customer has everything before closing.",
    },
    {
      question: "What does great customer empathy sound like to you?",
      tip: "Give a real phrase you actually say on calls rather than only textbook definitions.",
    },
    {
      question:
        "Are you comfortable working flexible shifts or with international time zones?",
      tip: "Answer clearly and confidently, mentioning how you stay energized and reliable.",
    },
  ],
  "virtual-assistant": [
    {
      question:
        "Tell me about your background and the tools you use every day.",
      tip: "Highlight organization, communication, and specific apps (email, calendars, spreadsheets, Slack, Notion, etc.).",
    },
    {
      question:
        "Imagine your client wakes up to 80 unread emails. How do you prioritize them?",
      tip: "Group them simply: urgent client/revenue items, scheduling, routine replies you can draft, and newsletters to archive.",
    },
    {
      question:
        "How do you keep a busy client updated without overwhelming them?",
      tip: "Describe a short end-of-day summary: what got done, what's waiting, and any quick decisions needed.",
    },
    {
      question:
        "Tell me about a time you caught a mistake before it became a big problem.",
      tip: "Show proactive ownership and describe the double-check habit you built afterward.",
    },
    {
      question:
        "What would you do if you weren't sure how to complete a task your client asked for?",
      tip: "Explain how you research first, then ask one concise clarifying question instead of guessing blindly.",
    },
    {
      question:
        "How do you handle confidential client information and passwords safely?",
      tip: "Mention using password managers, avoiding unsecured chats, and respecting privacy boundaries.",
    },
  ],
  "tech-remote": [
    {
      question: "Walk me through a recent project you are really proud of.",
      tip: "Keep it easy to follow: what problem existed, what you personally built, and the impact.",
    },
    {
      question:
        "How do you explain a technical issue to a teammate who isn't technical?",
      tip: "Skip heavy jargon—compare it to an everyday example and focus on what the user notices and when it'll be fixed.",
    },
    {
      question:
        "Tell me about a tough bug or problem that took you a while to solve.",
      tip: "Walk through your calm step-by-step troubleshooting mindset and what you learned.",
    },
    {
      question: "How do you stay aligned when working on a remote team?",
      tip: "Talk about clear written updates, flagging blockers early, and respecting teammates' time zones.",
    },
    {
      question:
        "Tell me about a time you disagreed with a teammate's approach. How did you handle it?",
      tip: "Focus on listening first, sharing trade-offs respectfully, and aligning on what's best for the project.",
    },
    {
      question: "What are you hoping to learn or grow into next in your career?",
      tip: "Connect your own growth goals directly to the kind of work the team does.",
    },
  ],
  "sales-ae": [
    {
      question: "Why do you enjoy working in sales and talking with clients?",
      tip: "Focus on curiosity, listening, and helping people solve real problems—not just hitting a quota.",
    },
    {
      question:
        "A prospect says 'Your price is too high.' How do you respond?",
      tip: "Stay calm, thank them for being honest, and ask what they're comparing it against or what outcome matters most.",
    },
    {
      question: "Tell me about a win or goal you worked hard to hit.",
      tip: "Mention the challenge, the specific habit or follow-up you did, and the final result.",
    },
    {
      question:
        "What's the first question you like to ask on a discovery call?",
      tip: "Show that you ask open-ended questions that uncover pain points instead of jumping straight into a pitch.",
    },
    {
      question:
        "How do you stay confident and positive after hearing several 'no's in a row?",
      tip: "Share a practical routine—learning one takeaway from the call, resetting your energy, and moving on smoothly.",
    },
    {
      question: "Sell me on practicing English out loud in 30 seconds.",
      tip: "Keep your voice warm, punchy, and direct—hook with the problem, share the benefit, end with a clear invite.",
    },
  ],
  "general-hr": [
    {
      question: "Tell me a little bit about yourself.",
      tip: "Use Present → Past → Future: what you do now, your key experience, and why you're excited for this role.",
    },
    {
      question: "What is your biggest strength, and can you give an example?",
      tip: "Pick one clear strength and back it up with a real 2-sentence moment from work or school.",
    },
    {
      question: "What is one area you're currently working to improve?",
      tip: "Be honest and specific, then share the practical step you're taking to get better at it.",
    },
    {
      question:
        "Tell me about a challenging moment at work and how you handled it.",
      tip: "Structure it simply: Situation → What you did → How it turned out.",
    },
    {
      question: "Why do you want to join our team?",
      tip: "Show genuine interest in the role and how your background adds value right away.",
    },
    {
      question: "Do you have any questions for us?",
      tip: "Always prepare 1–2 thoughtful questions—like what success looks like in the first 90 days.",
    },
  ],
};

export function getOfflineDeck(trackId: string): OfflineInterviewQuestion[] {
  return (
    OFFLINE_INTERVIEW_DECKS[trackId] ?? OFFLINE_INTERVIEW_DECKS["general-hr"]
  );
}
