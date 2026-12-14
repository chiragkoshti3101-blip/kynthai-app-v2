import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it, vi } from 'vitest'

describe.each(['public/sw.js', 'public/sw-v3.js'])('%s', file => {
  function worker() {
    const handlers: Record<string, (event: any) => void> = {}
    const show = vi.fn()
    const post = vi.fn()
    const focus = vi.fn()
    const open = vi.fn()
    const client = { url: 'https://test/caretaker', postMessage: post, focus }
    const self = {
      navigator: { userAgent: 'Android' },
      registration: { showNotification: show },
      clients: { matchAll: async () => [client], openWindow: open },
      addEventListener: (name: string, handler: (event: any) => void) => { handlers[name] = handler },
    }
    runInNewContext(readFileSync(file, 'utf8'), { self, URL })
    async function emit(name: string, properties: object) {
      const work: Promise<unknown>[] = []
      handlers[name]({ ...properties, waitUntil: (promise: Promise<unknown>) => work.push(promise) })
      await Promise.all(work)
    }
    return { show, post, focus, open, emit }
  }

  it('opens the caregiver dashboard for a review without a dose button or alarm event', async () => {
    const { show, post, focus, open, emit } = worker()
    const data = { tag: 'pending_review', type: 'pending_review', title: 'Reminder needs attention', url: '/caretaker' }
    await emit('push', { data: { json: () => data } })
    const options = show.mock.calls[0][1]
    expect(options.actions).toEqual([])
    expect(options.data).toMatchObject({ isDose: false, isEmergency: false, url: '/caretaker' })
    await emit('notificationclick', { notification: { ...options, close: vi.fn() } })
    expect(focus).toHaveBeenCalledOnce()
    expect(open).not.toHaveBeenCalled()
    expect(post).not.toHaveBeenCalled()
  })
  it('opens the patient dashboard when a review target has no matching window', async () => {
    const { open, post, emit } = worker()
    await emit('notificationclick', { notification: { data: { type: 'pending_review', url: '/patient' }, close: vi.fn() } })
    expect(open).toHaveBeenCalledWith('/patient')
    expect(post).not.toHaveBeenCalled()
  })
  it('preserves the standard dose alarm for actual dose reminders', async () => {
    const { show, post, emit } = worker()
    await emit('push', { data: { json: () => ({ tag: 'reminder', type: 'dose', data: { isDose: '1' } }) } })
    expect(show.mock.calls[0][1].actions.some((action: any) => action.action === 'taken')).toBe(true)
    expect(post.mock.calls[0][0].type).toBe('SHOW_MED_ALARM')
  })
})
