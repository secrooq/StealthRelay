import { describe, expect, it } from 'vitest';
import { parseHtmlSnippetNodes } from '@/lib/snippetParser';
import { selectStorageBackend, getB2Diagnostics } from '@/lib/storageAdapter';

describe('Frontend Snippets Parser & Dual R2/B2 Storage Routing', () => {
  it('parses meta, link, script src, inline script, and noscript nodes cleanly', () => {
    const html = `
      <!-- Verification + Analytics -->
      <meta name="google-site-verification" content="abc123" />
      <link rel="me" href="https://stealthrelay.com" />
      <script async src="https://www.googletagmanager.com/gtag/js?id=G-8PT5QGML6P"></script>
      <script>
        window.dataLayer = window.dataLayer || [];
      </script>
      <noscript><iframe src="https://example.com/ns.html"></iframe></noscript>
    `;
    const nodes = parseHtmlSnippetNodes(html);
    expect(nodes.map((n) => n.tag)).toEqual(['meta', 'link', 'script', 'script', 'noscript']);
    expect(nodes[0].attrs.name).toBe('google-site-verification');
    expect(nodes[0].attrs.content).toBe('abc123');
    expect(nodes[1].attrs.rel).toBe('me');
    expect(nodes[2].attrs.src).toBe('https://www.googletagmanager.com/gtag/js?id=G-8PT5QGML6P');
    expect(nodes[3].innerHtml).toContain('window.dataLayer');
    expect(nodes[4].innerHtml).toContain('<iframe');
  });

  it('routes files < 50MB to Cloudflare R2 and files >= 50MB to Backblaze B2', () => {
    const threshold = 50 * 1024 * 1024;
    expect(getB2Diagnostics().routingThresholdBytes).toBe(threshold);
    expect(selectStorageBackend(1024, 'image/png')).toBe('r2');
    expect(selectStorageBackend(threshold - 1, 'application/pdf')).toBe('r2');
    expect(selectStorageBackend(threshold, 'application/octet-stream')).toBe('b2');
    expect(selectStorageBackend(120 * 1024 * 1024, 'image/png')).toBe('b2');
    expect(selectStorageBackend(1024, 'video/mp4')).toBe('b2');
  });
});
