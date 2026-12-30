export type ProgramTaskTarget =
  | "sound-drills"
  | "phrase-upgrades"
  | "shadowing"
  | "quiz"
  | "teleprompter"
  | "offline-interview"
  | "warmup";

export interface ProgramTask {
  label: string;
  detail: string;
  target: ProgramTaskTarget;
  buttonLabel: string;
}

export interface ProgramWeekMeta {
  week: 1 | 2 | 3 | 4;
  title: string;
  subtitle: string;
  days: number[];
  milestoneDay: number;
  milestoneTitle: string;
}

export interface ProgramDay {
  day: number;
  week: 1 | 2 | 3 | 4;
  title: string;
  focus: string;
  minutes: number;
  milestoneBadge?: string;
  bisayaNote: string;
  tagalogNote: string;
  tasks: ProgramTask[];
}

export const PROGRAM_WEEKS: ProgramWeekMeta[] = [
  {
    week: 1,
    title: "Crisp Sounds & Ear Clarity",
    subtitle: "P/F, B/V, TH, Vowels & word endings",
    days: [1, 2, 3, 4, 5, 6, 7],
    milestoneDay: 7,
    milestoneTitle: "Sound Clarity Finisher",
  },
  {
    week: 2,
    title: "Natural Everyday & Work Phrasing",
    subtitle: "Swap literal habits for global English",
    days: [8, 9, 10, 11, 12, 13, 14],
    milestoneDay: 14,
    milestoneTitle: "Natural Phrasing Pro",
  },
  {
    week: 3,
    title: "Rhythm, Flow & Shadowing",
    subtitle: "Native cadence, pauses & pacing",
    days: [15, 16, 17, 18, 19, 20, 21],
    milestoneDay: 21,
    milestoneTitle: "Rhythm & Flow Master",
  },
  {
    week: 4,
    title: "Interviews & Delivery Confidence",
    subtitle: "Recruiter Q&A, fast scripts & mastery",
    days: [22, 23, 24, 25, 26, 27, 28, 29, 30],
    milestoneDay: 30,
    milestoneTitle: "30-Day Fluent Speaker",
  },
];

