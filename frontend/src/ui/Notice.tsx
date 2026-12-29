/** Something went wrong. Read out as soon as it appears. */
export const Notice = ({ children }: { children: string }) => (
  <p role="alert" className="cut bg-shell px-5 py-3 font-bold text-ink in-[.on-paper]:bg-pink">
    {children}
  </p>
);
