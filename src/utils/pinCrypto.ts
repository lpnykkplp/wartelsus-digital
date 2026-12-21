export function isValidPinFormat(pin: string): boolean {
  return /^\d{4,6}$/.test(pin);
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generatePinSalt(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytesToHex(bytes);
}

export async function hashActionPin(pin: string, salt: string): Promise<string> {
  if (
    typeof crypto === 'undefined' ||
    !crypto.subtle ||
    typeof crypto.subtle.digest !== 'function'
  ) {
    throw new Error(
      'Browser tidak mendukung enkripsi Web Crypto untuk memproses PIN. Gunakan HTTPS atau browser terbaru.'
    );
  }
  const encoder = new TextEncoder();
  const data = encoder.encode(`wartelsus:${salt}:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

function safeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function verifyActionPin(
  candidatePin: string,
  expectedHash?: string,
  salt?: string
): Promise<boolean> {
  if (!expectedHash || !salt) return false;
  if (!isValidPinFormat(candidatePin)) return false;
  const computed = await hashActionPin(candidatePin, salt);
  return safeHexEqual(computed.toLowerCase(), expectedHash.toLowerCase());
}
