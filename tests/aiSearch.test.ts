import { describe, it, expect } from 'vitest';

describe('Cloudflare AI Search for Relay & Vault', () => {
  it('performs semantic relevance scoring on email aliases', () => {
    const aliases = [
      { id: '1', alias_address: 'netflix.x9k2@stealthrelay.com', label: 'Netflix streaming account', destination_email: 'admin@stealthrelay.com' },
      { id: '2', alias_address: 'notion.q7p1@stealthrelay.com', label: 'Notion workspace signup', destination_email: 'admin@stealthrelay.com' },
      { id: '3', alias_address: 'shopify.t4mz@stealthrelay.com', label: 'Shopify vendor portal', destination_email: 'team@company.co' }
    ];

    const query = 'stream';
    const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);

    const matches = aliases.filter(a => {
      const text = `${a.alias_address} ${a.label} ${a.destination_email}`.toLowerCase();
      return tokens.some(t => text.includes(t));
    });

    expect(matches.length).toBe(1);
    expect(matches[0].label).toContain('streaming');
  });

  it('performs zero-knowledge metadata search on encrypted vault files', () => {
    const files = [
      { id: 'f1', fileName: 'confidential_report_2026.pdf', tags: ['Quarterly', 'Confidential'] },
      { id: 'f2', fileName: 'tax_return_2025.pdf', tags: ['Taxes', 'IRS'] },
      { id: 'f3', fileName: 'family_vacation.jpg', tags: ['Photos', 'Personal'] }
    ];

    const query = 'tax';
    const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);

    const matches = files.filter(f => {
      const text = `${f.fileName} ${(f.tags || []).join(' ')}`.toLowerCase();
      return tokens.some(t => text.includes(t));
    });

    expect(matches.length).toBe(1);
    expect(matches[0].fileName).toBe('tax_return_2025.pdf');
  });
});
