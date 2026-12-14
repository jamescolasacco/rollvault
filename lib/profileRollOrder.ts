export const PROFILE_ROLL_ORDERS = [
  { value: "newest", label: "Roll date · newest first" },
  { value: "oldest", label: "Roll date · oldest first" },
  { value: "created", label: "Recently added" },
] as const;

export type ProfileRollOrder = typeof PROFILE_ROLL_ORDERS[number]["value"];

export function isProfileRollOrder(value: unknown): value is ProfileRollOrder {
  return PROFILE_ROLL_ORDERS.some((option) => option.value === value);
}

export function resolveProfileRollOrder(value: unknown): ProfileRollOrder {
  return isProfileRollOrder(value) ? value : "newest";
}

// Queries already return newest additions first. A stable sort keeps that
// order for ties and for undated rolls, which come last in either direction.
export function orderProfileRolls<T extends { dateDeveloped: Date | null }>(
  rolls: T[],
  preference?: string | null,
): T[] {
  const order = resolveProfileRollOrder(preference);
  if (order === "created") return rolls;
  const direction = order === "newest" ? -1 : 1;
  return [...rolls].sort(({ dateDeveloped: a }, { dateDeveloped: b }) => {
    if (!a || !b) return Number(!a) - Number(!b);
    return direction * (a.getTime() - b.getTime());
  });
}
