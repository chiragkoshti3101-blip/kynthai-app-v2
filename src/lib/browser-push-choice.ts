/** The OS permission can remain granted after a user switches web push off. */
const keyFor = (userId: string) => 'kynthai.push.off.v1.' + userId

export function allowBrowserPushSync(userId?: string): boolean {
  if (!userId) return false
  try {
    return localStorage.getItem(keyFor(userId)) !== '1'
  } catch {
    // If the saved choice cannot be checked, leave registration to the user.
    return false
  }
}

export function rememberBrowserPushChoice(userId: string, enabled: boolean): boolean {
  if (!userId) return false
  try {
    if (enabled) localStorage.removeItem(keyFor(userId))
    else localStorage.setItem(keyFor(userId), '1')
    return true
  } catch {
    return false
  }
}
