export type KitchenIdentity = {
  userId: string;
  email: string | null;
};

export function canReadKitchen(identity: KitchenIdentity | null, adminIds: Iterable<string>): boolean {
  if (!identity?.userId) return false;
  const allowed = adminIds instanceof Set ? adminIds : new Set(adminIds);
  return allowed.has(identity.userId);
}

export function visitorLabel(visitorId: string): string {
  return visitorId.replace(/-/g, "").slice(0, 4);
}

export function isKitchenPath(pathname: string): boolean {
  return pathname === "/kitchen" || pathname.startsWith("/kitchen/");
}
