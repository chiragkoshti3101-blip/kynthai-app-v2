import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { Download, Bell, Shield, Battery } from 'lucide-react'
import { KynthaiBrand } from '@/components/kynthai/logo'
import { StructuredData } from '@/components/structured-data'

export const metadata: Metadata = {
  title: 'Open Kynthai — Kynthai is a web app',
  description:
    'Kynthai is a web app — open kynthai.app in your browser. An optional Android APK may be available on this page. There is no iOS app and no App Store or Google Play listing yet.',
  alternates: { canonical: 'https://kynthai.app/download' },
  openGraph: {
    title: 'Open Kynthai — Kynthai is a web app',
    description:
      'Kynthai is a web app — open kynthai.app in your browser. An optional Android APK may be available on this page. There is no iOS app and no App Store or Google Play listing yet.',
    url: 'https://kynthai.app/download',
    siteName: 'Kynthai',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Download Kynthai' }],
    type: 'website',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Open Kynthai — Kynthai is a web app',
    description:
      'Kynthai is a web app — open kynthai.app in your browser. An optional Android APK may be available on this page. There is no iOS app and no App Store or Google Play listing yet.',
    images: ['/og-image.png'],
  },
  robots: { index: true, follow: true },
}

// The Android binary is hosted externally (GitHub Release, R2/S3) and wired in
// through NEXT_PUBLIC_APK_URL. When that variable is absent there is no build to
// hand out, so the page must say so rather than link to a file that 404s.
const APK = (process.env.NEXT_PUBLIC_APK_URL || '').trim()
const HAS_APK = APK.length > 0

export default function DownloadPage() {
  return (
    <>
      <StructuredData includeSiteIdentity={false} pathname="/download" />
      <main className="min-h-screen bg-[#f9fdfb] text-slate-900">
      <div className="mx-auto max-w-lg px-5 py-10 space-y-8">
        <div className="flex justify-center">
          <Link href="/" className="inline-flex items-center gap-2" aria-label="Kynthai home">
            <KynthaiBrand iconSize={32} />
          </Link>
        </div>

        <div className="space-y-4 text-center">
          <div className="mx-auto relative h-24 w-24 overflow-hidden rounded-[1.35rem] shadow-lg ring-1 ring-emerald-900/10">
            <Image
              src="/icon-512.png"
              alt="Kynthai app icon"
              width={96}
              height={96}
              priority
              className="h-full w-full object-cover"
            />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Open Kynthai in your browser</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            <strong>Kynthai is a web app.</strong> Open kynthai.app in your browser on a phone or
            computer. Android users can optionally install the APK below when a build is available
            for on-device dose alarms. There is no iOS app, App Store listing or Google Play
            listing yet.
          </p>
        </div>

        {HAS_APK ? (
          <a
            href={APK}
            download="Kynthai-android.apk"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-4 text-base font-semibold text-white shadow-md hover:bg-emerald-700"
          >
            <Download className="h-5 w-5" />
            Download Android APK
          </a>
        ) : (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 leading-relaxed">
            <p className="font-semibold">No Android download yet</p>
            <p className="mt-1">
            Open <Link href="/login" className="underline font-medium">Kynthai in your browser</Link>. On Android, choose Add to Home screen from the browser menu if available. A shortcut does not guarantee reminders when the browser is closed.
            </p>
          </div>
        )}

        {HAS_APK && <>
        <ul className="space-y-3 text-sm text-slate-700">
          <li className="flex gap-3 rounded-xl border border-emerald-100 bg-white p-3">
            <Bell className="h-5 w-5 shrink-0 text-emerald-600" />
            <span>
              <strong>Notification settings</strong> — allow notifications after install for dose,
              doctor, and lab updates.
            </span>
          </li>
          <li className="flex gap-3 rounded-xl border border-emerald-100 bg-white p-3">
            <Shield className="h-5 w-5 shrink-0 text-emerald-600" />
            <span>
              <strong>Official build</strong> from kynthai.app. Android may ask you to allow installs
              from your browser — that is normal for APKs outside Play Store.
            </span>
          </li>
        </ul>

        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-600 space-y-2 leading-relaxed">
          <p className="font-semibold text-slate-800">Install steps</p>
          <ol className="list-decimal list-inside space-y-1">
            <li>Tap Download Android APK</li>
            <li>Open the downloaded file</li>
            <li>Tap Install (allow “Install unknown apps” for Chrome/Files if asked)</li>
            <li>Open Kynthai — Android will ask <strong>Allow notifications?</strong> → tap <strong>Allow</strong></li>
            <li>If no dialog appears: Settings → Apps → Kynthai → Notifications → turn On</li>
            <li>Sign in with your account</li>
          </ol>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-600 space-y-2 leading-relaxed">
          <p className="font-semibold text-slate-800 flex items-center gap-2">
            <Battery className="h-4 w-4 shrink-0 text-emerald-600" />
            Notifications killed by your phone?
          </p>
          <p>
            Some Android phones (Xiaomi, Oppo, Vivo, Realme, Huawei, Samsung) force-stop apps to
            save battery. If reminders arrive late or not at all:
          </p>
          <ol className="list-decimal list-inside space-y-1">
            <li>Open Settings → Apps → Kynthai → Battery → Allow background activity / Unrestricted</li>
            <li>Disable battery optimization for Kynthai</li>
            <li>On Xiaomi/OPPO/Realme also enable Autostart and lock the app in Recents</li>
            <li>Keep the app installed — alarms are scheduled on-device and survive restarts</li>
          </ol>
          <p>
            Full per-brand guides:{' '}
            <a
              href="https://dontkillmyapp.com"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-emerald-700 hover:underline"
            >
              dontkillmyapp.com
            </a>
          </p>
        </div>
        </> }
        <p className="text-center text-xs text-slate-500 leading-relaxed">
          iPhone: Safari → Share → Add to Home Screen.
        </p>

        <div className="text-center">
          <Link href="/" className="text-sm font-medium text-emerald-700 hover:underline">
            Back to Kynthai
          </Link>
        </div>
      </div>
    </main>
    </>
  )
}
