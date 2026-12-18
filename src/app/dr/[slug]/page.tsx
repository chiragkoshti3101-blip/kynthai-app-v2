import { cache } from 'react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { db } from '@/lib/db'
import { isDoctorInviteSlug, resolveDoctorInvite } from '@/lib/doctor-invite'
import { isSignInDisabled } from '@/lib/signin-pause'
import { DoctorInviteClient } from './doctor-invite-client'

export const dynamic = 'force-dynamic'

// Only a verified doctor profile may produce the "Your doctor recommended
// Kynthai" claim. Unknown, malformed or unverified slugs resolve to null
// and the page returns a real 404 — no doctor claim, no waitlist
// attribution to a doctor who does not exist.
const getDoctorInvite = cache(async (slug: string) => {
  if (!isDoctorInviteSlug(slug)) return null
  const profile = await db.doctorProfile.findUnique({
    where: { inviteSlug: slug } as any,
    include: { user: { select: { name: true } } },
  })
  return resolveDoctorInvite(slug, profile)
})

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const invite = await getDoctorInvite(slug).catch(() => null)
  if (!invite) {
    return {
      title: 'Invite link not found | Kynthai',
      description: 'This doctor invite link is not valid.',
      robots: { index: false, follow: false },
    }
  }
  return {
    title: 'Your doctor recommended Kynthai',
    description:
      'Medication reminders and family missed-dose alerts. Your doctor can only see your information after you accept — nothing is shared from this link alone.',
    robots: { index: false, follow: false },
  }
}

export default async function DoctorInvitePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const invite = await getDoctorInvite(slug)
  if (!invite) notFound()
  return (
    <DoctorInviteClient
      slug={slug}
      doctorName={invite.doctorName}
      specialization={invite.specialization}
      signInPaused={isSignInDisabled()}
    />
  )
}
