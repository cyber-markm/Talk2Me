import type { TeleprompterRoleId, TeleprompterScript } from "./types";

export const TELEPROMPTER_SCRIPTS: TeleprompterScript[] = [
  {
    id: "tv-reporter",
    title: "Evening News Breaking Update",
    roleLabel: "TV Reporter",
    tag: "Newsroom",
    description: "Read a live breaking news update clearly and smoothly.",
    defaultWpm: 160,
    deliveryCue:
      "Sit tall, keep your voice steady, and punch every number, city, and final consonant clearly.",
    script:
      "Good evening, everyone. Breaking news tonight from downtown, where thousands of commuters are seeing major upgrades to the city's main transit line. Starting at six o'clock tomorrow morning, twelve brand-new express buses will roll out every fifteen minutes, cutting average travel times by nearly twenty percent. City planners tell us the project wrapped up three weeks ahead of schedule and came in under budget. Local business owners say they are already preparing for a busier weekend rush. We will continue to monitor traffic conditions live throughout the morning and bring you the very latest updates at seven. Reporting live from the city center, back to you in the studio.",
  },
  {
    id: "airline-speaker",
    title: "International Flight Welcome & Briefing",
    roleLabel: "Pilot / Flight Crew",
    tag: "Aviation",
    description: "Give a calm, warm airplane welcome announcement.",
    defaultWpm: 135,
    deliveryCue:
      "Lower your pitch slightly, smile as you speak, and leave a calm half-second pause after every sentence.",
    script:
      "Ladies and gentlemen, welcome aboard Flight 408 with nonstop service to Tokyo Haneda. From the flight deck, this is your captain speaking. Our cruising altitude today will be thirty-seven thousand feet, and our total flying time is approximately four hours and fifteen minutes. We are currently expecting smooth skies for the first half of our journey, with light clouds as we approach Japan. Local time in Tokyo is one hour ahead, and the latest weather report shows clear skies and a comfortable twenty-two degrees. Please make sure your seatbelt is fastened, your tray table is stowed, and your seatback is upright as we prepare for takeoff. Thank you for flying with us today, and enjoy the flight.",
  },
  {
    id: "tv-host",
    title: "Live Show & Awards Night Opener",
    roleLabel: "TV Show Host",
    tag: "Entertainment",
    description: "Open a live show with upbeat energy and clear timing.",
    defaultWpm: 155,
    deliveryCue:
      "Lift your energy on the first five words, vary your tone so it never sounds flat, and land the guest's name cleanly.",
    script:
      "What a crowd tonight! Welcome back to the stage, everyone, and a huge hello to our viewers tuning in from all around the world. If you thought last week was unforgettable, wait until you see what our team has lined up for this evening. We have live music, three surprise announcements, and one story that will leave the entire room on its feet. Before we kick things off, let us give a massive round of applause to the creators, builders, and dreamers who made tonight possible. Now, grab your seat, turn the volume up, and get ready to meet our very first special guest of the night. Let's bring them out right now!",
  },
  {
    id: "keynote-pitch",
    title: "Executive Client Briefing",
    roleLabel: "Work Presentation",
    tag: "Workplace",
    description: "Share a confident work update with clear numbers.",
    defaultWpm: 145,
    deliveryCue:
      "Sound calm and certain. Emphasize key verbs and metrics like 'doubled', 'ninety-four percent', and 'next quarter'.",
    script:
      "Thanks for making time today, team. I want to walk you through three quick wins from the past quarter and our focus for the next ninety days. First, our support response time dropped from six hours to under forty minutes, which helped push customer satisfaction to ninety-four percent. Second, onboarding time for new international accounts was cut nearly in half thanks to our updated checklist. Looking ahead, our top priority is keeping that momentum steady as volume grows across North America and Europe. I am happy to pause here and dive into the numbers behind any of those updates, or hear your thoughts on our roadmap.",
  },
  {
    id: "speed-drill",
    title: "Fast & Clear Broadcast Challenge",
    roleLabel: "Fast & Clear Drill",
    tag: "Challenge",
    description: "Fun fast-reading challenge to sharpen tricky English sounds.",
    defaultWpm: 175,
    deliveryCue:
      "Don't rush by swallowing endings. Keep your jaw relaxed and tap your tongue sharply on 'th', 'f', 'v', and final 't' and 'd' sounds.",
    script:
      "Five fresh forecasts confirm a bright, breezy festival across the bay this Friday! Viewers visiting the vibrant harbor will find food booths, live bands, and free ferry rides every thirty minutes from three to five. Please bring comfortable shoes, verify your ticket before boarding, and leave a few extra minutes to find parking near the pavilion. Even with five thousand friendly fans filling the waterfront, event staff feel very confident that every single pathway will flow smoothly. Remember, whether you live nearby or leave straight from work, think ahead, breathe deep, and arrive safely. Back to the studio desk for traffic and thirty-second headlines!",
  },
];

export function getTeleprompterScriptById(
  id: TeleprompterRoleId
): TeleprompterScript {
  return (
    TELEPROMPTER_SCRIPTS.find((item) => item.id === id) ??
    TELEPROMPTER_SCRIPTS[0]
  );
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}
