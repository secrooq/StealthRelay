import crypto from 'crypto';
import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';

import { GET as getRobots } from '@/app/robots.txt/route';
import { GET as getLlms } from '@/app/llms.txt/route';
import { GET as getLlmsFull } from '@/app/llms-full.txt/route';
import { GET as getAuthMd } from '@/app/auth.md/route';
import { GET as getOpenApi } from '@/app/openapi.json/route';
import { GET as getApiCatalog } from '@/server/well-known/api-catalog/route';
import { GET as getServerCard } from '@/server/well-known/mcp/server-card.json/route';
import { POST as postMcp } from '@/app/mcp/route';
import { GET as getSkillsIndex } from '@/server/well-known/agent-skills/index.json/route';
import { GET as getSkillMd } from '@/server/well-known/agent-skills/[skill]/SKILL.md/route';
import { GET as getAiCatalog } from '@/server/well-known/ai-catalog.json/route';
import { GET as getAgentCard } from '@/server/well-known/agent-card.json/route';
import { GET as getOAuthAs } from '@/server/well-known/oauth-authorization-server/route';
import { GET as getOidc } from '@/server/well-known/openid-configuration/route';
import { GET as getOAuthPrm } from '@/server/well-known/oauth-protected-resource/route';
import { GET as getSearch } from '@/server/well-known/search/route';
import { GET as getAgentMarkdown } from '@/server/api/agent-markdown/route';

