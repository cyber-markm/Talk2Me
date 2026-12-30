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
  {
    id: "podcast-host",
    title: "Late-Night Creator Podcast Intro",
    roleLabel: "Podcast Host",
    tag: "Creator",
    description: "Sound warm, curious, and conversational like a top podcast host.",
    defaultWpm: 145,
    deliveryCue:
      "Imagine talking to one close friend across the table. Drop the announcer voice and smile through the opening question.",
    script:
      "Welcome back, everyone! You are listening to Late Night Builders, the show where real people talk honestly about learning, working globally, and figuring things out one step at a time. Today's episode is one I have been excited to share all week. Have you ever noticed how reading ten books still does not make you feel ready to speak out loud? We have all been there. In the next twenty minutes, we are breaking down the exact daily habits that helped everyday learners sound calm, clear, and natural on real calls. Grab a coffee, settle in, and let's dive straight into the conversation.",
  },
  {
    id: "flight-attendant",
    title: "Cabin Crew Safety Demo",
    roleLabel: "Flight Attendant",
    tag: "Aviation",
    description: "Practice crisp, reassuring cabin crew announcements.",
    defaultWpm: 132,
    deliveryCue:
      "Keep your voice calm, warm, and unhurried. Give extra clarity to key safety words like 'fasten', 'release', and 'overhead'.",
    script:
      "Good afternoon, ladies and gentlemen, and welcome aboard. Before we depart, please take a moment to review the safety features on board this aircraft. To fasten your seatbelt, insert the metal tab into the buckle until it clicks, and pull the strap tightly across your lap. To release it, simply lift the top of the buckle. Please ensure your carry-on bags are stored completely under the seat in front of you or in the overhead bins. There are eight emergency exits clearly marked throughout the cabin, including two at the front, four over the wings, and two at the rear. Thank you for your attention, and enjoy a smooth journey with us.",
  },
  {
    id: "sports-caster",
    title: "Championship Final Play-by-Play",
    roleLabel: "Sports / Esports Caster",
    tag: "High Energy",
    description: "Build vocal punch and excitement without losing clear speech.",
    defaultWpm: 185,
    deliveryCue:
      "Ride the energy curve! Start fast and crisp, pause half a beat before the big moment, then finish strong without yelling.",
    script:
      "And we are down to the final ten seconds of the championship match! The crowd is on its feet as the visitors push across mid-court with the score tied at ninety-two. Santos drives past the first defender, spots Rivera wide open on the left corner, and fires the pass cleanly through traffic. Five seconds on the clock! Rivera rises up, keeps the form steady, and lets it fly from deep beyond the arc. Wait for it... straight through the net with zero seconds remaining! What an unforgettable finish under massive pressure. The whole arena erupts as the home team takes the title!",
  },
  {
    id: "bpo-deescalation",
    title: "Calm Customer Service De-Escalation",
    roleLabel: "Support Lead",
    tag: "Work & Calls",
    description: "Handle an upset international caller warmly and clearly.",
    defaultWpm: 138,
    deliveryCue:
      "Slow down on the first sentence to lower the caller's tension. Sound genuinely helpful, steady, and never defensive.",
    script:
      "Thank you so much for explaining that clearly, and I am truly sorry for the frustration this delay caused you today. I completely understand why you expected that order earlier, especially with an important deadline coming up. Here is exactly what I am going to do for you right now. First, I am prioritizing your replacement shipment with express delivery at zero extra charge. Second, I have applied a twenty-percent courtesy credit back to your original card. You will receive the new tracking link by email within fifteen minutes, and I will personally follow up tomorrow morning to confirm everything looks right.",
  },
  {
    id: "ted-opener",
    title: "Keynote Stage 60-Second Opener",
    roleLabel: "Keynote Speaker",
    tag: "Public Speaking",
    description: "Hook an international audience in your first minute on stage.",
    defaultWpm: 135,
    deliveryCue:
      "Trust silence. Take a full breath after your opening question so the room leans in before you reveal your story.",
    script:
      "Have you ever had a brilliant idea in your head, raised your hand, and then suddenly stopped because you worried about how your accent would sound? For years, I did exactly that. I studied every grammar rule, passed every exam, and read every book on the shelf. Yet the moment a live call started, my voice went quiet. Then one afternoon, a mentor told me something simple that changed everything. Confidence does not show up before you speak — it shows up because you speak. Tonight, I want to share three tiny shifts that help anyone find a voice that feels completely their own.",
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
