import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'fs';
import { resolve, join } from 'path';
import {
  signSessionToken,
  parseSessionToken,
  verifySessionToken,
  signMfaPendingToken,
  verifyMfaPendingToken,
} from '../session-signing';
import { safeNextPath, safeOAuthRedirectTo } from '../oauth-redirect';
import {
  validateUploadBinding,
  inspectZipArchive,
  detectUploadType,
} from '../upload-validation';
import { canAccessMemberProfile, acceptedMembershipWhere } from '../family-auth';
import { isSecureRequest } from '../csrf';
import { getIp } from '../rate-limit';
import { NextRequest } from 'next/server';

beforeEach(() => {
  vi.stubEnv('SESSION_SIGNING_SECRET', 'batch-a-test-secret');
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe('H1 session claims + pending MFA token', () => {
  it('mfaVerified claim round-trips and defaults false', async () => {
    const plain = await signSessionToken('user-1');
    const claims = await parseSessionToken(plain!);
    expect(claims?.userId).toBe('user-1');
    expect(claims?.mfaVerified).toBe(false);
    expect(claims?.jti).toMatch(/^[a-f0-9]{32}$/);

    const mfa = await signSessionToken('user-1', { mfaVerified: true });
    expect((await parseSessionToken(mfa!))?.mfaVerified).toBe(true);
    // Distinct jti per session (per-session revocation).
    expect((await parseSessionToken(mfa!))?.jti).not.toBe(claims?.jti);
  });

  it('pending-MFA token never verifies as a session and vice versa', async () => {
    const pending = await signMfaPendingToken('user-2');
    expect(await verifyMfaPendingToken(pending!)).toBe('user-2');
    expect(await verifySessionToken(pending!)).toBeNull();
    const session = await signSessionToken('user-2', { mfaVerified: true });
    expect(await verifyMfaPendingToken(session!)).toBeNull();
  });

  it('tampered mfa flag is rejected', async () => {
    const plain = (await signSessionToken('user-3'))!;
    const tampered = plain.replace(/:0:/, ':1:');
    expect(await parseSessionToken(tampered)).toBeNull();
  });
});

describe('M6 OAuth redirect allowlist', () => {
  it('rejects absolute, protocol-relative and encoded next values', () => {
    expect(safeNextPath('https://evil.example/patient')).toBe('/patient');
    expect(safeNextPath('//evil.example')).toBe('/patient');
    expect(safeNextPath('/\\evil.example')).toBe('/patient');
    expect(safeNextPath('/%2fevil.example')).toBe('/patient');
    expect(safeNextPath('/settings?tab=security')).toBe('/settings?tab=security');
    expect(safeNextPath('/doctor/patients')).toBe('/doctor/patients');
    expect(safeNextPath('/admin-login')).toBe('/patient');
  });

  it('redirectTo only allows the server callback on the app origin', () => {
    const app = 'https://kynthai.app';
    expect(safeOAuthRedirectTo('https://evil.example/api/auth/oauth/callback', app))
      .toBe('https://kynthai.app/api/auth/oauth/callback');
    expect(safeOAuthRedirectTo('https://kynthai.app/patient', app))
      .toBe('https://kynthai.app/api/auth/oauth/callback');
    expect(
      safeOAuthRedirectTo('https://kynthai.app/auth/callback?next=/doctor', app),
    ).toBe('https://kynthai.app/auth/callback?next=%2Fdoctor');
    expect(safeOAuthRedirectTo(undefined, app))
      .toBe('https://kynthai.app/api/auth/oauth/callback');
  });
});

describe('M10 upload binding', () => {
  const pdf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF');
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

  it('requires magic, MIME and extension to agree', () => {
    expect(validateUploadBinding({
      buffer: pdf, declaredMime: 'application/pdf', filename: 'report.pdf',
      allowed: ['pdf', 'jpeg', 'png'],
    }).ok).toBe(true);
    // PDF bytes named .png
    expect(validateUploadBinding({
      buffer: pdf, declaredMime: 'application/pdf', filename: 'report.png',
      allowed: ['pdf', 'jpeg', 'png'],
    }).ok).toBe(false);
    // PNG bytes declared as PDF
    expect(validateUploadBinding({
      buffer: png, declaredMime: 'application/pdf', filename: 'report.pdf',
      allowed: ['pdf', 'jpeg', 'png'],
    }).ok).toBe(false);
    // HTML disguised as text
    expect(validateUploadBinding({
      buffer: Buffer.from('<html><script>alert(1)</script></html>'),
      declaredMime: 'text/plain', filename: 'notes.txt',
      allowed: ['text'],
    }).ok).toBe(false);
    expect(validateUploadBinding({
      buffer: Buffer.from('Blood pressure 120/80\n'),
      declaredMime: 'text/plain', filename: 'notes.txt',
      allowed: ['text'],
    }).ok).toBe(true);
  });

  it('detects zip magic including empty archive', () => {
    expect(detectUploadType(Buffer.from([0x50, 0x4b, 0x05, 0x06, 0, 0]))).toBe('zip');
  });

  function makeZip(entries: { name: string; compressed: number; uncompressed: number }[]): Buffer {
    const locals: Buffer[] = [];
    const centrals: Buffer[] = [];
    let offset = 0;
    for (const e of entries) {
      const name = Buffer.from(e.name);
      const local = Buffer.alloc(30);
      local.writeUInt32LE(0x04034b50, 0);
      local.writeUInt16LE(name.length, 26);
      locals.push(local, name);
      const central = Buffer.alloc(46);
      central.writeUInt32LE(0x02014b50, 0);
      central.writeUInt32LE(e.compressed, 20);
      central.writeUInt32LE(e.uncompressed, 24);
      central.writeUInt16LE(name.length, 28);
      central.writeUInt32LE(offset, 42);
      centrals.push(central, name);
      offset += 30 + name.length;
    }
    const cd = Buffer.concat(centrals);
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0);
    eocd.writeUInt16LE(entries.length, 10);
    eocd.writeUInt32LE(cd.length, 12);
    eocd.writeUInt32LE(offset, 16);
    return Buffer.concat([...locals, cd, eocd]);
  }

  it('zip inspection rejects traversal, executables, nested archives and bombs', () => {
    expect(inspectZipArchive(makeZip([
      { name: 'scan.pdf', compressed: 100, uncompressed: 200 },
    ])).ok).toBe(true);
    expect(inspectZipArchive(makeZip([
      { name: '../evil.pdf', compressed: 100, uncompressed: 200 },
    ])).ok).toBe(false);
    expect(inspectZipArchive(makeZip([
      { name: 'payload.exe', compressed: 100, uncompressed: 200 },
    ])).ok).toBe(false);
    expect(inspectZipArchive(makeZip([
      { name: 'inner.zip', compressed: 100, uncompressed: 200 },
    ])).ok).toBe(false);
    expect(inspectZipArchive(makeZip([
      { name: 'bomb.pdf', compressed: 1000, uncompressed: 500 * 1024 * 1024 },
    ])).ok).toBe(false);
  });
});

describe('H3 family consent predicates', () => {
  it('pending linked account grants access to nobody', () => {
    const base = { familyOwnerId: 'owner', memberUserId: 'victim', inviteStatus: 'pending' };
    expect(canAccessMemberProfile({ ...base, callerId: 'owner' })).toBe(false);
    expect(canAccessMemberProfile({ ...base, callerId: 'victim' })).toBe(false);
    expect(canAccessMemberProfile({
      ...base, callerId: 'carer', callerMembershipRole: 'caretaker',
    })).toBe(false);
  });

  it('accepted member and unlinked profile are accessible to owner/caretaker', () => {
    expect(canAccessMemberProfile({
      callerId: 'owner', familyOwnerId: 'owner',
      memberUserId: 'member', inviteStatus: 'accepted',
    })).toBe(true);
    expect(canAccessMemberProfile({
      callerId: 'owner', familyOwnerId: 'owner',
      memberUserId: null, inviteStatus: 'accepted',
    })).toBe(true);
    expect(canAccessMemberProfile({
      callerId: 'stranger', familyOwnerId: 'owner',
      memberUserId: null, inviteStatus: 'accepted',
    })).toBe(false);
  });

  it('central membership where always checks accepted', () => {
    expect(acceptedMembershipWhere('u1', 'f1')).toEqual({
      userId: 'u1', inviteStatus: 'accepted', familyId: 'f1',
    });
  });
});

describe('M7 secure cookies + IP extraction', () => {
  it('production cookies stay Secure despite spoofed proto header', () => {
    vi.stubEnv('NODE_ENV', 'production');
    const req = {
      headers: {
        get: (h: string) =>
          h === 'host' ? 'kynthai.app' : h === 'x-forwarded-proto' ? 'http' : null,
      },
    };
    expect(isSecureRequest(req)).toBe(true);
    const local = {
      headers: {
        get: (h: string) => (h === 'host' ? 'localhost:3000' : null),
      },
    };
    expect(isSecureRequest(local)).toBe(false);
  });

  it('getIp ignores spoofable first XFF entry', () => {
    const req = new NextRequest('http://localhost/api/auth/login', {
      headers: { 'x-forwarded-for': '1.2.3.4, 203.0.113.9' },
    });
    expect(getIp(req)).toBe('203.0.113.9');
    const platform = new NextRequest('http://localhost/api/auth/login', {
      headers: {
        'x-forwarded-for': '1.2.3.4',
        'x-vercel-forwarded-for': '198.51.100.7',
      },
    });
    expect(getIp(platform)).toBe('198.51.100.7');
  });
});

describe('H5 credential-guessing scripts are banned', () => {
  const bannedNames = new Set([
    'find-passwords.mjs',
    'verify-passwords.mjs',
    'get-real-ids.mjs',
    'verify-all.mjs',
  ]);

  it('banned scripts do not exist and no script guesses passwords', () => {
    const scriptsDir = resolve(process.cwd(), 'scripts');
    const files = readdirSync(scriptsDir).filter((f) => /\.(mjs|js|ts)$/.test(f));
    for (const file of files) {
      expect(bannedNames.has(file), `banned script present: ${file}`).toBe(false);
      const content = readFileSync(join(scriptsDir, file), 'utf8');
      // Trying candidate passwords against real user rows.
      expect(
        /candidates\s*=\s*\[[^\]]*\][\s\S]{0,2000}verifyPassword/.test(content),
        `credential-guessing pattern in scripts/${file}`,
      ).toBe(false);
      expect(
        /MATCH:.*password|common passwords against/i.test(content),
        `credential-guessing output in scripts/${file}`,
      ).toBe(false);
    }
    for (const name of bannedNames) {
      expect(existsSync(join(scriptsDir, name))).toBe(false);
    }
  });
});
