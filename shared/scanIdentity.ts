import { getDomain } from 'tldts';

export function getScanIdentity(url: string): { hostname: string; projectKey: string } {
  const hostname = new URL(url).hostname.toLowerCase().replace(/\.$/, '');
  return { hostname, projectKey: getDomain(hostname, { allowPrivateDomains: true }) || hostname };
}
