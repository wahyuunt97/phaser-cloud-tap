import { spawn } from 'node:child_process';

const RETRY_MS = 5000;

/**
 * Gives this laptop a public HTTPS address through a free Cloudflare quick tunnel. Nothing on the router changes.
 * The address is new each time, so `onAddress` also runs after a restart, and with null while there is none.
 */
export function openTunnel(port: number, onAddress: (url: string | null) => void) {
  const child = spawn('cloudflared', ['tunnel', '--no-autoupdate', '--url', `http://localhost:${port}`], { stdio: ['ignore', 'ignore', 'pipe'] });
  const stop = () => { child.kill(); };
  process.once('exit', stop);
  let log = '';
  let open = false;
  child.stderr.on('data', chunk => {
    if (open) return;
    log += chunk;
    const url = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/.exec(log)?.[0];
    // The address is printed before it works, so wait until the connection is registered too.
    if (url && log.includes('Registered tunnel connection')) {
      open = true;
      log = '';
      onAddress(`${url}/`);
    }
  });
  child.on('error', error => {
    process.off('exit', stop);
    console.error((error as NodeJS.ErrnoException).code === 'ENOENT'
      ? 'cloudflared is not installed. On a Mac run: brew install cloudflared\nUntil then the QR code only works on this Wi-Fi.'
      : `The public address did not open: ${error.message}`);
  });
  child.on('exit', () => {
    process.off('exit', stop);
    onAddress(null);
    console.warn(`The public address closed. Trying again in ${RETRY_MS / 1000} seconds. ${open ? '' : log.trim().split('\n').at(-1)}`);
    setTimeout(() => openTunnel(port, onAddress), RETRY_MS);
  });
}
