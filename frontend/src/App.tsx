import { Fragment, useEffect, useState, type ReactNode } from "react";
import { MeProvider, useMe, useRefreshMe, type Me } from "./api/me";
import { SignIn } from "./features/accounts/SignIn";
import { SignUp } from "./features/accounts/SignUp";
import { AskAParent } from "./features/child-area/AskAParent";
import { Dashboard } from "./features/child-area/Dashboard";
import { WhosPlaying } from "./features/child-area/WhosPlaying";
import { OpenParentArea } from "./features/parent-area/OpenParentArea";
import { ParentHome } from "./features/parent-area/ParentHome";
import { BusyProvider } from "./ui/Busy";
import { CatchCrash } from "./ui/CatchCrash";
import { Failed, Waiting } from "./ui/Moments";
import { Redirect, usePath } from "./ui/route";

type Role = Me["role"];

/** Where each person starts, and where they go from an address that isn't for them. */
const START: Record<Role, string> = {
  guest: "/sign-up",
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
  "/parent": {
    guest: <Redirect to="/sign-in" />,
    device: <OpenParentArea />,
    child: <OpenParentArea />,
    parent: <ParentHome />,
  },
  "/play": {
    guest: <AskAParent />,
    device: <WhosPlaying />,
    child: <Dashboard />,
    parent: <CheckAgain />,
  },
};

/** Anyone but a parent who is already signed in. Another parent may use the same device. */
function forGuests(page: ReactNode): Record<Role, ReactNode> {
  return { guest: page, device: page, child: page, parent: <Redirect to={START.parent} /> };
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
  const { role, child } = useMe();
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
        <CurrentPage />
      </MeProvider>
    </BusyProvider>
  </CatchCrash>
);
