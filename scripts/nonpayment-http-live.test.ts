import { test, expect } from 'vitest'
import { randomUUID, randomBytes } from 'node:crypto'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { db } from '../src/lib/supabase-db'
import { signSessionToken } from '../src/lib/session-signing'
import { deleteMedicalDocument } from '../src/lib/storage'

// No external target option: this harness always owns its loopback server.
test.skipIf(process.env.RUN_LIVE_NONPAYMENT_HTTP !== '1')('authenticated synthetic nonpayment HTTP journeys', async () => {
  for (const key of ['NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY']) {
    if (!process.env[key]) throw new Error(`Missing ${key}`)
  }
  process.env.SESSION_SIGNING_SECRET = randomBytes(32).toString('hex')
  process.env.ENCRYPTION_KEY = randomBytes(32).toString('hex')
  const cronSecret = randomBytes(32).toString('hex')
  const socket = createServer()
  await new Promise<void>(resolve => socket.listen(0, '127.0.0.1', resolve))
  const port = (socket.address() as { port: number }).port
  await new Promise<void>(resolve => socket.close(() => resolve()))
  const origin = `http://127.0.0.1:${port}`
  const server = spawn('node', ['node_modules/next/dist/bin/next', 'dev', '--hostname', '127.0.0.1', '--port', String(port)], {
    env: { ...process.env, CRON_SECRET: cronSecret, NODE_ENV: 'development', NEXT_TELEMETRY_DISABLED: '1' }, stdio: 'ignore',
  })
  const ids = [ `http-probe-${randomUUID()}`, `http-probe-${randomUUID()}` ]
  let familyId: string | undefined
  const milestones: string[] = []
  try {
    let ready = false
    for (let i = 0; i < 120; i++) {
      try { if ((await fetch(`${origin}/api/auth/csrf`)).ok) { ready = true; break } } catch {}
      await new Promise(resolve => setTimeout(resolve, 1000))
    }
    expect(ready, 'isolated Next server ready').toBe(true)
    // Only the disposable Actions stack may exercise the system-wide backfill.
    // It runs before the synthetic users and never calls the delivery endpoint.
    if (process.env.GITHUB_ACTIONS === 'true') {
      expect(process.env.NEXT_PUBLIC_SUPABASE_URL).toBe('http://127.0.0.1:54321')
      expect(await db.medication.count({})).toBe(0)
      const scheduled = await fetch(origin + '/api/reminders/schedule', {
        method: 'GET', headers: { authorization: 'Bearer ' + cronSecret }, redirect: 'manual',
      })
      expect(scheduled.status, 'system scheduler with empty local database').toBe(200)
      const audits = await db.auditLog.findMany({ where: { action: 'reminder.schedule' } })
      expect(audits).toHaveLength(1)
      expect(audits[0]).toMatchObject({ userId: null, outcome: 'success', category: 'system' })
      expect(JSON.parse(audits[0].metadata)).toMatchObject({
        actor: 'scheduler', medicationsScanned: 0, remindersCreated: 0,
      })
      milestones.push('system scheduler audit stored without a fictitious user')
      // Exercise the real Next.js after() hook with no users, medicines or
      // subscriptions on the disposable loopback stack. No provider calls.
      expect(await db.pushSubscription.count({})).toBe(0)
      const auditsForTick = () => db.auditLog.count({ where: { action: 'reminder.escalate.cron' } })
      expect(await auditsForTick()).toBe(0)
      const tick = () => fetch(origin + '/api/reminders/send?mode=tick', {
        headers: { authorization: 'Bearer ' + cronSecret }, redirect: 'manual',
      })
      expect((await tick()).status).toBe(200)
      for (let i = 0; i < 100 && !(await auditsForTick()); i++) {
        await new Promise(resolve => setTimeout(resolve, 100))
      }
      expect(await auditsForTick(), 'authenticated tick started the follow-up worker').toBe(1)
      expect((await tick()).status).toBe(200)
      await new Promise(resolve => setTimeout(resolve, 400))
      expect(await auditsForTick(), 'second tick did not duplicate the sweep').toBe(1)
      milestones.push('verified authenticated tick, follow-up scheduling and cooldown')
    }
    for (const id of ids) await db.user.create({ data: { id, email: `${id}@example.invalid`, name: 'Synthetic HTTP QA', role: 'caretaker', consentAccepted: true, dataProcessingConsent: true, timezone: 'UTC' } })
    async function client(id: string) {
      const token = await signSessionToken(id)
      expect(token).toBeTruthy()
      const csrfResponse = await fetch(`${origin}/api/auth/csrf`)
      const csrf = (await csrfResponse.json()).token
      expect(csrf).toBeTruthy()
      return async (path: string, method = 'GET', body?: unknown, expected: number | null = 200, withCsrf = true) => {
        const headers: Record<string, string> = { cookie: `kynthai-session=${token}; kynthai-csrf=${csrf}`, origin }
        if (withCsrf) headers['x-csrf-token'] = csrf
        if (body && !(body instanceof FormData)) headers['content-type'] = 'application/json'
        const response = await fetch(origin + path, { method, headers, body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined, redirect: 'manual' })
        // Deliberately do not print response bodies, cookies, or environment values.
        if (expected !== null) expect(response.status, `${method} ${path}`).toBe(expected)
        return response
      }
    }
    const a = await client(ids[0]), b = await client(ids[1])
    if (process.env.GITHUB_ACTIONS === 'true') {
      // Only exercise expiration on the empty loopback fixture, never a deployed project.
      expect(process.env.NEXT_PUBLIC_SUPABASE_URL).toBe('http://127.0.0.1:54321')
      expect(await db.chatMessage.count({})).toBe(0)
      const stale = await db.chatMessage.create({ data: { userId: ids[0], content: 'fixture', expiresAt: new Date(Date.now() - 60_000) } })
      const keep = await db.chatMessage.create({ data: { userId: ids[1], content: 'fixture', expiresAt: new Date(Date.now() + 3600_000) } })
      const cleanupUrl = origin + '/api/chat/cleanup'
      const denied = await fetch(cleanupUrl, { redirect: 'manual' })
      expect([401, 403]).toContain(denied.status)
      expect(await db.chatMessage.count({})).toBe(2)
      const cleanup = await fetch(cleanupUrl, { headers: { authorization: 'Bearer ' + cronSecret }, redirect: 'manual' })
      expect(cleanup.status).toBe(200)
      expect(await cleanup.json()).toMatchObject({ success: true, deleted: 1 })
      expect(await db.chatMessage.findUnique({ where: { id: stale.id } })).toBeNull()
      expect((await db.chatMessage.findUnique({ where: { id: keep.id } }))?.id).toBe(keep.id)
      const cleanupAudit = await db.auditLog.findFirst({ where: { action: 'chat.cleanup.cron' } })
      expect(cleanupAudit).toMatchObject({ userId: null, category: 'system', outcome: 'success' })
      expect(JSON.parse(cleanupAudit.metadata)).toEqual({ actor: 'scheduler', operation: 'delete_expired_messages', deleted: 1 })
      milestones.push('chat expiry, scheduler audit and authorization verified')
      // Only synthetic registrations on the disposable loopback database.
      // Remove all devices before the isolated follow-up checks.
      expect(process.env.NEXT_PUBLIC_SUPABASE_URL).toBe('http://127.0.0.1:54321')
      const sub = '/api/notifications/subscribe'
      const device = () => ({ endpoint: 'https://push.example.invalid/' + randomUUID(), keys: { p256dh: 'fixture', auth: 'fixture' } })
      const first = device(), second = device()
      const native = { type: 'fcm', token: 'fixture-' + randomUUID() }
      const check = async (who: typeof a, item: typeof first) => (await (await who(sub + '/status', 'POST', item)).json()).registered
      await a(sub, 'POST', first, 403, false)
      await a(sub, 'POST', first)
      await a(sub, 'POST', second)
      const nativePath = '/api/notifications/fcm-register'
      const hasNative = async (who: typeof a) => (await (await who(nativePath + '/status', 'POST', native)).json()).registered
      await a(nativePath, 'POST', { token: native.token }, 403, false)
      await a(nativePath, 'POST', native)
      await a(nativePath, 'DELETE', native, 403, false)
      expect(await hasNative(a)).toBe(true)
      expect(await hasNative(b)).toBe(false)
      expect(await check(a, first)).toBe(true)
      expect(await check(b, first)).toBe(false)
      expect((await (await b(sub, 'DELETE', first)).json()).removed).toBe(0)
      await a(sub, 'DELETE', {}, 400)
      await a(sub, 'DELETE', first, 403, false)
      expect(await check(a, first)).toBe(true)
      expect((await (await a(sub, 'DELETE', first)).json()).removed).toBe(1)
      expect(await check(a, first)).toBe(false)
      expect(await check(a, second)).toBe(true)
      expect((await (await a('/api/notifications/fcm-register', 'DELETE', native)).json()).removed).toBe(1)
      expect(await hasNative(a)).toBe(false)
      await a(sub, 'DELETE', second)
      milestones.push('device registration and scoped unsubscribe verified across two accounts and three devices')

      const inbox = '/api/notifications'
      const alarm = { title: 'Synthetic reminder', body: 'Synthetic test', type: 'reminder', dedupeKey: 'dose:' + randomUUID() }
      const scheduled = await (await a(inbox + '/in-app', 'POST', { ...alarm, dedupeKey: alarm.dedupeKey + ':' + ids[0] })).json()
      expect(scheduled.id).toBeTruthy()
      expect(await (await a(inbox + '/in-app', 'POST', alarm)).json()).toEqual({ id: scheduled.id, deduped: true })
      const other = await (await b(inbox + '/in-app', 'POST', alarm)).json()
      expect(other.id).toBeTruthy()
      expect(other.id).not.toBe(scheduled.id)
      const read = { notificationIds: [scheduled.id] }
      expect((await (await b(inbox, 'POST', read)).json()).marked).toBe(0)
      expect((await (await a(inbox, 'POST', read)).json()).marked).toBe(1)
      milestones.push('duplicate reminder suppression and inbox ownership verified')
    }
    expect((await fetch(`${origin}/api/medications`)).status).toBe(401)
    await a('/api/medications', 'POST', { name: 'Synthetic', dosage: 'test' }, 403, false)
    milestones.push('anonymous denied; missing CSRF denied')
    const med = await (await a('/api/medications', 'POST', { name: 'Synthetic medication', dosage: 'test only', times: ['09:00'] })).json()
    expect(med.id).toBeTruthy()
    await b(`/api/medications/${med.id}`, 'GET', undefined, 403)
    await b(`/api/medications/${med.id}`, 'PUT', { dosage: 'forbidden' }, 403)
    await b(`/api/medications/${med.id}`, 'DELETE', undefined, 403)
    await a(`/api/medications/${med.id}`, 'PUT', { dosage: 'updated synthetic dose' })
    expect((await (await a(`/api/medications/${med.id}`)).json()).dosage).toBe('updated synthetic dose')
    milestones.push('medication create/read/update; cross-user read/write/delete denied')
    const date = new Date().toISOString().slice(0, 10)
    const reminders = await (await a(`/api/reminders?date=${date}`)).json()
    expect(reminders.some((r: any) => r.medicationId === med.id)).toBe(true)
    const dose = { medicationId: med.id, date, time: '09:00', status: 'taken' }
    await b('/api/reminders', 'POST', dose, 403)
    await a('/api/reminders', 'POST', dose)
    expect((await (await a('/api/reminders', 'POST', { ...dose, status: 'skipped' })).json()).status).toBe('taken')
    milestones.push('reminders generated; ownership enforced; taken is terminal')
    if (process.env.GITHUB_ACTIONS === 'true') {
      // Disposable local CI only. No provider registration or production target.
      expect(process.env.NEXT_PUBLIC_SUPABASE_URL).toBe('http://127.0.0.1:54321')
      expect(await db.pushSubscription.count({})).toBe(0)
      const sweep = '/api/reminders/escalate/background'
      const prefs = '/api/user/notification-prefs'
      const trigger = async () => {
        const res = await fetch(origin + sweep, {
          method: 'POST', headers: { authorization: 'Bearer ' + cronSecret }, redirect: 'manual',
        })
        expect(res.status, 'isolated follow-up sweep').toBe(200)
        const result = await res.json()
        expect(result.system).toBe(true)
        return result
      }
      await a(sweep, 'POST', {}, 403)
      await a('/api/reminders/escalate', 'POST', {}, 403, false)
      expect((await (await a(prefs)).json()).preferences.doseFollowUp).toBe(false)
      const choices = { doseFollowUp: true, shareFollowUp: true, userId: ids[1], doseFollowUpSince: '2000-01-01' }
      const livePrefs = await (await a(prefs, 'PATCH', choices)).json()
      expect(livePrefs.preferences.doseFollowUp).toBe(true)
      expect(livePrefs.preferences.doseFollowUpSince).toBeUndefined()
      expect((await (await b(prefs)).json()).preferences.doseFollowUp).toBe(false)
      // Missed-dose escalation is a Family Pro entitlement (Batch B H6/H10);
      // the sweep fixture account must be on that plan to escalate.
      await db.user.update({ where: { id: ids[0] }, data: { subscriptionTier: 'family_pro' } })
      const due = new Date(Date.now() - 25 * 60_000)
      if (due.toISOString().slice(11, 16) === '09:00') due.setUTCMinutes(1)
      const pending = await db.reminder.create({ data: {
        medicationId: med.id, status: 'pending', date: new Date(due.toISOString().slice(0, 10) + 'T00:00:00Z'),
        time: due.toISOString().slice(11, 16), escalated: false, reminderCount: 0,
      } })
      const readDose = () => db.reminder.findUnique({ where: { id: pending.id } })
      const firstSweep = await trigger()
      expect(firstSweep.escalated + firstSweep.failed, 'no opt-in backlog').toBe(0)
      expect((await (await b('/api/reminders/escalate', 'POST', {})).json()).checked).toBe(0)
      const prior = new Date(due.getTime() - 86_400_000).toISOString()
      await db.user.update({ where: { id: ids[0] }, data: { notificationPrefs: JSON.stringify({
        reminders: true, family: true, doseFollowUp: true, doseFollowUpSince: prior,
        shareFollowUp: true, shareFollowUpSince: prior,
      }) } })
      const key = 'dose-escalation:' + pending.id + ':' + ids[0]
      expect((await trigger()).failed, 'no push service connected').toBe(1)
      expect(await readDose()).toMatchObject({ escalated: false, reminderCount: 0, status: 'pending' })
      const inbox = await db.notificationLog.findFirst({ where: { userId: ids[0], channel: 'in-app', type: 'reminder_escalation' } })
      expect(inbox?.type).toBe('reminder_escalation')
      expect(inbox?.body).not.toContain('Synthetic medication')
      // Simulate the receipt only inside this fixture. Exercise the real PostgREST
      // conditional update twice, including the recovery path after a worker crash.
      const receipt = await db.notificationLog.updateMany({
        where: { userId: ids[0], channel: 'push', dedupeKey: key, status: 'failed' }, data: { status: 'sent' },
      })
      expect(receipt.count).toBe(1)
      const workers = await Promise.all([trigger(), trigger()])
      expect(workers.reduce((n, result) => n + result.escalated, 0)).toBe(1)
      expect(await readDose()).toMatchObject({ escalated: true, reminderCount: 1, status: 'pending' })
      const audit = await db.auditLog.findFirst({ where: { action: 'reminder.escalate.cron' } })
      expect(audit?.userId).toBeNull()
      const off = await (await a(prefs, 'PATCH', { doseFollowUp: false })).json()
      expect(off.preferences).toMatchObject({ doseFollowUp: false, shareFollowUp: false })
      milestones.push('follow-up opt-in, no provider, concurrent receipt, audit and revocation verified on loopback')
    }
    const journal = { date, notes: 'Synthetic journal', symptoms: ['synthetic'], mood: 'good' }
    await a('/api/health-journal', 'POST', journal)
    await a('/api/health-journal', 'POST', { ...journal, notes: 'Synthetic updated' })
    const entries = (await (await a('/api/health-journal')).json()).entries
    expect(entries).toHaveLength(1)
    expect(entries[0].notes).toBe('Synthetic updated')
    expect((await (await b('/api/health-journal')).json()).entries).toHaveLength(0)
    milestones.push('journal daily upsert and isolation')
    const family = await (await a('/api/family', 'POST', { name: 'Synthetic HTTP family' })).json()
    familyId = family.id
    expect(familyId).toBeTruthy()
    // Retain both family and SOS results for the final assertions.
    const familyRead = await fetch(`${origin}/api/family`, { headers: { cookie: `kynthai-session=${await signSessionToken(ids[0])}` } })
    const familyReadStatus = familyRead.status
    if (familyReadStatus === 200) expect((await familyRead.json()).family.id).toBe(familyId)
    await a('/api/family', 'POST', { name: 'Duplicate' }, 409)
    // Safety invariant: owner-only accepted membership, no recipients or phone targets.
    const members = await db.familyMember.findMany({ where: { familyId } })
    expect(members.every((m: any) => m.userId === ids[0])).toBe(true)
    expect(members.some((m: any) => m.userId === ids[0] && m.inviteStatus === 'accepted')).toBe(true)
    const sosResponse = await a('/api/emergency-sos', 'POST', { notes: 'Synthetic QA; no emergency' }, null)
    const sos = await sosResponse.json()
    if (sosResponse.status === 200) {
      expect(sos.success).toBe(true)
      expect(sos.notifiedContacts).toEqual([])
      expect(sos.smsSent).toBe(0)
      expect((await (await a('/api/emergency-sos')).json()).alerts).toHaveLength(1)
    }
    expect((await (await b('/api/emergency-sos')).json()).alerts).toHaveLength(0)
    milestones.push(`family create/duplicate verified; family read HTTP ${familyReadStatus}; SOS POST HTTP ${sosResponse.status}; outsider SOS list empty`)
    const complaint = await (await a('/api/complaints', 'POST', { category: 'technical', subject: 'Synthetic QA', description: 'Synthetic test only', priority: 'low' }, 201)).json()
    expect((await (await a('/api/complaints')).json()).some((c: any) => c.id === complaint.id)).toBe(true)
    expect(await (await b('/api/complaints')).json()).toEqual([])
    milestones.push('low-priority complaint persisted and isolated; no admin notification path')
    const form = new FormData()
    form.set('file', new Blob(['Synthetic HTTP document; no patient data'], { type: 'text/plain' }), 'synthetic.txt')
    form.set('type', 'OTHER'); form.set('title', 'Synthetic HTTP document')
    const uploaded = await (await a('/api/documents/upload', 'POST', form)).json()
    const docId = uploaded.document.id
    expect((await (await a('/api/documents/list')).json()).documents.some((d: any) => d.id === docId)).toBe(true)
    await b(`/api/documents/${docId}/download`, 'GET', undefined, 403)
    expect(await (await a(`/api/documents/${docId}/download`)).text()).toBe('Synthetic HTTP document; no patient data')
    expect((await (await b('/api/documents/list')).json()).documents).toEqual([])
    milestones.push('document encrypted upload/list/download and cross-user denial')
    await a(`/api/medications/${med.id}`, 'DELETE')
    await a(`/api/medications/${med.id}`, 'GET', undefined, 404)
    milestones.push('medication delete verified')
    if (process.env.GITHUB_ACTIONS === 'true') {
      expect(process.env.NEXT_PUBLIC_SUPABASE_URL).toBe('http://127.0.0.1:54321')
      const userId = ids[1]
      await db.user.update({ where: { id: userId }, data: { role: 'doctor', name: null } })
      await db.doctorProfile.create({ data: { userId, verified: true, specialization: 'Fixture' } })
      const profileUrl = '/api/doctors?userId=' + encodeURIComponent(userId)
      const publicEntry = async () => (await (await a('/api/doctors')).json()).find((d: { userId: string }) => d.userId === userId)
      await a(profileUrl, 'GET', undefined, 401)
      expect((await (await b(profileUrl)).json()).needsDirectoryName).toBe(true)
      const initial = await publicEntry()
      expect(initial.name).toBe('Provider')
      expect(initial).not.toHaveProperty('email')
      expect(initial).not.toHaveProperty('needsDirectoryName')
      const update = { name: 'Synthetic Directory Name' }
      await b('/api/user/account', 'PATCH', update, 403, false)
      await b('/api/user/account', 'PATCH', update)
      expect((await (await b(profileUrl)).json()).needsDirectoryName).toBe(false)
      expect((await publicEntry()).name).toBe(update.name)
      await db.user.update({ where: { id: userId }, data: { isDemo: true } })
      const demoEntry = await publicEntry()
      expect(demoEntry.name).toBe('Demo Doctor')
      expect(JSON.stringify(demoEntry)).not.toContain(update.name)
      expect(demoEntry).not.toHaveProperty('isDemo')
      milestones.push('owner-only directory name re-entry, CSRF and public field boundaries')
    }
    expect(familyReadStatus, 'family read must succeed').toBe(200)
    expect(sosResponse.status, 'SOS persistence must succeed').toBe(200)
  } finally {
    server.kill('SIGTERM')
    for (const id of ids) {
      for (const doc of await db.medicalDocument.findMany({ where: { userId: id } })) {
        expect((await deleteMedicalDocument(doc.storagePath)).success, 'synthetic blob cleanup').toBe(true)
      }
      await db.pushSubscription.deleteMany({ where: { userId: id } })
      await db.notificationLog.deleteMany({ where: { userId: id } })
      await db.medicalDocument.deleteMany({ where: { userId: id } })
      if (familyId) {
        await db.emergencyAlert.deleteMany({ where: { familyId } })
        await db.familyHealthAlert.deleteMany({ where: { familyId } })
      }
      await db.family.deleteMany({ where: { ownerId: id } })
      await db.complaint.deleteMany({ where: { userId: id } })
      await db.healthJournal.deleteMany({ where: { userId: id } })
      await db.medication.deleteMany({ where: { userId: id } })
      await db.auditLog.deleteMany({ where: { userId: id } })
      await db.user.deleteMany({ where: { id } })
      expect(await db.user.findUnique({ where: { id } })).toBeNull()
    }
    console.log('Verified HTTP milestones:', milestones.join('; '))
    console.log('Synthetic fixtures and blobs cleaned; server stopped')
  }
}, 600000)
