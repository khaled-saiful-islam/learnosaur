import { createContext, use } from "react";
import type { Subject } from "../games/content";

/** A parent picks lines of the list for a game. Without this around it, the list is only read. */
export type Picking = {
  picked: string[];
  /** No more fit in one game. */ isFull: boolean;
  /** The other way round: pick it, or take it off. `at` is when it was tapped, if it was. */
  toggle: (code: string, at: number | null) => void;
};

/** Where a line of the list leads: to a new game for it. */
export type Leads = {
  subject: Subject;
  to: (code: string) => string;
  /** The address of the list itself, at this line */ here: (code: string) => string;
  /** They've just been there from this line, so they go on from it. */ at: string | null;
};
/** Null: the lines lead nowhere. */
export const LeadsContext = createContext<Leads | null>(null);
export const useLeads = () => use(LeadsContext);

export const PickingContext = createContext<Picking | null>(null);
export const usePicking = () => use(PickingContext);