describe('AI Agent Readiness (isitagentready.com compliance suite)', () => {
  it('robots.txt includes AI bots, Content-Signal, and Sitemap', async () => {
    const res = await getRobots(new Request('https://stealthrelay.com/robots.txt'));
    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).toContain('User-agent: *');
    expect(body).toContain('User-agent: GPTBot');
    expect(body).toContain('User-agent: ClaudeBot');
    expect(body).toContain('Content-Signal: ai-train=yes, search=yes, ai-input=yes');
    expect(body).toContain('Sitemap:');
  });

  it('llms-full.txt and auth.md return text/markdown with expected headings', async () => {
    const llmsRes = await getLlmsFull(new Request('https://stealthrelay.com/llms-full.txt'));
    expect(llmsRes.status).toBe(200);
    expect(llmsRes.headers.get('content-type')).toContain('text/markdown');
    expect(Number(llmsRes.headers.get('x-markdown-tokens'))).toBeGreaterThan(50);
    const llmsText = await llmsRes.text();
    expect(llmsText).toContain('Stealth Vault');
    expect(llmsText).toContain('Enterprise');

    const authRes = await getAuthMd(new Request('https://stealthrelay.com/auth.md'));
    expect(authRes.status).toBe(200);
    expect(authRes.headers.get('content-type')).toContain('text/markdown');
    const authText = await authRes.text();
    expect(authText).toMatch(/^#\s+auth\.md/m);
  });

  it('RFC 9727 api-catalog, OpenAPI, MCP server card, and Streamable HTTP /mcp work', async () => {
    const catRes = await getApiCatalog(new Request('https://stealthrelay.com/.well-known/api-catalog'));
    expect(catRes.status).toBe(200);
    expect(catRes.headers.get('content-type')).toContain('application/linkset+json');
    const cat = await catRes.json();
    expect(Array.isArray(cat.linkset)).toBe(true);
    expect(cat.linkset.length).toBeGreaterThanOrEqual(2);

    const openApiRes = await getOpenApi(new Request('https://stealthrelay.com/openapi.json'));
    expect(openApiRes.status).toBe(200);
    const spec = await openApiRes.json();
    expect(spec.openapi).toBe('3.1.0');

    const cardRes = await getServerCard(new Request('https://stealthrelay.com/.well-known/mcp/server-card.json'));
    expect(cardRes.status).toBe(200);
    const card = await cardRes.json();
    expect(card.serverInfo?.name).toBe('stealthrelay');
    expect(card.transport?.endpoint).toContain('/mcp');

    const mcpReq = new NextRequest('https://stealthrelay.com/mcp', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    });
    const mcpRes = await postMcp(mcpReq);
    expect(mcpRes.status).toBe(200);
    const mcpJson = await mcpRes.json();
    expect(mcpJson.result?.tools?.length).toBe(4);
  });

  it('Agent Skills v0.2.0 index digests match SKILL.md SHA-256 bytes cleanly', async () => {
    const idxRes = await getSkillsIndex(new Request('https://stealthrelay.com/.well-known/agent-skills/index.json'));
    expect(idxRes.status).toBe(200);
    const idx = await idxRes.json();
    expect(idx.$schema).toBe('https://schemas.agentskills.io/discovery/0.2.0/schema.json');
    expect(idx.skills.length).toBeGreaterThanOrEqual(4);

    for (const s of idx.skills) {
      const skillRes = await getSkillMd(new Request(s.url), { params: Promise.resolve({ skill: s.name }) });
      expect(skillRes.status).toBe(200);
      const body = await skillRes.text();
      const digest = 'sha256:' + crypto.createHash('sha256').update(Buffer.from(body, 'utf8')).digest('hex');
      expect(digest).toBe(s.digest);
    }
  });

  it('ARD ai-catalog, A2A agent card, and OAuth/OIDC discovery match RFC schemas', async () => {
    const ardRes = await getAiCatalog(new Request('https://stealthrelay.com/.well-known/ai-catalog.json'));
    expect(ardRes.status).toBe(200);
    expect(ardRes.headers.get('content-type')).toContain('application/ai-catalog+json');
    expect(ardRes.headers.get('access-control-allow-origin')).toBe('*');
    const ard = await ardRes.json();
    expect(ard.specVersion).toBe('1.0');
    expect(ard.host?.identifier).toContain('did:web:');
    for (const entry of ard.entries) {
      expect(entry.identifier).toMatch(/^urn:air:/);
      expect(Boolean(entry.url) !== Boolean(entry.data)).toBe(true);
    }

    const a2aRes = await getAgentCard(new Request('https://stealthrelay.com/.well-known/agent-card.json'));
    expect(a2aRes.status).toBe(200);
    const a2a = await a2aRes.json();
    expect(a2a.supportedInterfaces?.length).toBeGreaterThan(0);

    const asRes = await getOAuthAs(new Request('https://stealthrelay.com/.well-known/oauth-authorization-server'));
    const oidcRes = await getOidc(new Request('https://stealthrelay.com/.well-known/openid-configuration'));
    const prmRes = await getOAuthPrm(new Request('https://stealthrelay.com/.well-known/oauth-protected-resource'));
    const asJson = await asRes.json();
    const oidcJson = await oidcRes.json();
    const prmJson = await prmRes.json();
    expect(asJson.issuer).toBe('https://stealthrelay.com');
    expect(oidcJson.issuer).toBe('https://stealthrelay.com');
    expect(prmJson.authorization_servers).toContain('https://stealthrelay.com');
    expect(prmJson.bearer_methods_supported).toContain('header');
  });

  it('Search for Agents and Markdown Content Negotiation return valid Markdown + headers', async () => {
    const searchReq = new NextRequest('https://stealthrelay.com/.well-known/search?q=vault');
    const searchRes = await getSearch(searchReq);
    expect(searchRes.status).toBe(200);
    expect(searchRes.headers.get('content-type')).toContain('text/markdown');
    expect(searchRes.headers.get('accept-query')).toBeTruthy();
    const searchMd = await searchRes.text();
    expect(searchMd.startsWith('# Search results for: "vault"')).toBe(true);

    const mdReq = new NextRequest('https://stealthrelay.com/api/agent-markdown?path=/pricing');
    const mdRes = await getAgentMarkdown(mdReq);
    expect(mdRes.status).toBe(200);
    expect(mdRes.headers.get('content-type')).toContain('text/markdown');
    expect(mdRes.headers.get('vary')).toBe('Accept');
    expect(Number(mdRes.headers.get('x-markdown-tokens'))).toBeGreaterThan(10);
    const mdText = await mdRes.text();
    expect(mdText).toContain('agent:');
    expect(mdText).toContain('# StealthRelay Pricing');
  });

  it('production discovery endpoints resolve strictly to https://stealthrelay.com with zero localhost links', async () => {
    const localRobots = await (await getRobots(new Request('http://localhost:3030/robots.txt'))).text();
    expect(localRobots).toContain('Sitemap: https://stealthrelay.com/sitemap.xml');
    expect(localRobots).not.toContain('localhost');

    const localLlms = await (await getLlms(new Request('http://localhost:3030/llms.txt'))).text();
    expect(localLlms).toContain('https://stealthrelay.com/pricing');
    expect(localLlms).toContain('https://stealthrelay.com/llms-full.txt');
    expect(localLlms).not.toContain('localhost');

    const localLlmsFull = await (await getLlmsFull(new Request('http://localhost:3030/llms-full.txt'))).text();
    expect(localLlmsFull).toContain('https://stealthrelay.com/.well-known/search?q={query}');
    expect(localLlmsFull).not.toContain('localhost');
  });
});
