import { limits } from './model';

// AI modified: apply the same navigation policy to typed links, bookmarks and backups.
export function websiteAddress(input: string): string | null {
  const address = input.trim();
  if (
    Array.from(address).some((char) => char.charCodeAt(0) < 32) ||
    !address ||
    /[\s\\]/u.test(address) ||
    address.startsWith('/')
  )
    return null;
  const hasScheme = /^[a-z][\w+.-]*:/i.test(address) && !/^[\w.-]+:\d+(?:[/?#]|$)/.test(address);
  try {
    const url = new URL(hasScheme ? address : 'https://' + address);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return null;
    if (!(
      url.hostname.includes('.') ||
      url.hostname === 'localhost' ||
      url.hostname.startsWith('[')
    ))
      return null;
    return url.href;
  } catch {
    return null;
  }
}
export function addressKey(address: string): string {
  const safe = websiteAddress(address);
  if (!safe) return '';
  const url = new URL(safe);
  return url.origin + url.pathname.replace(/\/$/, '') + url.search + url.hash;
}
const siteNames: Readonly<Record<string, string>> = {
  'github.com': 'GitHub',
  'youtube.com': 'YouTube',
  'bilibili.com': 'Bilibili',
  'notion.so': 'Notion',
  'notion.com': 'Notion',
  'figma.com': 'Figma',
  'stackoverflow.com': 'Stack Overflow',
  'npmjs.com': 'npm',
  'chatgpt.com': 'ChatGPT',
  'claude.ai': 'Claude',
  'twitter.com': 'X',
  'x.com': 'X',
  'zhihu.com': '知乎',
  'juejin.cn': '掘金',
};

// AI modified: derive the suggested title from the validated address without fetching the site.
export function suggestSiteName(rawUrl: string): string {
  const address = websiteAddress(rawUrl);
  if (!address) return '';
  const host = new URL(address).hostname.replace(/^www\./, '').replace(/\.$/, '');
  if (host.startsWith('[') || /^[\d.]+$/.test(host)) return host.slice(0, limits.title);
  const domain = /^(?:app|docs|mail|m)\.[^.]+\./.test(host)
    ? host.slice(host.indexOf('.') + 1)
    : host;
  const label = domain.split('.')[0]!;
  return Object.hasOwn(siteNames, domain)
    ? siteNames[domain]!
    : (label.charAt(0).toUpperCase() + label.slice(1)).slice(0, limits.title);
}
