import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const manifest = {
  id: '/?pwa=kynthai',
  // Chrome's push service (FCM) looks for this when registering a web push
  // subscription. Without it, `pushManager.subscribe()` can fail with
  // "missing applicationServerKey, and gcm_sender_id not found in manifest".
  // 1039538007 is Firebase's shared web-push sender ID.
  gcm_sender_id: '1039538007',
  name: 'Kynthai - Your Health Companion',
  short_name: 'Kynthai',
  description:
    'AI-powered health assistant for medicines, appointments, and connected family care across supported markets',
  start_url: '/',
  scope: '/',
  display: 'standalone',
  background_color: '#f9fdfb',
  theme_color: '#089868',
  orientation: 'portrait-primary',
  categories: ['health', 'medical', 'lifestyle'],
  screenshots: [
    {
      src: '/og-image.webp',
      sizes: '1200x630',
      type: 'image/webp',
      form_factor: 'wide',
      label: 'Kynthai: AI health companion for families',
    },
  ],
  shortcuts: [
    {
      name: 'Add Medication',
      url: '/patient',
      description: 'Quickly add or manage medications',
    },
    {
      name: 'SOS Emergency',
      url: '/patient',
      description: 'Send emergency alert to your contacts',
    },
    {
      name: 'AI Health Chat',
      url: '/patient',
      description: 'Ask the AI health assistant',
    },
  ],
  icons: [
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
  version: '32692fd-mxknxohu',
};

export async function GET() {
  return NextResponse.json(manifest, {
    headers: {
      // Short TTL so PWAs notice version changes quickly after a deploy
      'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
      'Content-Type': 'application/manifest+json',
    },
  });
}