export const THIRTY_DAY_PLAN: ProgramDay[] = [
  // Week 1: Crisp Sounds & Ear Clarity
  {
    day: 1,
    week: 1,
    title: "Reset Your Voice & Warm Up",
    focus: "Start light with a 2-minute warm-up and your first P vs F contrast.",
    minutes: 4,
    bisayaNote:
      "Sugod lang sa gamay nga lakang! Ayaw pagdali — 4 minutos matag adlaw igo na para maanad imong dila.",
    tagalogNote:
      "Magsimula sa magaan! Hindi kailangan magmadali — 4 minuto araw-araw sapat na para masanay ang dila mo.",
    tasks: [
      {
        label: "Complete today's 2-Min Warm-Up",
        detail: "Wake up your voice with a sound pair, phrase, and 30-second prompt.",
        target: "warmup",
        buttonLabel: "Open Warm-Up",
      },
      {
        label: "Practice P vs F Sound Drills",
        detail: "Listen to pin/fin and copy/coffee, then say them out loud 3 times each.",
        target: "sound-drills",
        buttonLabel: "Open Sound Drills",
      },
    ],
  },
  {
    day: 2,
    week: 1,
    title: "Feel the Buzz: B vs V",
    focus: "Separate closed-lip B from gently vibrating V sounds.",
    minutes: 4,
    bisayaNote:
      "I-touch ang ibabaw nga ngipon sa ubos nga ngabil para sa 'very' ug 'van' — bation nimo ang gamayng kurog.",
    tagalogNote:
      "Idikit nang bahagya ang itaas na ngipin sa ibabang labi para sa 'very' at 'van' — may konting vibrate dapat.",
    tasks: [
      {
        label: "Run the B vs V Sound Drill deck",
        detail: "Record yourself saying 'berry' and 'very' side by side.",
        target: "sound-drills",
        buttonLabel: "Open Sound Drills",
      },
      {
        label: "Play 1 Ear Trainer Quiz round",
        detail: "Train your ears to catch tricky sound pairs instantly.",
        target: "quiz",
        buttonLabel: "Play Quiz",
      },
    ],
  },
  {
    day: 3,
    week: 1,
    title: "Clean TH Placement",
    focus: "Replace hard T/D with airy, natural TH in think, three, and they.",
    minutes: 5,
    bisayaNote:
      "I-gawas gamay ang tumoy sa dila taliwala sa ngipon. Dili kinahanglan og kusog nga hangin — relaks lang.",
    tagalogNote:
      "Ilabas nang bahagya ang dulo ng dila sa pagitan ng ngipin. Relax lang at huwag ipilit na matigas na T o D.",
    tasks: [
      {
        label: "Practice the Clear TH Sounds deck",
        detail: "Read the practice sentence slow first, then at normal speed.",
        target: "sound-drills",
        buttonLabel: "Open Sound Drills",
      },
      {
        label: "Finish today's 2-Min Warm-Up",
        detail: "Keep your daily speaking streak moving effortlessly.",
        target: "warmup",
        buttonLabel: "Open Warm-Up",
      },
    ],
  },
  {
    day: 4,
    week: 1,
    title: "Short vs Long Vowels",
    focus: "Hear and speak the difference between live/leave and ship/sheep.",
    minutes: 4,
    bisayaNote:
      "Mubo ug relaks ang 'sit' ug 'live'; medyo taas ug naay gamayng ngisi ang 'seat' ug 'leave'.",
    tagalogNote:
      "Maikli at relax ang 'sit' at 'live'; mahaba at bahagyang nakangiti ang 'seat' at 'leave'.",
    tasks: [
      {
        label: "Practice Short vs Long Vowels",
        detail: "Tap Normal then Slow to lock in vowel length differences.",
        target: "sound-drills",
        buttonLabel: "Open Sound Drills",
      },
      {
        label: "Test your ear with Ear Trainer",
        detail: "Aim for at least 6 out of 8 correct in one quick round.",
        target: "quiz",
        buttonLabel: "Play Quiz",
      },
    ],
  },
  {
    day: 5,
    week: 1,
    title: "Crisp Word Endings",
    focus: "Keep final -T, -D, and -S clear on words like asked, worked, and guests.",
    minutes: 5,
    bisayaNote:
      "Ayaw lamuya ang kataposang letra sa pulong. Hatagi og gaan pero klaro nga tapik sa tumoy.",
    tagalogNote:
      "Huwag lunukin ang huling tunog sa salita. Bigyan ng magaan pero malinaw na tapik ang -ED at -S.",
    tasks: [
      {
        label: "Practice Crisp Word Endings",
        detail: "Compare work/worked and guest/guests and record one take.",
        target: "sound-drills",
        buttonLabel: "Open Sound Drills",
      },
      {
        label: "Warm up out loud",
        detail: "Say the 30-second prompt while keeping every word ending crisp.",
        target: "warmup",
        buttonLabel: "Open Warm-Up",
      },
    ],
  },
  {
    day: 6,
    week: 1,
    title: "Sound Drill Combo Review",
    focus: "Revisit your two hardest sound pairs and sharpen your listening speed.",
    minutes: 5,
    bisayaNote:
      "Balika ang duha ka deck nga pinakalisod nimo. Ang balik-balik nga pagpraktis maoy magpalimpyo sa tingog.",
    tagalogNote:
      "Balikan ang dalawang pinakamahirap na sound pairs para sa'yo. Repetition ang nagpapalinaw ng pronunciation.",
    tasks: [
      {
        label: "Replay your 2 toughest Sound Drills",
        detail: "Record and compare your take against the bundled native clip.",
        target: "sound-drills",
        buttonLabel: "Open Sound Drills",
      },
      {
        label: "Beat your Ear Trainer score",
        detail: "Play a fast round and build a combo streak.",
        target: "quiz",
        buttonLabel: "Play Quiz",
      },
    ],
  },
  {
    day: 7,
    week: 1,
    title: "Week 1 Check-In: Clarity Finisher",
    focus: "Celebrate 7 days of ear & pronunciation practice with a full read-aloud.",
    minutes: 5,
    milestoneBadge: "Sound Clarity Finisher",
    bisayaNote:
      "Congrats sa Week 1! Mas limpyo na imong paminaw ug mas alerto na imong dalunggan sa English sounds.",
    tagalogNote:
      "Congrats sa Week 1! Mas matalas na ang tenga mo at mas malinaw na ang basic English sounds mo.",
    tasks: [
      {
        label: "Complete today's 2-Min Warm-Up",
        detail: "Focus on relaxed breath and crisp consonants.",
        target: "warmup",
        buttonLabel: "Open Warm-Up",
      },
      {
        label: "Play one Ear Trainer Quiz",
        detail: "Notice how much easier it feels compared to Day 2.",
        target: "quiz",
        buttonLabel: "Play Quiz",
      },
      {
        label: "Try 1 short Teleprompter read",
        detail: "Use the free on-device Pace & Filler check with no pressure.",
        target: "teleprompter",
        buttonLabel: "Open Teleprompter",
      },
    ],
  },

  // Week 2: Natural Everyday & Work Phrasing
  {
    day: 8,
    week: 2,
    title: "Polite, Natural Phone Openers",
    focus: "Swap 'for a while' and 'revert back' for smooth global phrasing.",
    minutes: 4,
    bisayaNote:
      "Sayon ra i-upgrade ang imong call habits: pulihi og 'just a moment' ug 'follow up' para mainiton paminawon.",
    tagalogNote:
      "Madaling i-upgrade ang common phone habits: palitan ng 'just a moment' at 'follow up' para mas natural sa foreign speakers.",
    tasks: [
      {
        label: "Study Work & Calls Native Upgrades",
        detail: "Listen to 5 Work & Calls cards and save your top 2 to Phrasebook.",
        target: "phrase-upgrades",
        buttonLabel: "Open Upgrades",
      },
      {
        label: "Complete today's 2-Min Warm-Up",
        detail: "Practice saying your new phrase smoothly out loud.",
        target: "warmup",
        buttonLabel: "Open Warm-Up",
      },
    ],
  },
  {
    day: 9,
    week: 2,
    title: "Polite Requests & Forms",
    focus: "Master 'fill out the form', 'could you say that one more time', and empathy.",
    minutes: 4,
    bisayaNote:
      "Hinumdomi: 'fill UP' sa tubig, 'fill OUT' sa form. Gamay nga detalye pero dakong boost sa professionalism.",
    tagalogNote:
      "Tandaan: 'fill UP' sa baso, 'fill OUT' sa form. Maliit na tweak pero malakas ang dating sa work calls.",
    tasks: [
      {
        label: "Practice Work & Calls Upgrades again",
        detail: "Record the example-in-context sentences and play them back.",
        target: "phrase-upgrades",
        buttonLabel: "Open Upgrades",
      },
      {
        label: "Try a Native Swap Quiz round",
        detail: "Lock in the most natural native phrasing under light pressure.",
        target: "quiz",
        buttonLabel: "Play Quiz",
      },
    ],
  },
  {
    day: 10,
    week: 2,
    title: "Sound Smooth on Zoom Meetings",
    focus: "Use natural phrases like 'you're on mute' and 'quick question before we move on'.",
    minutes: 4,
    bisayaNote:
      "Mas confident paminawon sa remote calls kung mubo ug diretso imong opening lines.",
    tagalogNote:
      "Mas confident ka sa Zoom kapag maikli at direkta ang jump-in phrases mo.",
    tasks: [
      {
        label: "Filter Native Upgrades to Meetings",
        detail: "Listen to all 5 Meetings cards and save your favorites.",
        target: "phrase-upgrades",
        buttonLabel: "Open Upgrades",
      },
      {
        label: "Warm up with today's prompt",
        detail: "Deliver your 30-second answer like you're on a team sync.",
        target: "warmup",
        buttonLabel: "Open Warm-Up",
      },
    ],
  },
  {
    day: 11,
    week: 2,
    title: "Everyday English Habits",
    focus: "Upgrade 'open the lights', 'avail the promo', and 'where do you stay?'.",
    minutes: 4,
    bisayaNote:
      "Ang tinuod nga fluency makita sa gagmayng adlaw-adlaw nga estorya — turn on/off, have lunch yet, live in.",
    tagalogNote:
      "Sa araw-araw na usapan lumalabas ang natural fluency — turn on/off, have lunch yet, at where do you live.",
    tasks: [
      {
        label: "Filter Native Upgrades to Everyday",
        detail: "Say each natural line out loud twice with a relaxed tone.",
        target: "phrase-upgrades",
        buttonLabel: "Open Upgrades",
      },
      {
        label: "Play 1 Native Swap Quiz round",
        detail: "Try to hit a 3x combo streak on Everyday and Work swaps.",
        target: "quiz",
        buttonLabel: "Play Quiz",
      },
    ],
  },
  {
    day: 12,
    week: 2,
    title: "Upgrade Your Interview Phrases",
    focus: "Replace 'last 2022', 'cope up', and 'that's all' with strong recruiter phrasing.",
    minutes: 5,
    bisayaNote:
      "Sa interview, importante ang kataposang linya — taposa sa leksyon o resulta, dili sa 'that's all'.",
    tagalogNote:
      "Sa interview, malakas ang impact ng closing line — magtapos sa takeaway o result, hindi 'that's all'.",
    tasks: [
      {
        label: "Filter Native Upgrades to Interviews",
        detail: "Listen to every card and save at least 2 to your Phrasebook.",
        target: "phrase-upgrades",
        buttonLabel: "Open Upgrades",
      },
      {
        label: "Answer 1 Offline Interview prompt",
        detail: "Use one upgraded phrase inside your recorded answer.",
        target: "offline-interview",
        buttonLabel: "Open Interview",
      },
    ],
  },
  {
    day: 13,
    week: 2,
    title: "Rapid Native Swap Challenge",
    focus: "Recall natural phrasing quickly without overthinking grammar rules.",
    minutes: 4,
    bisayaNote:
      "Salig sa imong una nga instinct! Kung magpraktis ka og paspas, mas automatic na nigawas sa tinuod nga call.",
    tagalogNote:
      "Magtiwala sa instinct mo! Kapag sanay ka sa mabilis na recall, automatic na ito sa totoong calls.",
    tasks: [
      {
        label: "Play 2 Native Swap Quiz rounds",
        detail: "Replay any missed cards right from the result summary.",
        target: "quiz",
        buttonLabel: "Play Quiz",
      },
      {
        label: "Review saved phrases in Upgrades",
        detail: "Read 4 cards out loud with natural contractions (I'll, you're, we'll).",
        target: "phrase-upgrades",
        buttonLabel: "Open Upgrades",
      },
    ],
  },
  {
    day: 14,
    week: 2,
    title: "Week 2 Check-In: Phrasing Pro",
    focus: "Almost halfway! Combine clear sounds with natural global phrasing.",
    minutes: 5,
    milestoneBadge: "Natural Phrasing Pro",
    bisayaNote:
      "14 ka adlaw na! Dili lang klaro imong pronunciation — mas natural ug global na pud imong mga linya.",
    tagalogNote:
      "Halfway na halos! Bukod sa malinaw na tunog, mas global at natural na rin ang mga English phrases mo.",
    tasks: [
      {
        label: "Complete today's 2-Min Warm-Up",
        detail: "Use relaxed contractions and crisp endings.",
        target: "warmup",
        buttonLabel: "Open Warm-Up",
      },
      {
        label: "Score yourself on Native Swap Quiz",
        detail: "Aim for 7/8 or 8/8 to celebrate Week 2.",
        target: "quiz",
        buttonLabel: "Play Quiz",
      },
      {
        label: "Shadow 1 dialogue intro",
        detail: "Preview next week by listening to a full Shadowing dialogue.",
        target: "shadowing",
        buttonLabel: "Open Shadowing",
      },
    ],
  },

  // Week 3: Rhythm, Flow & Shadowing
  {
    day: 15,
    week: 3,
    title: "Echo a Confident Interview Intro",
    focus: "Copy the warm pacing and stressed words of the Job Interview Opening.",
    minutes: 5,
    bisayaNote:
      "Ayaw lang basaha ang text — sunda ang melody ug hunong gamay sa matag comma sama sa native speaker.",
    tagalogNote:
      "Huwag lang basahin — gayahin ang tono, taas-baba, at maikling pause ng native voice sa bawat linya.",
    tasks: [
      {
        label: "Shadow Job Interview Opening",
        detail: "Play Full Dialogue once, then echo and record all 4 lines.",
        target: "shadowing",
        buttonLabel: "Open Shadowing",
      },
      {
        label: "Finish today's 2-Min Warm-Up",
        detail: "Warm up your jaw and breath before recording.",
        target: "warmup",
        buttonLabel: "Open Warm-Up",
      },
    ],
  },
  {
    day: 16,
    week: 3,
    title: "Calm Customer Support Flow",
    focus: "Practice steady, reassuring British cadence for de-escalating upset callers.",
    minutes: 5,
    bisayaNote:
      "Kung kalmado ug hinay gamay imong tingog, mas dali ma-relax ang nasuko nga customer.",
    tagalogNote:
      "Kapag kalmado at steady ang tono mo, mas madaling kumalma ang stressed na customer.",
    tasks: [
      {
        label: "Shadow Calm Customer Support Call",
        detail: "Listen at Slow speed once, then match Normal speed cleanly.",
        target: "shadowing",
        buttonLabel: "Open Shadowing",
      },
      {
        label: "Run one quick Ear Trainer Quiz",
        detail: "Keep your listening focus sharp on vowel and consonant contrasts.",
        target: "quiz",
        buttonLabel: "Play Quiz",
      },
    ],
  },
  {
    day: 17,
    week: 3,
    title: "Crisp Remote Team Stand-Up",
    focus: "Deliver a short Yesterday / Today / Blocker update with zero rambling.",
    minutes: 5,
    bisayaNote:
      "Hunong kadali taliwala sa Yesterday ug Today. Ang clean pause mas maayo kaysa sa 'uhm' o 'ah'.",
    tagalogNote:
      "Maglagay ng mabilis na pause sa pagitan ng Yesterday at Today — mas pro ito kaysa puro 'uhm'.",
    tasks: [
      {
        label: "Shadow Remote Team Stand-Up",
        detail: "Record lines 1–4 and replay to check your final -ED endings.",
        target: "shadowing",
        buttonLabel: "Open Shadowing",
      },
      {
        label: "Check fillers in Teleprompter",
        detail: "Read one script using the free on-device Filler & WPM tracker.",
        target: "teleprompter",
        buttonLabel: "Open Teleprompter",
      },
    ],
  },
  {
    day: 18,
    week: 3,
    title: "Find Your Broadcast Voice",
    focus: "Practice clear pacing and warm energy on a scrolling TV Reporter script.",
    minutes: 5,
    bisayaNote:
      "Ngisi gamay samtang nagbasa — mausab gyud ang kahayag ug kumpiyansa sa imong tingog!",
    tagalogNote:
      "Ngumiti nang bahagya habang nagbabasa — maririnig agad ang energy at confidence sa boses mo.",
    tasks: [
      {
        label: "Read a Teleprompter script out loud",
        detail: "Pick TV Reporter or Airline Speaker and run it at 140–155 WPM.",
        target: "teleprompter",
        buttonLabel: "Open Teleprompter",
      },
      {
        label: "Complete today's 2-Min Warm-Up",
        detail: "Loosen up your articulation before reading.",
        target: "warmup",
        buttonLabel: "Open Warm-Up",
      },
    ],
  },
  {
    day: 19,
    week: 3,
    title: "Stop Swallowing Words When Fast",
    focus: "Keep every syllable crisp as you nudge Teleprompter speed up.",
    minutes: 5,
    bisayaNote:
      "Kung magsugod na og kagamay o ka-blur imong mga pulong, hinayi og 10 WPM — clarity una sa speed.",
    tagalogNote:
      "Kapag nagkaka-bulol na, ibaba ng 10 WPM — laging una ang clarity bago ang bilis.",
    tasks: [
      {
        label: "Try Speed Drill in Teleprompter",
        detail: "Focus on clean mouth movement and gentle breath pauses.",
        target: "teleprompter",
        buttonLabel: "Open Teleprompter",
      },
      {
        label: "Review Word Endings Sound Drill",
        detail: "Refresh -T, -D, and -S finishes after fast speaking.",
        target: "sound-drills",
        buttonLabel: "Open Sound Drills",
      },
    ],
  },
  {
    day: 20,
    week: 3,
    title: "Write & Save Your Own Script",
    focus: "Turn your real job intro or pitch into a custom Teleprompter script.",
    minutes: 6,
    bisayaNote:
      "I-save imong tinuod nga 'Tell me about yourself' sa Teleprompter para ma-praktis nimo bisan walay internet.",
    tagalogNote:
      "I-save ang sarili mong 'Tell me about yourself' sa Teleprompter para ma-practice mo kahit offline.",
    tasks: [
      {
        label: "Practice a custom script in Teleprompter",
        detail: "Use My Saved Scripts to rehearse a 45-second personal intro.",
        target: "teleprompter",
        buttonLabel: "Open Teleprompter",
      },
      {
        label: "Shadow your favorite dialogue again",
        detail: "Echo it smoothly without pausing between words.",
        target: "shadowing",
        buttonLabel: "Open Shadowing",
      },
    ],
  },
  {
    day: 21,
    week: 3,
    title: "Week 3 Check-In: Rhythm Master",
    focus: "Lock in smooth flow, natural pauses, and zero-panic pacing.",
    minutes: 5,
    milestoneBadge: "Rhythm & Flow Master",
    bisayaNote:
      "3 ka semana na! Nakahibalo na ka unsaon pag-pause, pag-stress, ug pagdala sa tingog sama sa pro.",
    tagalogNote:
      "3 linggo ka na! Alam mo na kung paano huminto nang tama, magdiin ng words, at magsalita nang steady.",
    tasks: [
      {
        label: "Play Full Dialogue in Shadowing Studio",
        detail: "Record one clean final take and compare your progress.",
        target: "shadowing",
        buttonLabel: "Open Shadowing",
      },
      {
        label: "Play 1 mixed Quiz round",
        detail: "Keep your listening reflex and phrase choices razor sharp.",
        target: "quiz",
        buttonLabel: "Play Quiz",
      },
    ],
  },

  // Week 4: Interviews, Fast Delivery & Confidence
  {
    day: 22,
    week: 4,
    title: "Tell Me About Yourself (Timed)",
    focus: "Deliver a structured 45-second answer using Present → Past → Future.",
    minutes: 5,
    bisayaNote:
      "Mubo nga storya lang: unsa imong ginabuhat karon, unsay imong experience, ug nganong ganahan ka sa role.",
    tagalogNote:
      "Simple formula lang: ano ang ginagawa mo ngayon, solid na experience, at bakit exciting ang role na ito.",
    tasks: [
      {
        label: "Practice in Offline Interview",
        detail: "Answer Question 1 out loud, replay your recording, and refine.",
        target: "offline-interview",
        buttonLabel: "Open Interview",
      },
      {
        label: "Review Interview Native Upgrades",
        detail: "Double-check your phrasing for crisp, confident transitions.",
        target: "phrase-upgrades",
        buttonLabel: "Open Upgrades",
      },
    ],
  },
  {
    day: 23,
    week: 4,
    title: "Handling Tough Conversations Calmly",
    focus: "Practice empathy-first answers for tough situations, teammates, or everyday conflict.",
    minutes: 5,
    bisayaNote:
      "Sugod pirmi sa pagpaminaw ug pagsabot usa ka mohatag og solusyon — mao nay ganahan paminawon bisan asa.",
    tagalogNote:
      "Unahin lagi ang empathy at kalmadong tono bago ang solution — malakas ang impact nito sa kahit anong interview.",
    tasks: [
      {
        label: "Run an Offline Interview track",
        detail: "Record 2 answers focusing on Situation, Action, and Result.",
        target: "offline-interview",
        buttonLabel: "Open Interview",
      },
      {
        label: "Shadow Calm Customer Support Call",
        detail: "Lock in the warm apology and action-first closing line.",
        target: "shadowing",
        buttonLabel: "Open Shadowing",
      },
    ],
  },
  {
    day: 24,
    week: 4,
    title: "Strengths & Real Growth Stories",
    focus: "Answer behavioral questions honestly without cliché memorized lines.",
    minutes: 5,
    bisayaNote:
      "Imbes 'I am a perfectionist', paghatag og tinuod nga habit ug unsay imong gibuhat para mas paspas ug maayo ka.",
    tagalogNote:
      "Sa halip na 'perfectionist', magkwento ng totoong habit at paano ka nag-improve gamit ang practical steps.",
    tasks: [
      {
        label: "Record 2 Offline Interview answers",
        detail: "End each story with one clear sentence about what you learned.",
        target: "offline-interview",
        buttonLabel: "Open Interview",
      },
      {
        label: "Complete today's 2-Min Warm-Up",
        detail: "Say your 30-second prompt without looking at notes.",
        target: "warmup",
        buttonLabel: "Open Warm-Up",
      },
    ],
  },
  {
    day: 25,
    week: 4,
    title: "Cut Fillers Under Pressure",
    focus: "Replace 'uhm', 'like', and 'you know' with calm 1-second pauses.",
    minutes: 5,
    bisayaNote:
      "Ang kahilom nga 1 segundo murag confident paminawon — mas nindot kaysa mapuno og 'uhm'.",
    tagalogNote:
      "Mas confident pakinggan ang 1-second silent pause kaysa sunod-sunod na 'uhm' o 'like'.",
    tasks: [
      {
        label: "Run Teleprompter Filler Check",
        detail: "Try a keynote or podcast opener and aim for 0–2 fillers.",
        target: "teleprompter",
        buttonLabel: "Open Teleprompter",
      },
      {
        label: "Play 1 Native Swap Quiz round",
        detail: "Build speed picking direct, filler-free sentences.",
        target: "quiz",
        buttonLabel: "Play Quiz",
      },
    ],
  },
  {
    day: 26,
    week: 4,
    title: "Sound Like a Team Leader",
    focus: "Practice clear ownership phrases for remote collaboration and stand-ups.",
    minutes: 5,
    bisayaNote:
      "Gamita ang 'Here's what I can do' ug 'I'll keep you posted' para bation nila nga kasaligan ka.",
    tagalogNote:
      "Gamitin ang 'Here's what I can do' at 'I'll keep you posted' para ramdam agad ang ownership at leadership.",
    tasks: [
      {
        label: "Shadow Remote Team Stand-Up",
        detail: "Aim for upbeat opening energy and a crisp closing line.",
        target: "shadowing",
        buttonLabel: "Open Shadowing",
      },
      {
        label: "Review Meetings Native Upgrades",
        detail: "Practice each card aloud like you're speaking to a US manager.",
        target: "phrase-upgrades",
        buttonLabel: "Open Upgrades",
      },
    ],
  },
  {
    day: 27,
    week: 4,
    title: "Full Mock Interview Run",
    focus: "Record 3 consecutive answers without restarting to build real stamina.",
    minutes: 6,
    bisayaNote:
      "Ayaw i-restart kung masayop og gamay! Sa tinuod nga interview, ang pagpadayon nga kalmado maoy sekreto.",
    tagalogNote:
      "Huwag i-restart kahit may mali! Sa totoong interview, ang calm recovery ang nagpapalakas sa impression mo.",
    tasks: [
      {
        label: "Complete 3 Offline Interview answers",
        detail: "Keep going even if you stumble once — practice recovering smoothly.",
        target: "offline-interview",
        buttonLabel: "Open Interview",
      },
      {
        label: "Warm down with a quick Warm-Up",
        detail: "Celebrate finishing a tough mock round.",
        target: "warmup",
        buttonLabel: "Open Warm-Up",
      },
    ],
  },
  {
    day: 28,
    week: 4,
    title: "Polish Your Accent & Clarity",
    focus: "Do a final sharpness pass on vowels, TH, P/F, and B/V.",
    minutes: 5,
    bisayaNote:
      "Hinumdumi: dili kinahanglan mawala imong Filipino identity — ang goal mao ang klaro, natural, ug confident nga English.",
    tagalogNote:
      "Tandaan: hindi kailangan burahin ang sarili mong boses — ang goal ay malinaw, natural, at confident na English.",
    tasks: [
      {
        label: "Pick any 2 Sound Drill decks",
        detail: "Listen and echo every pair once with full energy.",
        target: "sound-drills",
        buttonLabel: "Open Sound Drills",
      },
      {
        label: "Play an Ear Trainer Quiz round",
        detail: "See how effortlessly your ear distinguishes tricky words now.",
        target: "quiz",
        buttonLabel: "Play Quiz",
      },
    ],
  },
  {
    day: 29,
    week: 4,
    title: "Big Broadcast Dress Rehearsal",
    focus: "Read your favorite script at peak energy, clear phrasing, and steady breath.",
    minutes: 5,
    bisayaNote:
      "I-record imong kaugalingon ug paminawa. Kumpara sa Day 1, dako na kaayo ang kalahian sa imong kumpiyansa!",
    tagalogNote:
      "I-record at pakinggan ang sarili mo. Ikumpara sa Day 1 — mararamdaman mo agad ang growth mo!",
    tasks: [
      {
        label: "Deliver a full Teleprompter take",
        detail: "Pick TED Opener, Keynote Pitch, or your own saved script.",
        target: "teleprompter",
        buttonLabel: "Open Teleprompter",
      },
      {
        label: "Play a final Native Swap Quiz",
        detail: "Brush up on every category before graduation day.",
        target: "quiz",
        buttonLabel: "Play Quiz",
      },
    ],
  },
  {
    day: 30,
    week: 4,
    title: "Graduation Day: Speak Fearlessly",
    focus: "Finish your 30-day streak strong, save your progress card, and celebrate!",
    minutes: 5,
    milestoneBadge: "30-Day Fluent Speaker",
    bisayaNote:
      "Congratulations! 30 ka adlaw nga paningkamot — naa na nimo ang habit sa tinuod nga confident English speaker!",
    tagalogNote:
      "Congratulations! 30 araw ng sipag — nasayo na ang tunay na habit ng isang confident English speaker!",
    tasks: [
      {
        label: "Shadow your favorite dialogue once",
        detail: "Hear how smooth, calm, and natural your voice sounds.",
        target: "shadowing",
        buttonLabel: "Open Shadowing",
      },
      {
        label: "Deliver one proud Interview answer",
        detail: "Answer 'Why should we hire you?' out loud with full confidence.",
        target: "offline-interview",
        buttonLabel: "Open Interview",
      },
      {
        label: "Finish your Day 30 Quiz victory lap",
        detail: "Then open Progress to share your 30-Day PNG card!",
        target: "quiz",
        buttonLabel: "Play Quiz",
      },
    ],
  },
];

export function getNextProgramDay(completedDays: number[]): number {
  const done = new Set(completedDays);
  for (let d = 1; d <= 30; d++) {
    if (!done.has(d)) return d;
  }
  return 30;
}
