import { createContext, use, type ReactNode } from "react";
import type { Subject } from "../games/content";

/** A parent picks goals from the list for a game. Without this around it, the list is only read. */
export type Picking = {
  picked: string[];
  /** No more fit in one game. */ isFull: boolean;
  /** The other way round: pick it, or take it off. `at` is when it was tapped, if it was. */
  toggle: (code: string, at: number | null) => void;
};

/** Where a goal of the list leads: to a new game for it. */
export type Leads = {
  subject: Subject;
  to: (code: string) => string;
  /** The address of the list itself, at this goal. `isNext`: where it stands in Practise next. */
  here: (code: string, isNext: boolean) => string;
};
/** Null: the goals lead nowhere. */
export const LeadsContext = createContext<Leads | null>(null);
export const useLeads = () => use(LeadsContext);

/** Why no game can be made from these goals, where a parent would look for the button. */
export const WhyNoGamesContext = createContext<ReactNode>(null);
export const useWhyNoGames = () => use(WhyNoGamesContext);

export const PickingContext = createContext<Picking | null>(null);
export const usePicking = () => use(PickingContext);
