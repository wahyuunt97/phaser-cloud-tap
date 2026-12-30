import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';

/**
 * A self-signed certificate for this laptop's address, so phones on the same Wi-Fi may use the motion sensor.
 * It is kept per address, because a new one makes every phone show its warning again.
 */
export function certificate(address: string): { key: Buffer; cert: Buffer } | null {
  const [key, cert] = [`data/${address}.key`, `data/${address}.crt`];
  try {
    if (!existsSync(cert)) {
      mkdirSync('data', { recursive: true });
      execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '90', '-subj', '/CN=Cloud Tap', '-addext', `subjectAltName=IP:${address},DNS:localhost`, '-addext', 'extendedKeyUsage=serverAuth', '-keyout', key, '-out', cert], { stdio: 'pipe' });
    }
    return { key: readFileSync(key), cert: readFileSync(cert) };
  } catch (error) {
    console.warn('No local HTTPS, so motion aiming needs a tunnel:', (error as Error).message);
    return null;
  }
}
