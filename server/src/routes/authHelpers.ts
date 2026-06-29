import crypto from 'crypto';

export interface GoogleTokenInfo {
  aud: string;
  sub: string;
  email: string;
  email_verified: string | boolean;
  name?: string;
  picture?: string;
}

export function buildGoogleUsername(email: string, usernameExists: (candidate: string) => boolean) {
  const emailName = email.split('@')[0] || '';
  const base = emailName.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24) || 'googleuser';
  let candidate = base;
  let suffix = 1;

  while (usernameExists(candidate)) {
    candidate = `${base}${suffix}`;
    suffix += 1;
  }

  return candidate;
}

export function isVerifiedGoogleEmail(profile: Pick<GoogleTokenInfo, 'email' | 'email_verified'>) {
  return Boolean(profile.email) && (profile.email_verified === true || profile.email_verified === 'true');
}

export function createUnusablePasswordHashSeed() {
  return `google:${crypto.randomBytes(32).toString('hex')}`;
}
