/** The parent's home, with this child's nest open. Without one, the first nest is. */
export const nestsWith = (childId?: string) => (childId ? `/parent#${childId}` : "/parent");
