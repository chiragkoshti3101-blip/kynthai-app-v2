import { afterEach, expect, it, vi } from 'vitest'
import { allowBrowserPushSync, rememberBrowserPushChoice } from '../browser-push-choice'

afterEach(() => { vi.unstubAllGlobals() })

it('respects a browser opt-out on the next login without disabling other accounts', () => {
  const storage = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    setItem: (key: string, value: string) => storage.set(key, value),
    getItem: (key: string) => storage.get(key),
    removeItem: (key: string) => storage.delete(key),
  })
  expect(allowBrowserPushSync()).toBe(false)
  expect(allowBrowserPushSync('one')).toBe(true)
  expect(rememberBrowserPushChoice('one', false)).toBe(true)
  expect(allowBrowserPushSync('one')).toBe(false)
  expect(allowBrowserPushSync('two')).toBe(true)
  expect(rememberBrowserPushChoice('one', true)).toBe(true)
  expect(allowBrowserPushSync('one')).toBe(true)
})

it('does not silently register or claim a saved choice if storage is blocked', () => {
  vi.stubGlobal('localStorage', undefined)
  expect(allowBrowserPushSync('one')).toBe(false)
  expect(rememberBrowserPushChoice('one', false)).toBe(false)
})
