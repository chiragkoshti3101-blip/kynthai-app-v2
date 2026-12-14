/**
 * The browser records dose:<id> and the scheduler appends the recipient.
 * Normalize only inbox rows for that exact user. The caller must also scope
 * every lookup by userId and inbox channel. Transport claim keys stay intact.
 */
export function inboxKeys(key: string | undefined, userId: string) {
  if (!key) return { key: undefined, aliases: [] as string[] }
  const dose = /^dose:([^:]+)(?::([^:]+))?$/.exec(key)
  if (!dose || (dose[2] && dose[2] !== userId)) return { key, aliases: [key] }
  const canonical = `dose:${dose[1]}`
  return { key: canonical, aliases: [canonical, `${canonical}:${userId}`] }
}
