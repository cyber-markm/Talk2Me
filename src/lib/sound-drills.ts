export interface SoundDrillPair {
  left: string;
  right: string;
  contrastHint: string;
}

export interface SoundDrillDeck {
  id: string;
  title: string;
  shortLabel: string;
  tag: string;
  mouthCue: string;
  bisayaTip: string;
  tagalogTip: string;
  ttsStyleCue: string;
  pairs: SoundDrillPair[];
  practiceSentence: string;
}

export const SOUND_DRILL_DECKS: SoundDrillDeck[] = [
  {
    id: "p-vs-f",
    title: "P vs F Sounds",
    shortLabel: "P / F",
    tag: "Consonants",
    mouthCue:
      "For P, press both lips together then pop air. For F, lightly rest your top teeth on your bottom lip and blow gently — no pop.",
    bisayaTip:
      "Sa Bisaya, usahay magkapareho ang P ug F (sama sa 'kopi' imbes 'coffee'). Hinay-hinaya paghikap sa ibabawng ngipon sa ubos nga ngabil para sa F — naay hangin nga mugawas.",
    tagalogTip:
      "Sa Tagalog, madalas maging P ang F (parang 'kape' vs 'coffee'). Subukang ilapat ang itaas na ngipin sa ibabang labi at umihip nang mahina para marinig ang malinaw na F.",
    ttsStyleCue:
      "warm, natural native English pronunciation coach, clearly contrasting the popped P sound and airy F sound",
    pairs: [
      { left: "pin", right: "fin", contrastHint: "Pop lips vs gentle blow" },
      { left: "pat", right: "fat", contrastHint: "Short pop vs steady air" },
      { left: "cup", right: "cuff", contrastHint: "Close lips vs hold F air" },
      {
        left: "copy",
        right: "coffee",
        contrastHint: "Both lips vs top teeth on lip",
      },
      { left: "past", right: "fast", contrastHint: "Strong P vs smooth F" },
    ],
    practiceSentence: "Please pass the fresh coffee cup before five.",
  },
  {
    id: "b-vs-v",
    title: "B vs V Sounds",
    shortLabel: "B / V",
    tag: "Consonants",
    mouthCue:
      "For B, bounce both lips together. For V, place your top teeth on your bottom lip and hum with your voice — feel a soft buzz.",
    bisayaTip:
      "Para dili mahimong 'bery' ang 'very', ayaw ipikit ang duha ka ngabil. Ipatong ang ngipon sa ubos nga ngabil dayon pag-buzz gamay sa tutunlan.",
    tagalogTip:
      "Para hindi maging 'biber' ang 'beaver' o 'bideo' ang 'video', idikit ang itaas na ngipin sa ibabang labi at patunugin ang lalamunan hanggang may maramdamang konting vibrate.",
    ttsStyleCue:
      "warm, natural native English pronunciation coach, clearly contrasting the closed-lip B sound and vibrating V sound",
    pairs: [
      { left: "berry", right: "very", contrastHint: "Lips bounce vs lip buzz" },
      { left: "boat", right: "vote", contrastHint: "Pop B vs humming V" },
      { left: "best", right: "vest", contrastHint: "Closed lips vs teeth-lip" },
      { left: "ban", right: "van", contrastHint: "Crisp B vs smooth buzz V" },
      { left: "base", right: "vase", contrastHint: "Firm B vs gentle hum V" },
    ],
    practiceSentence: "We booked a very convenient van for the big event.",
  },
  {
    id: "th-sounds",
    title: "Clear TH Sounds",
    shortLabel: "TH",
    tag: "Tongue Placement",
    mouthCue:
      "Let the tip of your tongue peek gently between your front teeth. Blow softly for words like 'think', or hum softly for words like 'they'.",
    bisayaTip:
      "Ayaw i-pulihan og T o D ang TH (dili 'tank yu' o 'dey'). I-gawas gamay ang tumoy sa dila taliwala sa ngipon — mao nay sekreto para limpyo paminawon.",
    tagalogTip:
      "Iwasang gawing T o D ang TH (hindi 'tingk' o 'dey'). Ilabas nang bahagya ang dulo ng dila sa pagitan ng ngipin — soft blow para sa 'thank', may vibration para sa 'they'.",
    ttsStyleCue:
      "warm, natural native English pronunciation coach, clearly articulating soft and voiced TH sounds versus S, T, and D",
    pairs: [
      {
        left: "think",
        right: "sink",
        contrastHint: "Tongue between teeth vs behind",
      },
      { left: "three", right: "tree", contrastHint: "Soft air TH vs crisp T" },
      {
        left: "thank",
        right: "tank",
        contrastHint: "Peek tongue vs tap roof",
      },
      {
        left: "they",
        right: "day",
        contrastHint: "Buzz tongue TH vs hard D",
      },
      {
        left: "breathe",
        right: "breed",
        contrastHint: "Soft humming TH vs tap D",
      },
    ],
    practiceSentence: "Thank you for thinking through these three things with me.",
  },
  {
    id: "short-long-vowels",
    title: "Short vs Long Vowels",
    shortLabel: "Vowels",
    tag: "Vowel Clarity",
    mouthCue:
      "Keep short vowels relaxed and quick ('sit', 'live'). Stretch and smile slightly for long EE sounds ('seat', 'leave').",
    bisayaTip:
      "Sa Bisaya, pareha lang ang paminaw sa 'i' ug 'ee'. Sa English, importante kaayo ang gitas-on: mubo ug relaks ang 'live', taas ug medyo ngisi ang 'leave'.",
    tagalogTip:
      "Sa Tagalog, isa lang ang tunog ng 'i'. Sa English, magkaiba ang kahulugan ng maikli at mahaba: relax at mabilis ang 'ship' at 'live', mahaba at nakangiti nang bahagya ang 'sheep' at 'leave'.",
    ttsStyleCue:
      "warm, natural native English pronunciation coach, clearly contrasting the quick short vowel and stretched long vowel",
    pairs: [
      {
        left: "live",
        right: "leave",
        contrastHint: "Quick relaxed IH vs long EE",
      },
      {
        left: "ship",
        right: "sheep",
        contrastHint: "Short IH vs smiling EE",
      },
      { left: "sit", right: "seat", contrastHint: "Fast drop vs stretched EE" },
      {
        left: "full",
        right: "fool",
        contrastHint: "Soft short UH vs rounded OO",
      },
      { left: "bit", right: "beat", contrastHint: "Quick IH vs long clear EE" },
    ],
    practiceSentence:
      "Please take a seat — we leave in ten minutes to see the ship.",
  },
  {
    id: "word-endings",
    title: "Crisp Word Endings",
    shortLabel: "Endings",
    tag: "Clarity & Grammar",
    mouthCue:
      "Don't swallow the last sound of a word. Lightly tap final -T, -D, and -S so past tense and plurals are easy to catch on calls.",
    bisayaTip:
      "Usahay mawala ang kataposang -ED o -S kung paspas kaayo ta mustorya. Hatagi og gamayng tapik ang tumoy sa pulong — labi na sa 'worked' ug 'asked'.",
    tagalogTip:
      "Huwag lamunin ang huling tunog sa dulo ng salita. Bigyan ng magaan pero malinaw na tapik ang -ED at -S sa 'asked', 'helped', at 'guests' para instant ang clarity sa meetings.",
    ttsStyleCue:
      "warm, natural native English pronunciation coach, clearly pronouncing final -ed, -t, and -s word endings naturally",
    pairs: [
      {
        left: "work",
        right: "worked",
        contrastHint: "Add crisp light T at end",
      },
      { left: "ask", right: "asked", contrastHint: "Clean SK + soft T finish" },
      { left: "help", right: "helped", contrastHint: "End P + gentle T tap" },
      { left: "guest", right: "guests", contrastHint: "Keep both T and S" },
      {
        left: "cost",
        right: "costs",
        contrastHint: "Don't drop the final S",
      },
    ],
    practiceSentence: "She asked the guests if the fixed costs worked for them.",
  },
];

export function getSoundDrillDeckById(id: string): SoundDrillDeck | undefined {
  return SOUND_DRILL_DECKS.find((deck) => deck.id === id);
}
