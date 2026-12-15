export interface FaqEntry {
  q: string
  a: string
}

/**
 * FAQ content shown on the landing page. Keep this data as the single source
 * for the visible answers, the server-rendered SEO fallback, and FAQ schema.
 */
export const HOME_FAQS: readonly FaqEntry[] = [
  {
    q: 'Is Kynthai a doctor or hospital?',
    a: 'No. Kynthai is a health management app — reminders, organization, and optional tools. It does not diagnose, treat, or replace emergency care. In an emergency contact local emergency services. See our Medical Disclaimer.',
  },
  {
    q: 'Is my health data safe?',
    a: 'We design for privacy. Traffic uses TLS. Uploaded documents and prescription images are encrypted at rest (AES-256-GCM). We do not sell your personal health data. You can request export or deletion from your account or by emailing privacy@kynthai.app.',
  },
  {
    q: 'Are you HIPAA compliant?',
    a: 'Kynthai is a consumer health app. We are not a HIPAA covered entity or business associate and do not claim HIPAA compliance. See our Privacy Policy for how we handle data under applicable US consumer privacy rules.',
  },
  {
    q: 'Is it really free to start?',
    a: 'Yes. The Free plan includes a member profile, a limited set of medications and AI chats, and smart reminders. No credit card is required to sign up. Paid plans unlock more capacity when you need them.',
  },
  {
    q: 'What do paid plans cost?',
    a: 'Standard pricing is charged in USD and excludes taxes: Plus is $19.99/month or $119/year, and Family Pro is $39.99/month or $249/year. New monthly subscribers may get a launch rate of $9.99/month (Plus) or $19.99/month (Family Pro) for the first 3 months, then standard monthly pricing — the renewal price is shown before checkout. Founding members keep the rate they subscribed at. Cancel from your account when billing is active.',
  },
  {
    q: 'Are doctors on the platform verified?',
    a: 'When doctor listing is available, our team reviews credentials before access. A platform badge means our review was completed — doctors remain responsible for their own licenses with state boards.',
  },
  {
    q: 'Can I cancel anytime?',
    a: 'Yes. When you have a paid subscription, cancel from your profile. You keep access through the end of the paid period where applicable.',
  },
  {
    q: 'What if my doctor is not on Kynthai?',
    a: 'You can still use reminders, AI chat (health topics), and other patient tools. Invite your clinician when they are ready to join.',
  },
]

/** FAQ content for the dedicated, fully crawlable /faq page. */
// Keep both collections here so visible copy and structured data cannot drift.
export const FAQ_PAGE_ENTRIES: readonly FaqEntry[] = [
  {
    q: 'Is Kynthai a medical device or emergency service?',
    a: 'No. Kynthai is a health organization and reminder companion. It does not replace professional medical advice or emergency services. Call local emergency numbers for emergencies.',
  },
  {
    q: 'Why do I need to allow notifications?',
    a: 'Notification delivery depends on your device, browser, permissions and connectivity. Test reminders before relying on them; a web shortcut does not guarantee closed-app alerts.',
  },
  {
    q: 'Android app vs website?',
    a: 'Use the web app today. Check /download for Android availability. A home screen shortcut does not guarantee closed-app alerts.',
  },
  {
    q: 'How do I sign in?',
    a: 'Use https://kynthai.app/login (or /sign-in, which redirects there). Demo accounts may be provided separately for testing.',
  },
  {
    q: 'iPhone support?',
    a: 'Use Safari → Add to Home Screen for the best web experience. A full App Store build with APNs is a separate release path.',
  },
  {
    q: 'Which countries can use Kynthai?',
    a: 'The web app runs in a browser wherever the site is reachable, including India and other countries outside the United States. Paid plans are billed in USD. Doctor video consultations and lab sample collection depend on local partners and are not available in every country, so the app only shows those services where they work.',
  },
]
