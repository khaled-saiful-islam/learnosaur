/** Says that something opens below. A small curve, because an arrow looks like a form. */
export const Smile = ({ up = false }: { up?: boolean }) => (
  <svg
    viewBox="0 0 24 14"
    aria-hidden="true"
    className={`inline-block w-[0.5em] flex-none text-verm transition-transform duration-200 ${up ? "-scale-y-100" : ""}`}
  >
    <path
      d="M3 3Q12 17 21 3"
      fill="none"
      stroke="currentColor"
      strokeWidth="4.5"
      strokeLinecap="round"
    />
  </svg>
);
