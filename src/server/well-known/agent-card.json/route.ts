import { NextResponse } from 'next/server';
import { resolveSiteOrigin } from '@/lib/agentContent';


export async function GET(req: Request) {
  const origin = resolveSiteOrigin(req);

  const card = {
    schemaVersion: '1.0',
    humanReadableId: 'stealthrelay/workspace-agent',
    name: 'StealthRelay Workspace Agent',
    version: '1.0.0',
    agentVersion: '1.0.0',
    description:
      'Autonomous discovery and information interface for StealthRelay’s 16 zero-knowledge encrypted products, pricing tiers, cryptographic architecture, and support desk.',
    url: `${origin}/mcp`,
    provider: {
      name: 'StealthRelay',
      url: `${origin}/`,
      support_contact: 'info@stealthrelay.com',
    },
    supportedInterfaces: [
      {
        url: `${origin}/mcp`,
        protocolBinding: 'JSONRPC',
        protocolVersion: '1.0',
      },
      {
        url: `${origin}/.well-known/search`,
        protocolBinding: 'HTTP+JSON',
        protocolVersion: '1.0',
      },
    ],
    capabilities: {
      a2aVersion: '1.0',
      streaming: false,
      pushNotifications: false,
      supportedMessageParts: ['text', 'structured'],
    },
    skills: [
      {
        id: 'search_stealthrelay',
        name: 'Search StealthRelay Documentation & Products',
        description: 'Keyword and natural-language search across all 16 encrypted apps, security specs, pricing, and blog articles.',
        inputModes: ['text'],
        outputModes: ['text', 'structured'],
        tags: ['search', 'documentation', 'products'],
      },
      {
        id: 'get_pricing_tiers',
        name: 'Query Workspace Pricing & Storage Quotas',
        description: 'Inspect Free, Starter, Pro, and Enterprise workspace plans, seat allowances, combined Stealth Vault storage, and upgrade paths.',
        inputModes: ['text', 'structured'],
        outputModes: ['text', 'structured'],
        tags: ['pricing', 'billing', 'workspaces'],
      },
      {
        id: 'get_security_architecture',
        name: 'Inspect Post-Quantum Cryptographic Architecture',
        description: 'Verify NIST FIPS 203 ML-KEM-768/1024, AES-256-GCM, and GF(2^8) Shamir specifications.',
        inputModes: ['text'],
        outputModes: ['text', 'structured'],
        tags: ['security', 'cryptography', 'ml-kem'],
      },
    ],
  };

  return NextResponse.json(card, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=300',
    },
  });
}
