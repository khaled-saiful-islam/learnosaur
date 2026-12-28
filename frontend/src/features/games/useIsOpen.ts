import { useEffect, useRef } from "react";

/** Whether this page is still open, for something that comes back later. */
export function useIsOpen() {
  const open = useRef(false);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);
  return () => open.current;
}
