// These labels identify actors in legacy callers. They are not rows in users.
// Real account IDs must pass through unchanged so the foreign key stays useful.
export function auditUserId(id: string | null | undefined): string | null {
  return !id || id === 'system' || id === 'anonym' || id === 'anonymous' ? null : id
}
