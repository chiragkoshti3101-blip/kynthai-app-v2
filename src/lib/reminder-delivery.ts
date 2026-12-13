import { db } from '@/lib/db'

// PostgREST accepts scalar writes. Guard the replacement with the original
// count so a racing delivery cannot be overwritten by a stale read.
export async function recordReminderDelivery(id: string, initial: number) {
  let count = initial
  for (let attempt = 0; attempt < 3; attempt++) {
    if (!Number.isSafeInteger(count) || count < 0) throw new Error('Invalid reminder count')
    const result = await db.reminder.updateMany({
      where: { id, reminderCount: count },
      data: { reminderCount: count + 1 },
    })
    if (result.count === 1) return true
    const current = await db.reminder.findUnique({
      where: { id }, select: { reminderCount: true },
    })
    if (!current) return false
    count = current.reminderCount
  }
  return false
}
