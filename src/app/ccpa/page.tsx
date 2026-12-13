import { Metadata } from 'next'
import { CcpaOptOutPage } from '@/components/kynthai/legal/privacy-policy'

export const metadata: Metadata = {
  alternates: { canonical: 'https://kynthai.app/ccpa' },
  title: { absolute: 'Do Not Sell My Personal Information | Kynthai' },
  description: 'CCPA/VCDPA/CDPA/UCPA/CTDPA opt-out rights — data sale and sharing preferences.',
}

export default function CcpaPage() {
  return (
    <CcpaOptOutPage />
  )
}
