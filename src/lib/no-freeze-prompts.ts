export interface NoFreezePrompt {
  id: string;
  category: "Everyday" | "Opinions" | "Stories" | "Quick Intro";
  prompt: string;
  hints: [string, string, string];
}

export const NO_FREEZE_PROMPTS: NoFreezePrompt[] = [
  {
    id: "comfort-food",
    category: "Everyday",
    prompt: "What is your ultimate comfort food, and when do you crave it most?",
    hints: ["What it tastes like", "Who makes it best", "A memory connected to it"],
  },
  {
    id: "recommend-movie",
    category: "Opinions",
    prompt: "What is one movie, show, or song you would recommend to a stranger, and why?",
    hints: ["Quick summary (no spoilers)", "The mood or feeling it gives", "Who would love it most"],
  },
  {
    id: "ideal-weekend",
    category: "Everyday",
    prompt: "Describe your ideal Sunday from morning until night.",
    hints: ["How you start the morning", "One fun or relaxing activity", "How you wind down at night"],
  },
  {
    id: "funny-mishap",
    category: "Stories",
    prompt: "Tell a quick story about a funny or small awkward moment that happened to you.",
    hints: ["Where you were", "What went slightly wrong", "How you laughed it off"],
  },
  {
    id: "dream-city",
    category: "Opinions",
    prompt: "If you could spend one free week in any city on Earth, where would you go?",
    hints: ["What you want to eat or see", "Why that place excites you", "Who you'd bring along"],
  },
  {
    id: "explain-hobby",
    category: "Everyday",
    prompt: "Explain a hobby or interest you enjoy to someone who has never tried it.",
    hints: ["How you got started", "Why it helps you relax", "One tip for a beginner"],
  },
  {
    id: "morning-vs-night",
    category: "Opinions",
    prompt: "Are you more of a morning person or a night owl?",
    hints: ["When your energy peaks", "What you usually do then", "One habit you want to improve"],
  },
  {
    id: "daily-habit",
    category: "Everyday",
    prompt: "What is one small daily habit that genuinely makes your day better?",
    hints: ["When you do it", "How you started the habit", "How you feel if you skip it"],
  },
  {
    id: "intro-no-job",
    category: "Quick Intro",
    prompt: "Introduce yourself for a minute without mentioning your job title or school.",
    hints: ["Your personality in 2 words", "What makes you smile", "Something you're learning lately"],
  },
  {
    id: "beach-vs-mountains",
    category: "Opinions",
    prompt: "Beach trip or mountain getaway — which one wins for you, and why?",
    hints: ["Your favorite vibe or view", "What you'd actually do there", "A favorite past trip"],
  },
  {
    id: "local-spot",
    category: "Quick Intro",
    prompt: "A visitor has just one afternoon in your hometown. Where should they go?",
    hints: ["One must-try food spot", "One view or hangout place", "Best time of day to visit"],
  },
  {
    id: "best-advice",
    category: "Stories",
    prompt: "What is the best piece of advice someone ever gave you?",
    hints: ["Who shared it", "Why it stuck with you", "A time you actually used it"],
  },
  {
    id: "dream-skill",
    category: "Opinions",
    prompt: "If you could instantly master any new skill tomorrow, what would you pick?",
    hints: ["How it would help your life", "What you'd try first", "Why you haven't learned it yet"],
  },
  {
    id: "phone-free-day",
    category: "Everyday",
    prompt: "Imagine spending a full day with no phone or internet. What would you do?",
    hints: ["First thing you'd miss", "How you'd fill the afternoon", "Whether it sounds peaceful or hard"],
  },
  {
    id: "childhood-memory",
    category: "Stories",
    prompt: "Share one simple childhood memory that still makes you smile today.",
    hints: ["What game, food, or place it was", "Who was there with you", "Why you still remember it"],
  },
  {
    id: "favorite-weather",
    category: "Everyday",
    prompt: "Do you prefer sunny days, cool rainy evenings, or breezy cloudy weather?",
    hints: ["How it changes your mood", "Your go-to drink or food then", "Best activity for that weather"],
  },
  {
    id: "meal-you-cook",
    category: "Everyday",
    prompt: "Talk about a simple meal or snack you know how to make well.",
    hints: ["Main ingredients needed", "The trick to making it tasty", "Who enjoys eating it"],
  },
  {
    id: "recent-win",
    category: "Stories",
    prompt: "What is one small win or proud moment you had recently?",
    hints: ["What felt difficult at first", "The step you took", "How you felt afterward"],
  },
  {
    id: "learned-online",
    category: "Opinions",
    prompt: "Describe an interesting video, podcast, or article you watched or read lately.",
    hints: ["What the main idea was", "One surprising detail", "Why it caught your attention"],
  },
  {
    id: "explain-hometown",
    category: "Quick Intro",
    prompt: "Describe what life feels like in your city or neighborhood to a friend abroad.",
    hints: ["Sounds, food, or pace of life", "What people are like", "What you love most about it"],
  },
];
