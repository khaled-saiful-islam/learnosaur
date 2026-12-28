/**
 * Everything we say aloud ourselves. The rest comes from the game. The server speaks only what's in
 * the game or in its own copy of this list, `backend/app/voice/phrases.json`. Change both together.
 */
export const PHRASES = {
  notQuite: "Not quite. Have another look.",
  wantToStop: "Do you want to stop?",
  startAgain: "Next time, you start again from the beginning.",
  keepPlaying: "Keep playing",
  yesStop: "Yes, stop",
  oneStar: "One star!",
  twoStars: "Two stars!",
  threeStars: "Three stars!",
  playAgain: "Play again",
  done: "Done",
  savedLater: "We'll save your stars when the internet is back.",
  enterPinToSave: "Enter your PIN again to save your stars.",
  bestIsTwo: "Your best is 2 stars.",
  bestIsThree: "Your best is 3 stars.",

  whichNest: "Which nest does it go in?",
  everyEggIsHome: "Every egg is home!",

  whichTwo: "Which two go together?",
  familyIsHere: "The whole family is here!",
  whichPlate: "Which plate comes next?",
  platesAreBack: "All the plates are back!",

  whichStone: "Which stone has the mistake?",
  noMistakeHere: "No mistake here.",
  everyFossilIsAwake: "Every fossil is awake!",

  whichFlower: "Which flower is right?",
  allTheWayHome: "You ran all the way home!",
} as const;

export type Phrase = (typeof PHRASES)[keyof typeof PHRASES];

const ALL: ReadonlySet<string> = new Set(Object.values(PHRASES));
/** The server refuses to say anything else that isn't in the game. */
export const isPhrase = (text: string): text is Phrase => ALL.has(text);
