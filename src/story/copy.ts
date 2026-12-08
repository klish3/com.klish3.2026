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
  skipToCv: "Resume",
  startAgain: "Back to chapter one",
  mind: {
    kicker: (posts: number) => `Chapter one · ${posts} posts`,
    title: "How I think",
    body: "Start with the ideas. Every post from Scribbles, bound as a book, oldest first. Scroll to fly in and turn the pages; click a book to pick it up.",
    start: "Start reading",
    /** For the plain list shown without WebGL. */
    plainBody: "Start with the ideas. Every post from Scribbles, oldest first.",
  },
  mindEnd: {
    kicker: "End of chapter one",
    title: "That is the thinking.",
    body: "Next, the journey—the work behind the ideas.",
    next: "Chapter two: Journey",
    back: "Back to the first book",
  },
  journey: {
    kicker: (sheets: number) => `Chapter two · ${sheets} sheets`,
    title: "The work so far",
    body: (sheets: number) =>
      `${spell(sheets)} sheets of work, laid out along a pavement. Scroll to walk; click a sheet to pick it up.`,
    start: "Start walking",
    /** For the plain list shown without WebGL. */
    plainBody: (sheets: number) =>
      `${spell(sheets)} sheets of work, in the order they lie along the pavement.`,
  },
  journeyEnd: {
    kicker: "End of chapter two",
    title: "That is the journey so far.",
    body: "Step back from the pavement and see how every part of the site fits together.",
    next: "Chapter three: Site Map",
    back: "Back to the first sheet",
  },
  epilogue: {
    kicker: "Chapter three · Epilogue",
    title: "The whole site, from above.",
    viaStory:
      "You have read the thinking and walked the journey. Pick a building to explore any part of the site.",
    direct:
      "Two chapters lead here—the thinking and the journey. Pick a building to explore any part of the site.",
  },
  nextChapter: "Next chapter",
} as const;
