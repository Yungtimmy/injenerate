const VISITOR_KEY = "injenerate.visitor";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isVisitorId(value: string | null | undefined): value is string {
  return Boolean(value && UUID_RE.test(value));
}

export function readVisitorId(storage: Pick<Storage, "getItem" | "setItem">): string {
  const existing = storage.getItem(VISITOR_KEY);
  if (isVisitorId(existing)) return existing;
  const next = crypto.randomUUID();
  storage.setItem(VISITOR_KEY, next);
  return next;
}
