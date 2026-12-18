export interface FaqEntry {
  q: string
  a: string
}

import { FAMILY_MONTHLY_LABEL, FAMILY_YEARLY_LABEL, PLUS_MONTHLY_LABEL, PLUS_YEARLY_LABEL } from '@/lib/currency';
import { isSignInDisabled } from '@/lib/signin-pause';

const signInPaused = isSignInDisabled();
/**
 * FAQ content shown on the landing page. Keep this data as the single source
 * for the visible answers, the server-rendered SEO fallback, and FAQ schema.
 */
export const HOME_FAQS: readonly FaqEntry[] = [
  {
    q: 'Who is Kynthai for?',
    a: 'Kynthai is built for adult children in the United States who manage medications for an aging parent. The launch market is the United States. The web app is reachable from other countries, and paid plans are billed in USD.',
  },
  {
    q: 'Is Kynthai a web app or a phone app?',
    a: 'Kynthai is currently a web app. Open kynthai.app in your browser on a phone or computer. There is no native iOS app and no Google Play listing yet. You can add a home screen shortcut, but reminders that fire after you close the browser depend on your browser and device settings.',
  },
  {
    q: 'Is Kynthai a doctor or hospital?',
    a: 'No. Kynthai is a medication and care coordination web app. It does not diagnose, treat, or replace emergency care. In an emergency, contact local emergency services. See our Medical Disclaimer.',
  },
  {
    q: 'Can I trust the AI features, interaction checks, symptom information and pill identification?',
    a: 'Treat all of them as general information only. AI features are in preview and can be wrong or incomplete. The interaction checker flags some known drug, food and timing conflicts from a limited list, but it does not catch every interaction. Pill photo identification only suggests a possible match and can be wrong. Symptom information is not a diagnosis or a triage service. Always confirm with your doctor, pharmacist or the medicine label before you act.',
  },
  {
    q: 'Is my health data safe?',
    a: 'We design for privacy. Traffic uses TLS 1.3. Uploaded documents and prescription images are encrypted at rest (AES-256-GCM). We do not sell your personal health data. You can request export or deletion from your account or by emailing privacy@kynthai.app.',
  },
  {
    q: 'Are you HIPAA compliant?',
    a: 'Kynthai is a consumer health app. We are not a HIPAA covered entity or business associate and do not claim HIPAA compliance. See our Privacy Policy for how we handle data under applicable US consumer privacy rules.',
  },
  {
    q: 'Who owns Kynthai?',
    a: 'Kynthai is operated by Kynthai LLC, a Missouri limited liability company at 117 S Lexington St, Suite 100, Harrisonville, Missouri 64701, United States. Chirag Kosti is the founder and CEO.',
  },
  {
    q: signInPaused ? 'Is there a free plan?' : 'Is it really free to start?',
    a: signInPaused
      ? 'Yes — the Free plan will be available at launch and includes one member profile, up to 10 medications, smart reminders, and up to 3 AI chats a day (preview). Sign-in is paused for now, so join the founding waitlist for priority launch access; no credit card is required. Paid consumer plans unlock more capacity when you need them.'
      : 'Yes. The Free plan includes one member profile, up to 10 medications, smart reminders, and up to 3 AI chats a day (preview). No credit card is required to sign up. Paid consumer plans unlock more capacity when you need them.',
  },
  {
    q: 'What do paid plans cost?',
    a: (signInPaused ? 'Nothing is charged while sign-in is paused. At launch, consumer plans are charged in USD and exclude taxes: ' : 'Consumer plans are charged in USD and exclude taxes: ') + 'Plus is ' + PLUS_MONTHLY_LABEL + '/month or ' + PLUS_YEARLY_LABEL + '/year, and Family Pro is ' + FAMILY_MONTHLY_LABEL + '/month or ' + FAMILY_YEARLY_LABEL + '/year. There is no intro-rate doubling. Founding families on the waitlist get 3 months of Family Pro free at launch, then standard pricing. Doctor, lab and employer offerings are separate and are listed on the pricing page. Cancel from your account when billing is active.',
  },
  {
    q: 'Can I cancel anytime?',
    a: 'Yes. When you have a paid subscription, cancel from your profile. You keep access through the end of the paid period where applicable.',
  },
]

/** FAQ content for the dedicated, fully crawlable /faq page. */
// Keep both collections here so visible copy and structured data cannot drift.
export const FAQ_PAGE_ENTRIES: readonly FaqEntry[] = [
  {
    q: 'Is Kynthai a medical device or emergency service?',
    a: 'No. Kynthai is a health management web app and medication reminder tool. It does not replace professional medical advice or emergency services. Call local emergency numbers for emergencies.',
  },
  {
    q: 'Why do I need to allow notifications?',
    a: 'When notifications are on for Kynthai in your browser, you can get reminder and care alerts. Reminders that fire after you close the browser depend on your browser and device settings.',
  },
  {
    q: 'Android app vs website?',
    a: 'Kynthai is a web app today. There is no Google Play listing or iOS App Store listing. Check /download for current options. A home screen shortcut does not guarantee alerts when the browser is closed.',
  },
  {
    q: 'How do I sign in?',
    a: 'Use https://kynthai.app/login (or /sign-in, which redirects there). Demo accounts may be provided separately for testing.',
  },
  {
    q: 'iPhone support?',
    a: 'Open kynthai.app in Safari. You can use Safari → Add to Home Screen for a shortcut. A native App Store build with push notifications is a separate release path and is not available today.',
  },
  {
    q: 'Which countries can use Kynthai?',
    a: 'The launch market is the United States, for adult children managing medications for aging parents. The web app runs in a browser wherever the site is reachable, and paid plans are billed in USD. Doctor video consultations and lab sample collection depend on local partners and are not available in every country, so the app only shows those services where they work.',
  },
]
