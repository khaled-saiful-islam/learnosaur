const NUMBER = String.raw`\d+(?:[.,:/]\d+)*`;
const UNIT = String.raw`(?:h|min|hours?|minutes?|seconds?|o'clock|mm|cm|m|km|g|kg|ml|l)\b`;
/** "1 1/4", "1 h 30 min", "12-hour" and "6 × 6" */
const KEPT = new RegExp(
  `(${[
    String.raw`\b\d+ \d+/\d+`,
    `${NUMBER} ${UNIT}(?: ${NUMBER} ${UNIT})*`,
    `${NUMBER}-${UNIT}`,
    `${NUMBER}(?: × ${NUMBER})+`,
  ].join("|")})`,
);

/** What there is to learn, in words. A number never stands on another line than its fraction or unit. */
export const GoalWords = ({ children }: { children: string }) => (
  <span className="hyphenate">
    {children.split(KEPT).map((part, i) =>
      // Every second part is one that matched.
      i % 2 ? (
        <span key={i} className="whitespace-nowrap">
          {part}
        </span>
      ) : (
        part
      ),
    )}
  </span>
);
