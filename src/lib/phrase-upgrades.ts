export type PhraseUpgradeCategory =
  | "All"
  | "Work & Calls"
  | "Meetings"
  | "Everyday"
  | "Interviews";

export const PHRASE_UPGRADE_CATEGORIES: PhraseUpgradeCategory[] = [
  "All",
  "Work & Calls",
  "Meetings",
  "Everyday",
  "Interviews",
];

export interface PhraseUpgradeCard {
  id: string;
  category: Exclude<PhraseUpgradeCategory, "All">;
  insteadOf: string;
  sayThis: string;
  why: string;
  bisayaTip: string;
  tagalogTip: string;
  exampleInContext: string;
}

export const PHRASE_UPGRADES: PhraseUpgradeCard[] = [
  {
    id: "revert-back",
    category: "Work & Calls",
    insteadOf: "I will revert back to you.",
    sayThis: "I'll follow up with you as soon as I have an update.",
    why: "'Revert' already means go back, so global teams prefer 'follow up' or 'get back to you'.",
    bisayaTip:
      "Dili na kinahanglan ang 'back' — mas natural ug mainiton paminawon ang 'follow up' o 'get back to you'.",
    tagalogTip:
      "Hindi na kailangan ng 'back' — mas natural at professional sa foreign clients ang 'get back to you' o 'follow up'.",
    exampleInContext:
      "Thanks for waiting! I'll follow up with you by 3 PM once the billing team checks this.",
  },
  {
    id: "for-a-while",
    category: "Work & Calls",
    insteadOf: "For a while, please.",
    sayThis: "Just a moment, please — I'll check that for you.",
    why: "'For a while' sounds like a long wait to US/UK callers; 'just a moment' sounds quick and polite.",
    bisayaTip:
      "Naanad ta sa 'for a while' pero para sa native speakers murag dugay na kaayo na. Gamita ang 'just a moment' o 'give me a second'.",
    tagalogTip:
      "Para sa native speakers, parang matagal ang 'for a while'. Mas magaan at mabilis pakinggan ang 'just a moment' o 'one second, please'.",
    exampleInContext:
      "Just a moment, please — I'm pulling up your account details right now.",
  },
  {
    id: "fill-up-form",
    category: "Work & Calls",
    insteadOf: "Kindly fill up the form.",
    sayThis: "Please fill out the form when you get a chance.",
    why: "You fill *up* a glass with water, and you fill *out* a form or application.",
    bisayaTip:
      "Hinumdomi: 'fill UP' sa tubig, 'fill OUT' sa form. Mas limpyo ug modern paminawon ang 'please' imbes 'kindly'.",
    tagalogTip:
      "Tandaan: 'fill UP' para sa baso o tangke, 'fill OUT' para sa form. Mas casual at natural ang 'please' kaysa 'kindly'.",
    exampleInContext:
      "Could you please fill out this short survey after our call today?",
  },
  {
    id: "same-concern",
    category: "Work & Calls",
    insteadOf: "I understand your concern already.",
    sayThis: "I completely understand where you're coming from.",
    why: "Dropping 'already' removes the slightly impatient tone and builds instant empathy.",
    bisayaTip:
      "Sa Bisaya, pirmi ta mugamit og 'na' ('already'). Sa English, usahay murag nagdali paminawon — mas maayo nga tangtangon na.",
    tagalogTip:
      "Madalas natin isama ang 'already' dahil sa 'na' sa Tagalog, pero minsan tunog nagmamadali sa English. Mas warm ang 'I completely understand'.",
    exampleInContext:
      "I completely understand where you're coming from — let's get this sorted right away.",
  },
  {
    id: "repeat-again",
    category: "Work & Calls",
    insteadOf: "Can you repeat again?",
    sayThis: "Could you say that one more time, please?",
    why: "'Repeat' already means say again, so pairing it with 'again' sounds redundant.",
    bisayaTip:
      "Usa ra ka pulong ang gamiton: dili 'repeat again'. Mas matinahuron ug hamis ang 'Could you say that one more time?'.",
    tagalogTip:
      "Doble na ang 'repeat again'. Mas magalang at natural pakinggan ang 'Could you say that one more time?'.",
    exampleInContext:
      "Sorry, the line cut out briefly — could you say that one more time, please?",
  },
  {
    id: "do-the-needful",
    category: "Meetings",
    insteadOf: "Please do the needful.",
    sayThis: "Could you take care of the next step when you can?",
    why: "'Do the needful' sounds old-fashioned and vague to North American and Australian teams.",
    bisayaTip:
      "Mas klaro ug propesyonal kung i-ingon nimo unsa gyud ang sunod buhaton — sama sa 'take care of this' o 'handle the update'.",
    tagalogTip:
      "Mas malinaw at modern sa global teams kapag direkta ang action, gaya ng 'Could you handle the next step?'.",
    exampleInContext:
      "I've sent the approved invoice — could you take care of the transfer before Friday?",
  },
  {
    id: "note-on-that",
    category: "Meetings",
    insteadOf: "Noted on this.",
    sayThis: "Got it, thanks for the heads-up!",
    why: "'Noted on this' can sound stiff or cold; 'Got it' or 'Makes sense' feels collaborative.",
    bisayaTip:
      "Okay ra ang 'Noted' sa chat pero mas friendly ug confident ang 'Got it, thanks!' sa Slack o Zoom meetings.",
    tagalogTip:
      "Medyo stiff ang 'Noted on this' para sa US/UK teams. Mas friendly at natural ang 'Got it, thanks for letting me know!'.",
    exampleInContext:
      "Got it, thanks for the heads-up! I'll update the slide deck before tomorrow's sync.",
  },
  {
    id: "can-i-ask-question",
    category: "Meetings",
    insteadOf: "Can I ask a question? Wait lang.",
    sayThis: "Quick question before we move on —",
    why: "A crisp lead-in keeps meeting momentum smooth and helps you jump in with confidence.",
    bisayaTip:
      "Ayaw na pagpananghid og dugay. Diretso na sa 'Quick question before we move on' para lig-on paminawon imong tingog.",
    tagalogTip:
      "Diretso at confident ang 'Quick question before we move on' — hindi mo kailangan huminto o mag-hesitate sa calls.",
    exampleInContext:
      "Quick question before we move on — should we send the draft to the client today or Monday?",
  },
  {
    id: "mute-unmute",
    category: "Meetings",
    insteadOf: "You are in mute.",
    sayThis: "I think you're on mute!",
    why: "In natural English we say *on* mute, *on* hold, and *on* a call — not *in*.",
    bisayaTip:
      "Gamita ang 'ON': on mute, on hold, on a call. Gamay ra ni nga detalye pero dako kaayo og tabang!",
    tagalogTip:
      "Laging 'ON' ang gamit: on mute, on hold, on a call — hindi 'in mute'.",
    exampleInContext:
      "Hey Alex, I think you're on mute — we can see your lips moving!",
  },
  {
    id: "no-more-questions",
    category: "Meetings",
    insteadOf: "None on my end already.",
    sayThis: "Nothing else from my side — thanks, everyone!",
    why: "Natural closing lines help you wrap up remote meetings smoothly and warmly.",
    bisayaTip:
      "Nindot ni pang-closing sa stand-up call: mubo, limpyo, ug confident nga pagtapos.",
    tagalogTip:
      "Swabe at confident pakinggan sa dulo ng Zoom meeting — natural na natural para sa remote teams.",
    exampleInContext:
      "Nothing else from my side — thanks, everyone! Have a great rest of your day.",
  },
  {
    id: "open-close-lights",
    category: "Everyday",
    insteadOf: "Open the lights / Close the fan.",
    sayThis: "Turn on the lights / Turn off the fan.",
    why: "Use 'turn on/off' for electronics and switches; 'open/close' is for doors and windows.",
    bisayaTip:
      "Tungod sa 'ablihi' ug 'sirad-i', ma-translate nato og 'open/close'. Sa English, 'turn on/off' para sa kuryente.",
    tagalogTip:
      "Dahil sa 'buksan' at 'isara', nagiging 'open/close'. Sa English, 'turn on/off' para sa ilaw, TV, at electric fan.",
    exampleInContext:
      "Could you turn off the AC when you leave the conference room?",
  },
  {
    id: "avail-promo",
    category: "Everyday",
    insteadOf: "I want to avail the promo.",
    sayThis: "I'd like to use the discount / take advantage of that offer.",
    why: "Native speakers rarely use 'avail' on its own in everyday conversation.",
    bisayaTip:
      "Dili kasagaran gamiton ang 'avail' sa gawas. Mas natural ang 'claim the discount', 'use the promo', o 'sign up for'.",
    tagalogTip:
      "Sa US at UK, bihira gamitin ang 'avail' nang walang 'of'. Mas natural ang 'use the promo' o 'sign up for the plan'.",
    exampleInContext:
      "I'd love to take advantage of that free trial before the month ends.",
  },
  {
    id: "where-do-you-stay",
    category: "Everyday",
    insteadOf: "Where do you stay?",
    sayThis: "Where do you live?",
    why: "'Stay' usually means visiting temporarily (like a hotel); 'live' is for your home city.",
    bisayaTip:
      "Ang 'stay' murag nagbakasyon ra o nag-hotel. Kung permanent nga balay, gamita ang 'Where do you live?'.",
    tagalogTip:
      "Ang 'stay' ay para sa temporary (hotel/bakasyon). Kapag tinatanong ang tirahan, 'Where do you live?' ang tama.",
    exampleInContext:
      "I live in Cebu, though I sometimes stay in Manila for work trips.",
  },
  {
    id: "take-dinner",
    category: "Everyday",
    insteadOf: "Did you already take your lunch?",
    sayThis: "Have you had lunch yet?",
    why: "Native speakers 'have' meals (not 'take' meals), and 'yet' sounds natural in questions.",
    bisayaTip:
      "Mas relaxed ug native paminawon ang 'Have you eaten yet?' o 'Did you grab lunch yet?' imbes 'take lunch'.",
    tagalogTip:
      "Mas casual at natural ang 'Have you had lunch yet?' o 'Did you grab lunch?' kaysa 'take lunch'.",
    exampleInContext:
      "Hey! Have you had lunch yet, or do you want to grab something nearby?",
  },
  {
    id: "graduated-last",
    category: "Interviews",
    insteadOf: "I graduated last 2022.",
    sayThis: "I graduated in 2022.",
    why: "Use 'in' before a specific year; 'last' is only for relative words like 'last year'.",
    bisayaTip:
      "Ayaw gamita ang 'last' kung naay eksaktong tuig. 'In 2022', pero 'last year' kung walay numero.",
    tagalogTip:
      "Huwag gamitin ang 'last' kapag may number ng taon. 'In 2022', o 'last year' kapag walang eksaktong taon.",
    exampleInContext:
      "I graduated in 2022 with a degree in IT and jumped straight into remote support.",
  },
  {
    id: "coped-up",
    category: "Interviews",
    insteadOf: "I was able to cope up with the pressure.",
    sayThis: "I handled the pressure well and kept everything on track.",
    why: "'Cope with' has no 'up', and 'handled well' sounds stronger and more confident in interviews.",
    bisayaTip:
      "Walay 'up' ang 'cope' — 'cope with' ra. Pero sa interview, mas lig-on paminawon ang 'I stayed calm and handled it well'.",
    tagalogTip:
      "Walang 'up' ang 'cope with'. Sa interview, mas confident at strong ang 'I handled the pressure well'.",
    exampleInContext:
      "Even during peak holiday volume, I handled the pressure well and hit every target.",
  },
  {
    id: "handle-stress",
    category: "Interviews",
    insteadOf: "My weakness is I am a perfectionist.",
    sayThis: "I sometimes spend too long double-checking, so I use time limits to stay fast.",
    why: "Recruiters love specific, real answers paired with the practical habit you built to improve.",
    bisayaTip:
      "Sum-ol na sa HR ang 'perfectionist'. Isulti ang tinuod nga habit ug unsay imong gibuhat para mo-improve.",
    tagalogTip:
      "Gasgas na sa recruiters ang 'perfectionist'. Mas gusto nila ang honest na example plus paano mo ito inaayos.",
    exampleInContext:
      "Earlier in my career I spent too long polishing drafts, so now I set a 20-minute timer first.",
  },
  {
    id: "story-ending",
    category: "Interviews",
    insteadOf: "So yeah, that's all.",
    sayThis: "What I learned from that experience was how much early communication matters.",
    why: "Finishing an interview story with a clear takeaway makes you sound senior and memorable.",
    bisayaTip:
      "Ayaw taposa sa 'that's all'! Hatagi og 1-sentence nga leksyon o resulta para ma-impress ang recruiter.",
    tagalogTip:
      "Iwasang tapusin ang sagot sa 'that's all'. Mag-end sa isang malinaw na lesson o result para solid ang closing.",
    exampleInContext:
      "What I learned from that experience was to flag delays early so clients always feel informed.",
  },
];
