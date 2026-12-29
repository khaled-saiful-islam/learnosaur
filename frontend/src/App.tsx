import { Fragment, useEffect, useState, type ReactNode } from "react";
import { MeProvider, useMe, useRefreshMe, type Me } from "./api/me";
import { SignIn } from "./features/accounts/SignIn";
import { SignUp } from "./features/accounts/SignUp";
import { BankGamePage } from "./features/bank/BankGamePage";
import { BankPage } from "./features/bank/BankPage";
import { AskAParent } from "./features/child-area/AskAParent";
import { ChangePage } from "./features/changing/ChangePage";
import { ChangesProvider } from "./features/changing/Changes";
import { ChildsPlace } from "./features/child-area/ChildsPlace";
import { TypePin } from "./features/child-area/TypePin";
import { useWaitingResults } from "./features/games/useWaitingResults";
import { OpenParentArea } from "./features/parent-area/OpenParentArea";
import { MakePage } from "./features/making/MakePage";
import { GamePage } from "./features/parent-area/GamePage";
import { ParentHome } from "./features/parent-area/ParentHome";
import { TryGame } from "./features/parent-area/TryGame";
import { SyllabusPage } from "./features/syllabus/SyllabusPage";
import { BusyProvider } from "./ui/Busy";
import { CatchCrash } from "./ui/CatchCrash";
import { Failed, Waiting } from "./ui/Moments";
import { Redirect, usePath } from "./ui/route";

type Role = Me["role"];

/** Where each person starts, and where they go from an address that isn't for them. */
const START: Record<Role, string> = {
  guest: "/sign-in",
  device: "/play",
  child: "/play",
  parent: "/parent",
};

/**
 * What each person sees at each address. Hiding a page isn't what protects it: the server checks
 * every request.
 */
const PAGES: Record<string, Record<Role, ReactNode>> = {
  "/sign-up": forGuests(<SignUp />),
  "/sign-in": forGuests(<SignIn />),
  "/parent": forParents(<ParentHome />),
  "/game": forParents(<GamePage />),
  "/game/play": forParents(<TryGame />),
  "/game/change": forParents(<ChangePage />),
  "/syllabus": forParents(<SyllabusPage />),
  "/bank": forParents(<BankPage />),
  "/bank/game": forParents(<BankGamePage />),
  "/bank/play": forParents(<TryGame of="bank" />),
  "/make": forParents(<MakePage />),
  "/play": {
    guest: <AskAParent />,
    device: <TypePin />,
    child: <ChildsPlace />,
    parent: <CheckAgain />,
  },
  "/play/game": {
    guest: <Redirect to="/play" />,
    device: <Redirect to="/play" />,
    child: <ChildsPlace />,
    parent: <CheckAgain />,
  },
};

/** Anyone but a parent who is already signed in. Another parent may use the same device. */
function forGuests(page: ReactNode): Record<Role, ReactNode> {
  return { guest: page, device: page, child: page, parent: <Redirect to={START.parent} /> };
}

/** Anyone else on the family's device needs the parent's password first. */
function forParents(page: ReactNode): Record<Role, ReactNode> {
  const ask = <OpenParentArea />;
  return { guest: <Redirect to="/sign-in" />, device: ask, child: ask, parent: page };
}

/** The parent may have just handed the device over, so ask who this is before going anywhere. */
function CheckAgain() {
  const refresh = useRefreshMe();
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    void refresh().then(() => {
      setAsked(true);
    });
  }, [refresh]);
  return asked ? <Redirect to={START.parent} /> : <Waiting />;
}

function CurrentPage() {
  const me = useMe();
  const { role, child } = me;
  useWaitingResults(me);
  const page = PAGES[usePath()]?.[role];
  if (!page) return <Redirect to={START[role]} />;
  // A fresh page for each person, so nothing that one of them typed is left for the next. On a new
  // account's first page a guest's device becomes the family's, and the egg has to go on hatching.
  const person = child?.id ?? (role === "guest" || role === "device" ? "nobody yet" : role);
  return <Fragment key={person}>{page}</Fragment>;
}

export const App = () => (
  <CatchCrash>
    <BusyProvider>
      <MeProvider
        waiting={<Waiting />}
        failed={(problem, tryAgain) => <Failed problem={problem} tryAgain={tryAgain} />}
      >
        <ChangesProvider>
          <CurrentPage />
        </ChangesProvider>
      </MeProvider>
    </BusyProvider>
  </CatchCrash>
);
