import type { ReactNode, Ref } from "react";

type PaperProps = { children: ReactNode; dark?: boolean; ref?: Ref<HTMLDivElement> };

/** The big piece of paper at the top. It holds the start, the question and then the finish. */
export const Paper = ({ children, dark = false, ref }: PaperProps) => (
  <div
    ref={ref}
    className={`relative z-10 mx-auto w-[min(100%-32px,640px)] rounded-[40px_32px_44px_30px/32px_44px_30px_40px] px-[20px] py-4 text-center sideways:mt-2 sideways:w-[min(100%-250px,640px)] sideways:py-1.5 ${dark ? "on-dark bg-ink text-shell" : "bg-shell text-ink"}`}
  >
    {children}
  </div>
);
