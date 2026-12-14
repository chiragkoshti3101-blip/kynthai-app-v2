import { NextRequest } from 'next/server'
import { jsonError } from '@/lib/api-helpers'
import { POST as sweep } from '../route'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// A distinct URL prevents an old deployment from running an ungated sweep.
// The shared handler checks the token and requires the system actor.
export async function POST(req: NextRequest) {
  if (!req.headers.get('authorization')?.startsWith('Bearer ')) return jsonError('Forbidden', 403)
  return sweep(req)
}
