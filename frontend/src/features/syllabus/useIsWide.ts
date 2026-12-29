import { useMatches } from "../../ui/useMatches";

/** Is there room for two columns of text? The same width as `lg:` in the styles. */
export const useIsWide = () => useMatches("(min-width: 64rem)");
