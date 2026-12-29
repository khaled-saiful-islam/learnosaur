type UnseenProps = { words: string; className?: string };

/**
 * Takes the room of these words, for something that comes later and mustn't push anything away
 * then. They aren't in the page's text, so nobody hears them and nothing can find them twice. What
 * stands around them has to be `invisible` too, or it could lie over a button.
 */
export const Unseen = ({ words, className = "" }: UnseenProps) => (
  <span
    aria-hidden="true"
    data-words={words}
    className={`invisible block before:content-[attr(data-words)] ${className}`}
  />
);
