export interface ShadowingLine {
  speaker: string;
  text: string;
  focusTip: string;
  stressWords: string[];
}

export interface ShadowingDialogue {
  id: string;
  title: string;
  tag: string;
  accentLabel: string;
  accentVoice: string;
  accentLang: string;
  description: string;
  bisayaTip: string;
  tagalogTip: string;
  lines: ShadowingLine[];
}

export const SHADOWING_DIALOGUES: ShadowingDialogue[] = [
  {
    id: "interview-intro",
    title: "Job Interview Opening",
    tag: "Interview",
    accentLabel: "American",
    accentVoice: "Sulafat",
    accentLang: "en-US",
    description:
      "Echo a warm, confident first-minute introduction for international recruiters.",
    bisayaTip:
      "Ayaw pagdali sa unang linya. Ginhawa gamay pagkahuman sa matag comma, dayon klaroha ang mga naka-highlight nga pulong para lig-on paminawon.",
    tagalogTip:
      "Huwag magmadali sa opening line. Huminga saglit sa bawat comma at diinan nang natural ang mga highlighted words para confident ang dating.",
    lines: [
      {
        speaker: "You",
        text: "Thanks so much for having me today — I'm really excited to learn more about this role.",
        focusTip: "Smile on 'really excited' and keep your ending warm, not flat.",
        stressWords: ["Thanks so much", "really excited", "this role"],
      },
      {
        speaker: "You",
        text: "Over the past three years, I've been supporting international clients across email, chat, and live calls.",
        focusTip: "Link 'past three years' smoothly and crisp up the final '-s' on 'clients' and 'calls'.",
        stressWords: ["three years", "international clients", "live calls"],
      },
      {
        speaker: "You",
        text: "What I enjoy most is turning a stressful issue into a calm, clear solution.",
        focusTip: "Pause gently right after 'most is' so the second half lands clearly.",
        stressWords: ["enjoy most", "calm, clear", "solution"],
      },
      {
        speaker: "You",
        text: "I'd love to bring that same reliability and care to your team here.",
        focusTip: "Sound steady and relaxed on 'reliability' — break it lightly: re-li-a-BIL-i-ty.",
        stressWords: ["same reliability", "care", "your team"],
      },
    ],
  },
  {
    id: "csr-escalation",
    title: "Calm Customer Support Call",
    tag: "Work & Calls",
    accentLabel: "British",
    accentVoice: "Aoede",
    accentLang: "en-GB",
    description:
      "Shadow a composed, reassuring British support lead calming an upset caller.",
    bisayaTip:
      "Ipahumok gamay ang imong tingog ug ayaw pag-away og paspas. Hinay-hinaya ang mga pulong nga nagpakita og pagsabot.",
    tagalogTip:
      "Babaan nang bahagya ang tempo at panatilihing kalmado ang boses. Malinaw na tunog ng empatiya ang nagpapa-relax sa galit na caller.",
    lines: [
      {
        speaker: "Support",
        text: "I'm really sorry about the delay — I completely understand how frustrating that must be.",
        focusTip: "Drop your pitch slightly on 'really sorry' so it sounds genuine, never scripted.",
        stressWords: ["really sorry", "completely understand", "frustrating"],
      },
      {
        speaker: "Support",
        text: "Just a moment while I pull up your order details and see what happened.",
        focusTip: "Keep 'Just a moment' brisk and friendly — a huge upgrade over 'For a while'.",
        stressWords: ["Just a moment", "order details"],
      },
      {
        speaker: "Support",
        text: "Here's what I can do straight away: I'll send a replacement with express shipping at no cost.",
        focusTip: "Pause briefly after the colon so the customer hears your solution clearly.",
        stressWords: ["straight away", "replacement", "no cost"],
      },
      {
        speaker: "Support",
        text: "I'll also follow up by email later today just to make sure everything is sorted.",
        focusTip: "Keep the ending crisp and reassuring — pronounce 'sorted' with a clean middle T.",
        stressWords: ["follow up", "later today", "sorted"],
      },
    ],
  },
  {
    id: "remote-standup",
    title: "Remote Team Stand-Up",
    tag: "Meetings",
    accentLabel: "American",
    accentVoice: "Sulafat",
    accentLang: "en-US",
    description:
      "Give a short, crisp daily update on Zoom or Slack without rambling or fillers.",
    bisayaTip:
      "Mubo, diretso, ug walay 'uhm'. Hunong kadali taliwala sa Yesterday, Today, ug Blocker para mas sayon sundan.",
    tagalogTip:
      "Maikli, direkta, at walang 'uhm'. Maglagay ng mabilis na pause sa bawat update para malinaw at madaling sundan ng global team.",
    lines: [
      {
        speaker: "You",
        text: "Morning, everyone! Here's a quick update from my side before we jump into blockers.",
        focusTip: "Start bright and upbeat — sound like you're glad to see the team.",
        stressWords: ["Morning", "quick update", "my side"],
      },
      {
        speaker: "You",
        text: "Yesterday I wrapped up the client onboarding guide and shared the draft for review.",
        focusTip: "Tap the final '-ed' cleanly in 'wrapped' and 'shared'.",
        stressWords: ["Yesterday", "wrapped up", "draft for review"],
      },
      {
        speaker: "You",
        text: "Today I'm focusing on the feedback fixes and getting the final checklist ready for launch.",
        focusTip: "Keep a smooth, steady rhythm — don't swallow the 'f' sound in 'feedback fixes'.",
        stressWords: ["Today", "feedback fixes", "ready for launch"],
      },
      {
        speaker: "You",
        text: "No blockers on my end — I'll pass it over to the next person. Thanks!",
        focusTip: "Land cleanly and confidently — no trailing 'so yeah, that's all'.",
        stressWords: ["No blockers", "next person", "Thanks"],
      },
    ],
  },
];
