export function visitorLabel(visitorId: string): string {
  return visitorId.replace(/-/g, "").slice(0, 4);
}
