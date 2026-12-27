import type { Child } from "../../api/me";
import { useGuarded } from "../../api/useGuarded";

export type FamilyChild = Child & { year: number; curriculum: string };

/** The parent's own children, oldest entry first. */
export const useChildren = () => useGuarded<FamilyChild[]>("/api/children");
