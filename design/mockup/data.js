/* Sample content for the mockup. Objectives are plain-word versions of real Cambridge Primary codes. */
const CHILDREN = {
  aina: { name: "Aina", year: 3, dino: "trike" },
  danish: { name: "Danish", year: 5, dino: "rex" },
};

const LEVELS = ["Easy", "Medium", "Advanced"];
const WAYS = {
  "whatever fits best": "",
  sorting: "sorting",
  matching: "matching",
  "putting things in order": "ordering",
  "spotting the mistake": "spot-the-mistake",
  "quick-fire answers": "quick-fire",
};

/* mark: "new" = not practised yet, "some" = practising, "well" = doing well, "together" = do together */
const OBJECTIVES = {
  "Maths 3": [
    ["Numbers", [
      { code: "3Np.03", text: "Break 3-digit numbers into hundreds, tens and ones", mark: "well", title: "Number builders", way: "matching" },
      { code: "3Np.04", text: "Compare and order 3-digit numbers", mark: "some", title: "Number line-up", way: "ordering" },
      { code: "3Np.05", text: "Round 3-digit numbers to the nearest 10 or 100", mark: "new", title: "Rounding rescue", way: "sorting" },
      { code: "3Ni.07", text: "Know the 1 to 6, 8, 9 and 10 times tables", mark: "some", title: "Times table sprint", way: "quick-fire" },
    ]],
    ["Fractions", [
      { code: "3Nf.06", text: "Spot fractions that are worth the same", mark: "well", title: "Fraction twins", way: "matching" },
      { code: "3Nf.08", text: "Compare and order fractions", mark: "new", title: "Fraction line-up", way: "ordering" },
    ]],
    ["Time, shape and measure", [
      { code: "3Gt.02", text: "Tell the time on digital and round clocks", mark: "new", title: "Clock pairs", way: "matching" },
      { code: "3Gg.01", text: "Name and sort 2D shapes", mark: "new", title: "Shape shelves", way: "sorting" },
      { code: "3Gg.06", text: "Measure how heavy things are in grams and kilograms", mark: "together" },
    ]],
  ],
  "Science 3": [
    ["Living things", [
      { code: "3Bs.02", text: "Tell groups of animals apart, such as fish and reptiles", mark: "new", title: "Animal families", way: "sorting" },
      { code: "3Be.01", text: "Follow simple food chains", mark: "some", title: "Who eats whom?", way: "ordering" },
    ]],
    ["Materials", [
      { code: "3Cm.01", text: "Know that materials can be solids, liquids or gases", mark: "new", title: "Solid, liquid or gas?", way: "sorting" },
      { code: "3Cp.04", text: "Separate a solid from a liquid", mark: "together" },
    ]],
  ],
  "English 3": [
    ["Words", [
      { code: "3Rv.03", text: "Put words in alphabetical order using their first two letters", mark: "some", title: "Alphabet trail", way: "ordering" },
      { code: "3Rv.01", text: "Work out what a new word means from the sentence", mark: "new", title: "Word detective", way: "matching" },
      { code: "3Rw.02", text: "Read words with an apostrophe for missing letters", mark: "new", title: "Missing letters", way: "matching" },
    ]],
  ],
  "Maths 5": [
    ["Numbers", [
      { code: "5Np.05", text: "Round numbers with one decimal place to the nearest whole number", mark: "some", title: "Decimal drop", way: "sorting" },
      { code: "5Np.01", text: "Know what each digit in a decimal is worth", mark: "well", title: "Decimal builders", way: "matching" },
    ]],
    ["Fractions and percentages", [
      { code: "5Nf.04", text: "Match fractions, decimals and percentages that are equal", mark: "new", title: "Percent pairs", way: "matching" },
      { code: "5Nf.08", text: "Compare and order decimals, fractions and percentages", mark: "new", title: "Decimal line-up", way: "ordering" },
    ]],
  ],
};

/* nests: who can see the game. An empty list means it hasn't been shared yet. */
const GAMES = [
  { id: "g1", title: "Rounding nests", subject: "Maths", level: "Medium", year: 3, nests: ["aina"], plays: {}, stars: {} },
  { id: "g2", title: "Alphabet trail", subject: "English", level: "Medium", year: 3, nests: ["aina"], plays: {}, stars: {} },
  { id: "g3", title: "Who eats whom?", subject: "Science", level: "Easy", year: 3, nests: ["aina"], plays: { aina: 2 }, stars: { aina: 2 } },
  { id: "g4", title: "Fraction twins", subject: "Maths", level: "Advanced", year: 3, nests: ["aina"], plays: { aina: 4 }, stars: { aina: 3 } },
  { id: "g5", title: "Decimal drop", subject: "Maths", level: "Advanced", year: 5, nests: ["danish"], plays: { danish: 1 }, stars: { danish: 1 } },
  { id: "g6", title: "Robot orders", subject: "Computing", level: "Medium", year: 5, nests: ["danish"], plays: {}, stars: {} },
  { id: "g7", title: "Solid, liquid or gas?", subject: "Science", level: "Medium", year: 3, nests: [], plays: {}, stars: {} },
];
