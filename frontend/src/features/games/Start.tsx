import { GameEgg, type EggLook } from "../../ui/art/GameEgg";
import { Button } from "../../ui/Button";
import { PageHeading } from "../../ui/Page";
import { Paper } from "./Paper";

/** A phone only makes sounds after a tap, so a game always begins with one. */
export const Start = ({
  id,
  title,
  egg,
  onPlay,
}: {
  id: string;
  title: string;
  egg: EggLook;
  onPlay: () => void;
}) => (
  <Paper>
    <div className="grid justify-items-center gap-3 pb-1">
      <div data-egg={id} className="-mt-9 w-[76px]">
        <div className="animate-rock">
          <GameEgg {...egg} />
        </div>
      </div>
      <PageHeading tab={title} size="small">
        {title}
      </PageHeading>
      <Button
        look="main"
        onClick={onPlay}
        className="flex min-h-18 items-center gap-[12px] px-[40px]"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="w-[28px] shrink-0 fill-ink">
          <path d="M6 3C12 5 18 8 21 12C18 16 12 19 6 21C4 15 4 9 6 3Z" />
        </svg>
        Play
      </Button>
    </div>
  </Paper>
);
