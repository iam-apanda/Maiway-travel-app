const JOIN_PATH = /^\/join\/[0-9a-f]{64}$/;

/** Where to go after signing in. Only invite pages are accepted, so a crafted link cannot send people elsewhere. */
export function joinPath(next: unknown): string | undefined {
  return typeof next === "string" && JOIN_PATH.test(next) ? next : undefined;
}
