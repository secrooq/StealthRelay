'use client';

import { useEffect } from 'react';
import { ALL_16_SOVEREIGN_PRODUCTS } from '@/data/products16';
import { STEALTH_TIER_SPECS } from '@/lib/plans';

interface WebMcpToolDefinition {
  name: string;
  title?: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute: (args: Record<string, unknown>) => Promise<unknown> | unknown;
}

interface ModelContextLike {
  registerTool?: (tool: WebMcpToolDefinition, opts?: { signal?: AbortSignal }) => unknown;
}

export default function WebMcpProvider() {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const docAny = document as unknown as { modelContext?: ModelContextLike };
    const navAny = navigator as unknown as { modelContext?: ModelContextLike };
    const modelContext = docAny?.modelContext || navAny?.modelContext;

    if (!modelContext || typeof modelContext.registerTool !== 'function') {
      return;
    }

    const controller = new AbortController();

    const tools: WebMcpToolDefinition[] = [
      {
        name: 'search',
        title: 'Search StealthRelay',
        description:
          'Search StealthRelay documentation, security architecture, pricing tiers, and all 16 encrypted products. Returns Markdown results.',
        inputSchema: {
          type: 'object',
          properties: {
            query: {
              type: 'string',
              description: 'Keywords or question about StealthRelay.',
            },
          },
          required: ['query'],
        },
        execute: async (args) => {
          const q = encodeURIComponent(String(args?.query || ''));
          const res = await fetch(`/.well-known/search?q=${q}`, {
            headers: { Accept: 'text/markdown' },
          });
          return { content: [{ type: 'text', text: await res.text() }] };
        },
      },
      {
        name: 'read-page',
        title: 'Read a StealthRelay page',
        description: 'Read the machine-friendly Markdown representation of a page on StealthRelay.',
        inputSchema: {
          type: 'object',
          properties: {
            path: {
              type: 'string',
              description: 'Page path such as /, /pricing, /security, /contact, or /products/vault.',
            },
          },
          required: ['path'],
        },
        execute: async (args) => {
          const p = encodeURIComponent(String(args?.path || '/'));
          const res = await fetch(`/api/agent-markdown?path=${p}`, {
            headers: { Accept: 'text/markdown' },
          });
          return { content: [{ type: 'text', text: await res.text() }] };
        },
      },
      {
        name: 'get-pricing-tiers',
        title: 'Get StealthRelay pricing and workspace limits',
        description:
          'Return StealthRelay Free, Starter, Pro, and Enterprise workspace plans, seat allowances, combined Stealth Vault storage quotas, and upgrade-only rules.',
        inputSchema: {
          type: 'object',
          properties: {},
        },
        execute: async () => ({
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                { currency: 'USD', upgradeOnly: true, tiers: STEALTH_TIER_SPECS },
                null,
                2
              ),
            },
          ],
        }),
      },
      {
        name: 'list-products',
        title: 'List all 16 encrypted StealthRelay products',
        description:
          'Return all 16 StealthRelay zero-knowledge products across Foundation, Productivity, Communication, and Business suites.',
        inputSchema: {
          type: 'object',
          properties: {},
        },
        execute: async () => ({
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                ALL_16_SOVEREIGN_PRODUCTS.map((p) => ({
                  id: p.id,
                  title: p.title,
                  category: p.categoryLabel,
                  tagline: p.tagline,
                  url: p.productHref,
                })),
                null,
                2
              ),
            },
          ],
        }),
      },
    ];

    for (const tool of tools) {
      try {
        Promise.resolve(modelContext.registerTool(tool, { signal: controller.signal })).catch(() => {});
      } catch {}
    }

    return () => {
      controller.abort();
    };
  }, []);

  return null;
}
