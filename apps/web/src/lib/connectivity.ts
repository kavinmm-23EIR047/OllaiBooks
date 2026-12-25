import { SITE_URL } from './site';

export interface Connectivity {
  /** The device can reach the internet. */
  internet: boolean;
  /** Our main server (sign-in, subscription, website orders) answers. */
  server: boolean;
}

/**
 * The main server can be asleep, restarting or suspended while the internet is fine. That must
 * not show "You're offline" or stop the sync to the shop's own database, so the two are separate.
 */
export async function checkConnectivity(apiBase: string, timeoutMs = 8000): Promise<Connectivity> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { internet: false, server: false };
  const reach = (url: string, init?: RequestInit) =>
    fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(timeoutMs), ...init });
  const server = await reach(`${apiBase.replace(/\/+$/, '')}/health`).then((res) => res.status < 500, () => false);
  // A relative address on the desktop app is its own local server, so a plain "yes" there is not
  // proof of internet: the website is asked instead. no-cors: any reply at all counts.
  const internet = server || await reach(`${SITE_URL}/api/app-version`, { mode: 'no-cors' }).then(() => true, () => false);
  return { internet, server };
}
