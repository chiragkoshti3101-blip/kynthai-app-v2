import type { Metadata } from 'next'
import { db } from '@/lib/db'
import { isDoctorInviteSlug } from '@/lib/doctor-invite'
import { isSignInDisabled } from '@/lib/signin-pause'
import { DoctorInviteClient } from './doctor-invite-client'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Your doctor recommended Kynthai',
  description:
    'Medication reminders and family missed-dose alerts. Your doctor can only see your information after you accept — nothing is shared from this link alone.',
  robots: { index: false, follow: false },
}

export default async function DoctorInvitePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  let doctorName: string | null = null
  let specialization: string | null = null
  if (isDoctorInviteSlug(slug)) {
    const profile = await db.doctorProfile.findUnique({
      where: { inviteSlug: slug } as any,
      include: { user: { select: { name: true } } },
    }).catch(() => null)
    if (profile?.verified) {
      doctorName = profile.user?.name || null
      specialization = profile.specialization
    }
  }
  return (
    <DoctorInviteClient
      slug={slug}
      doctorName={doctorName}
      specialization={specialization}
      signInPaused={isSignInDisabled()}
    />
  )
}
