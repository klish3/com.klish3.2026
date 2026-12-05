/** Every string the story adds, in one place. Counts are passed in. */

const WORDS = [
  "No",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
];

/** A count written out at the start of a sentence, as in "Ten". */
const spell = (value: number): string => WORDS[value] ?? String(value);

export const COPY = {
  skipToCv: "Skip to the CV",
  startAgain: "Start again from the first book",
  mind: {
    kicker: (posts: number) => `Chapter one · ${posts} posts`,
    title: "Mind",
    body: "Start with how I think. Every post from my blog, bound as a book, oldest first. Scroll to fly in and turn the pages; click a book to pick it up.",
    start: "Start reading",
    /** For the plain list shown without WebGL. */
    plainBody: "Start with how I think. Every post from my blog, oldest first.",
  },
  mindEnd: {
    kicker: "End of chapter one",
    title: "That is the thinking.",
    body: "Next, the work. The loose pages go first.",
    next: "Chapter two: Journey",
    back: "Back to the first book",
  },
  journey: {
    kicker: (sheets: number) => `Chapter two · ${sheets} sheets`,
    title: "Journey",
    body: (sheets: number) =>
      `${spell(sheets)} pieces of work, laid out along a pavement. Scroll to walk; click a sheet to pick it up.`,
    start: "Start walking",
    /** For the plain list shown without WebGL. */
    plainBody: (sheets: number) =>
      `${spell(sheets)} pieces of work, in the order they lie along the pavement.`,
  },
  journeyEnd: {
    kicker: "End of chapter two",
    title: "That is the work so far.",
    body: "This pavement is one edge of a bigger plan. Look down.",
    next: "See the whole plan",
    back: "Back to the first sheet",
  },
  epilogue: {
    kicker: "Epilogue",
    title: "The whole site, from above.",
    viaStory:
      "You have read the books and walked the pavement. Everything else is here: pick a building.",
    direct:
      "Two chapters lead here, the books and the walk. Everything else is on the plan: pick a building.",
  },
  nextChapter: "Next chapter",
} as const;
