/**
 * Stealth Canvas Zero-Knowledge Cryptographic & Template Engine
 *
 * Implements end-to-end encryption for collaborative whiteboards & visual workspaces:
 * - AES-256-GCM authenticated encryption (WebCrypto subtle)
 * - NIST FIPS 203 ML-KEM-768 post-quantum key encapsulation
 * - GF(2^8) 2-of-3 Shamir Secret Sharing for sovereign key sharding
 * - SHA-256 tamper-evident integrity seals
 * - Salted password hashing & link expiry enforcement for guest/public shares
 */

import {
  bytesToBase64,
  base64ToBytes,
  generateStandardPqcEnvelope,
  verifyAndDecapsulateStandardPqcEnvelope,
  type StandardPqcEnvelope,
} from './pqcCrypto';
import {
  splitKeyBase64GF256,
  combineKeyBase64GF256,
  getOrInitSovereignProductKey,
  type ShamirShare,
} from './shamirCrypto';

export type CanvasMode = 'editing' | 'suggesting' | 'commenting' | 'viewing';
export type CanvasRole = 'editor' | 'commenter' | 'viewer';

export type CanvasFramework =
  | 'whiteboard'
  | 'kanban'
  | 'flowchart'
  | 'brainwriting'
  | 'roadmap'
  | 'tracker'
  | 'mindmap'
  | 'logic_chart'
  | 'org_chart'
  | 'outline'
  | 'diagram'
  | 'sticky';

export type CanvasNodeKind =
  | 'sticky'
  | 'text'
  | 'rectangle'
  | 'circle'
  | 'diamond'
  | 'pill'
  | 'parallelogram'
  | 'cylinder'
  | 'triangle'
  | 'star'
  | 'frame'
  | 'kanban_column'
  | 'kanban_card'
  | 'roadmap_bar'
  | 'image';

export interface CanvasReaction {
  emoji: string;
  users: string[];
}

export interface CanvasNode {
  id: string;
  kind: CanvasNodeKind;
  x: number;
  y: number;
  width: number;
  height: number;
  title?: string;
  text: string;
  fillColor: string;
  strokeColor: string;
  textColor?: string;
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  align?: 'left' | 'center' | 'right';
  tag?: string;
  imageUrl?: string;
  reactions?: CanvasReaction[];
  authorName?: string;
  createdAt?: string;
  groupId?: string;
  groupLabel?: string;
}

export interface CanvasConnector {
  id: string;
  fromId: string;
  toId: string;
  label?: string;
  color: string;
  style?: 'solid' | 'dashed';
  curved?: boolean;
  groupId?: string;
}

export interface CanvasStroke {
  id: string;
  points: { x: number; y: number }[];
  color: string;
  width: number;
  opacity?: number;
}

export interface CanvasCommentReply {
  id: string;
  authorName: string;
  authorEmail: string;
  authorColor: string;
  text: string;
  createdAt: string;
}

export interface CanvasCommentThread {
  id: string;
  nodeId?: string;
  x: number;
  y: number;
  authorName: string;
  authorEmail: string;
  authorColor: string;
  text: string;
  createdAt: string;
  resolved: boolean;
  replies: CanvasCommentReply[];
}

export interface CanvasSuggestion {
  id: string;
  nodeId?: string;
  action: 'add_node' | 'edit_text' | 'change_color';
  summary: string;
  proposedText?: string;
  proposedColor?: string;
  proposedNode?: CanvasNode;
  authorName: string;
  authorEmail: string;
  createdAt: string;
  status: 'pending' | 'accepted' | 'rejected';
}

export interface CanvasCollaborator {
  id: string;
  name: string;
  email: string;
  role: CanvasRole;
  addedAt: string;
}

export interface CanvasDocument {
  id: string;
  title: string;
  framework: CanvasFramework;
  category?: string;
  trashedAt?: string | null;
  ownerName: string;
  ownerEmail: string;
  createdAt: string;
  updatedAt: string;
  version: number;
  nodes: CanvasNode[];
  connectors: CanvasConnector[];
  strokes: CanvasStroke[];
  publicLinkEnabled: boolean;
  publicLinkRole: CanvasRole;
  publicLinkPasswordHash?: string | null;
  publicLinkExpiresAt?: string | null;
  blockedGuestSessionIds?: string[];
  collaborators: CanvasCollaborator[];
  comments: CanvasCommentThread[];
  suggestions: CanvasSuggestion[];
  pqcEnvelope?: StandardPqcEnvelope;
  integrityHash?: string;
}

export interface EncryptedCanvasRecord {
  id: string;
  version: number;
  iv: string;
  ciphertext: string;
  pqcEnvelope: StandardPqcEnvelope;
  integrityHash: string;
  updatedAt: string;
}

export type CanvasTemplateIndustry =
  | 'Core'
  | 'M&A'
  | 'Law'
  | 'Wealth'
  | 'Real Estate'
  | 'HR'
  | 'Journalism';

export interface CanvasTemplate {
  id: string;
  name: string;
  description: string;
  framework: CanvasFramework;
  industry?: CanvasTemplateIndustry;
  isCustom?: boolean;
  createdAt?: string;
  nodes: CanvasNode[];
  connectors: CanvasConnector[];
  strokes: CanvasStroke[];
}

const CATEGORY_COLOR_PALETTE = [
  'bg-emerald-50 text-emerald-700 border-emerald-200',
  'bg-blue-50 text-blue-700 border-blue-200',
  'bg-purple-50 text-purple-700 border-purple-200',
  'bg-amber-50 text-amber-800 border-amber-200',
  'bg-rose-50 text-rose-700 border-rose-200',
  'bg-cyan-50 text-cyan-700 border-cyan-200',
  'bg-indigo-50 text-indigo-700 border-indigo-200',
  'bg-teal-50 text-teal-700 border-teal-200',
];

export function getCategoryBadgeStyle(category: string): string {
  let hash = 0;
  for (let i = 0; i < category.length; i++) {
    hash = (hash * 31 + category.charCodeAt(i)) >>> 0;
  }
  return CATEGORY_COLOR_PALETTE[hash % CATEGORY_COLOR_PALETTE.length];
}

export const CANVAS_TRASH_RETENTION_DAYS = 30;
const CANVAS_STORAGE_KEY = 'stealth_canvas_encrypted_docs_v1';
const CANVAS_CATEGORIES_KEY = 'stealth_canvas_custom_categories_v1';
const CANVAS_TEMPLATES_KEY = 'stealth_canvas_custom_templates_v1';
const CANVAS_KEY_NAMESPACE = 'canvas';

function getWebCrypto(): Crypto {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    return globalThis.crypto;
  }
  throw new Error('WebCrypto subtle API is required for Stealth Canvas zero-knowledge encryption.');
}

export function generateCanvasMasterKeyBase64(): string {
  const bytes = new Uint8Array(32);
  getWebCrypto().getRandomValues(bytes);
  return bytesToBase64(bytes);
}

async function importAes256GcmKey(keyBase64: string): Promise<CryptoKey> {
  const raw = base64ToBytes(keyBase64);
  if (raw.byteLength !== 32) {
    throw new Error(`Invalid AES-256 key length: expected 32 bytes, got ${raw.byteLength}`);
  }
  return getWebCrypto().subtle.importKey(
    'raw',
    raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function computeCanvasSha256(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hashBuffer = await getWebCrypto().subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function hashCanvasPassword(password: string): Promise<string> {
  const cryptoApi = getWebCrypto();
  const saltBytes = new Uint8Array(16);
  cryptoApi.getRandomValues(saltBytes);
  const salt = bytesToBase64(saltBytes);
  const keyMaterial = await cryptoApi.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derived = await cryptoApi.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: 100_000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  const digest = bytesToBase64(new Uint8Array(derived));
  return `pbkdf2$${salt}$${digest}`;
}

export async function verifyCanvasPassword(password: string, storedHash: string): Promise<boolean> {
  if (storedHash.startsWith('pbkdf2$')) {
    const [, salt, expectedDigest] = storedHash.split('$');
    if (!salt || !expectedDigest) return false;
    const cryptoApi = getWebCrypto();
    const saltBytes = base64ToBytes(salt);
    const keyMaterial = await cryptoApi.subtle.importKey(
      'raw',
      new TextEncoder().encode(password),
      'PBKDF2',
      false,
      ['deriveBits']
    );
    const derived = await cryptoApi.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: saltBytes.buffer.slice(saltBytes.byteOffset, saltBytes.byteOffset + saltBytes.byteLength) as ArrayBuffer,
        iterations: 100_000,
        hash: 'SHA-256',
      },
      keyMaterial,
      256
    );
    return bytesToBase64(new Uint8Array(derived)) === expectedDigest;
  }
  const [salt, expectedDigest] = storedHash.split('$');
  if (!salt || !expectedDigest) return false;
  const actualDigest = await computeCanvasSha256(`${salt}:${password}`);
  return actualDigest === expectedDigest;
}

export function isCanvasLinkExpired(expiresAt?: string | null): boolean {
  if (!expiresAt) return false;
  const ts = Date.parse(expiresAt);
  if (Number.isNaN(ts)) return false;
  return Date.now() > ts;
}

export async function encryptCanvasDocument(
  doc: CanvasDocument,
  keyBase64: string
): Promise<EncryptedCanvasRecord> {
  const cryptoApi = getWebCrypto();
  const aesKey = await importAes256GcmKey(keyBase64);
  const pqc = generateStandardPqcEnvelope({ epoch: doc.version });
  const serialized = JSON.stringify({ ...doc, pqcEnvelope: pqc.envelope });
  const integrityHash = await computeCanvasSha256(serialized);
  const payloadWithSeal = JSON.stringify({ ...doc, pqcEnvelope: pqc.envelope, integrityHash });

  const iv = new Uint8Array(12);
  cryptoApi.getRandomValues(iv);
  const encoded = new TextEncoder().encode(payloadWithSeal);
  const cipherBuffer = await cryptoApi.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, encoded);

  if (pqc.secretKey) {
    verifyAndDecapsulateStandardPqcEnvelope(pqc.envelope, pqc.secretKey, false);
  }

  return {
    id: doc.id,
    version: doc.version,
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuffer)),
    pqcEnvelope: pqc.envelope,
    integrityHash,
    updatedAt: doc.updatedAt,
  };
}

export async function decryptCanvasDocument(
  record: EncryptedCanvasRecord,
  keyBase64: string
): Promise<CanvasDocument> {
  const cryptoApi = getWebCrypto();
  const aesKey = await importAes256GcmKey(keyBase64);
  const iv = base64ToBytes(record.iv);
  const ciphertext = base64ToBytes(record.ciphertext);

  const plainBuffer = await cryptoApi.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: iv.buffer.slice(iv.byteOffset, iv.byteOffset + iv.byteLength) as ArrayBuffer,
    },
    aesKey,
    ciphertext.buffer.slice(ciphertext.byteOffset, ciphertext.byteOffset + ciphertext.byteLength) as ArrayBuffer
  );

  const parsed = JSON.parse(new TextDecoder().decode(plainBuffer)) as CanvasDocument;
  if (parsed.integrityHash && parsed.integrityHash !== record.integrityHash) {
    throw new Error('Stealth Canvas integrity verification failed: board seal mismatch.');
  }
  return parsed;
}

export async function splitCanvasKeyGF256(
  keyBase64: string,
  threshold = 2,
  totalShares = 3
): Promise<ShamirShare[]> {
  const res = await splitKeyBase64GF256(keyBase64, threshold, totalShares);
  return res.shares;
}

export async function combineCanvasKeyGF256(shares: ShamirShare[]): Promise<string> {
  return combineKeyBase64GF256(shares, false);
}

export async function getOrInitCanvasSovereignKey(): Promise<string | null> {
  const res = await getOrInitSovereignProductKey(CANVAS_KEY_NAMESPACE);
  return res?.keyBase64 ?? null;
}

export async function resetCanvasSovereignSeed(): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  window.sessionStorage.removeItem(`stealth_${CANVAS_KEY_NAMESPACE}_gf256_s1`);
  window.localStorage.removeItem(`stealth_${CANVAS_KEY_NAMESPACE}_gf256_s2`);
  window.sessionStorage.removeItem(`stealth_${CANVAS_KEY_NAMESPACE}_key`);
  return getOrInitCanvasSovereignKey();
}

export function loadEncryptedCanvasRecords(): EncryptedCanvasRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CANVAS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveEncryptedCanvasRecords(records: EncryptedCanvasRecord[]): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(CANVAS_STORAGE_KEY, JSON.stringify(records));
}

export function loadCanvasCategories(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CANVAS_CATEGORIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCanvasCategories(categories: string[]): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(CANVAS_CATEGORIES_KEY, JSON.stringify(categories));
}

export function loadCustomCanvasTemplates(): CanvasTemplate[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CANVAS_TEMPLATES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomCanvasTemplate(template: CanvasTemplate): CanvasTemplate[] {
  const existing = loadCustomCanvasTemplates().filter((t) => t.id !== template.id);
  const next = [{ ...template, isCustom: true }, ...existing];
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(CANVAS_TEMPLATES_KEY, JSON.stringify(next));
  }
  return next;
}

export function deleteCustomCanvasTemplate(templateId: string): CanvasTemplate[] {
  const next = loadCustomCanvasTemplates().filter((t) => t.id !== templateId);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(CANVAS_TEMPLATES_KEY, JSON.stringify(next));
  }
  return next;
}

export function getBuiltInCanvasTemplates(): CanvasTemplate[] {
  return [
    {
      id: 'tpl-whiteboard-blank',
      name: 'Infinite Whiteboard',
      description: 'Open infinite canvas for freehand sketching, stickies, and live brainstorming.',
      framework: 'whiteboard',
      nodes: [
        {
          id: 'wb-1',
          kind: 'sticky',
          x: 160,
          y: 120,
          width: 220,
          height: 160,
          text: 'Drop ideas, sketch flows, attach images, or add reactions!',
          fillColor: '#FEF08A',
          strokeColor: '#EAB308',
          fontSize: 14,
          reactions: [{ emoji: '💡', users: ['Owner'] }],
        },
      ],
      connectors: [],
      strokes: [],
    },
    {
      id: 'tpl-kanban-sprint',
      name: 'Kanban Framework',
      description: 'Structured Backlog, In Progress, Review & Done lanes with draggable task cards.',
      framework: 'kanban',
      nodes: [
        { id: 'kb-col-1', kind: 'kanban_column', x: 80, y: 80, width: 260, height: 480, title: 'Backlog', text: 'Queued ideas & specs', fillColor: '#F8FAFC', strokeColor: '#CBD5E1' },
        { id: 'kb-col-2', kind: 'kanban_column', x: 370, y: 80, width: 260, height: 480, title: 'In Progress', text: 'Active sprint work', fillColor: '#EFF6FF', strokeColor: '#93C5FD' },
        { id: 'kb-col-3', kind: 'kanban_column', x: 660, y: 80, width: 260, height: 480, title: 'Review', text: 'QA & peer review', fillColor: '#FEFCE8', strokeColor: '#FDE047' },
        { id: 'kb-col-4', kind: 'kanban_column', x: 950, y: 80, width: 260, height: 480, title: 'Done', text: 'Shipped & verified', fillColor: '#ECFDF5', strokeColor: '#6EE7B7' },
        { id: 'kb-card-1', kind: 'kanban_card', x: 100, y: 155, width: 220, height: 105, title: 'PQC Key Rotation', text: 'Verify ML-KEM-768 epoch rotation across shards', tag: 'Security', fillColor: '#FFFFFF', strokeColor: '#E2E8F0', reactions: [{ emoji: '🔥', users: ['Owner'] }] },
        { id: 'kb-card-2', kind: 'kanban_card', x: 100, y: 278, width: 220, height: 105, title: 'Guest Comment Threading', text: 'Allow external guests to pin feedback on nodes', tag: 'UX', fillColor: '#FFFFFF', strokeColor: '#E2E8F0' },
        { id: 'kb-card-3', kind: 'kanban_card', x: 390, y: 155, width: 220, height: 105, title: 'Canvas Auto-Save', text: 'Debounce AES-256-GCM sync every 650ms', tag: 'Core', fillColor: '#FFFFFF', strokeColor: '#BFDBFE', reactions: [{ emoji: '👍', users: ['Owner'] }] },
        { id: 'kb-card-4', kind: 'kanban_card', x: 680, y: 155, width: 220, height: 105, title: 'Shamir 2-of-3 Audit', text: 'Test GF(2^8) reconstruction in Vitest', tag: 'QA', fillColor: '#FFFFFF', strokeColor: '#FDE047' },
        { id: 'kb-card-5', kind: 'kanban_card', x: 970, y: 155, width: 220, height: 105, title: 'Zero-Knowledge Hub', text: 'Grid/List view + Categories + 30d Trash', tag: 'Shipped', fillColor: '#FFFFFF', strokeColor: '#6EE7B7', reactions: [{ emoji: '✅', users: ['Owner'] }] },
      ],
      connectors: [],
      strokes: [],
    },
    {
      id: 'tpl-flowchart-auth',
      name: 'Flowchart',
      description: 'Decision diamonds, process steps, and connected directional arrows.',
      framework: 'flowchart',
      nodes: [
        { id: 'fc-1', kind: 'pill', x: 360, y: 70, width: 200, height: 64, text: 'User Opens Share Link', fillColor: '#ECFDF5', strokeColor: '#10B981', bold: true },
        { id: 'fc-2', kind: 'diamond', x: 370, y: 185, width: 180, height: 110, text: 'Password Set?', fillColor: '#FEF9C3', strokeColor: '#EAB308', bold: true },
        { id: 'fc-3', kind: 'rectangle', x: 110, y: 340, width: 210, height: 76, text: 'Prompt Password Gate', fillColor: '#FFFFFF', strokeColor: '#64748B' },
        { id: 'fc-4', kind: 'rectangle', x: 600, y: 340, width: 220, height: 76, text: 'Decrypt Payload with #k=', fillColor: '#EFF6FF', strokeColor: '#3B82F6' },
        { id: 'fc-5', kind: 'pill', x: 360, y: 475, width: 210, height: 64, text: 'Render Interactive Canvas', fillColor: '#111111', strokeColor: '#111111', textColor: '#FFFFFF', bold: true },
      ],
      connectors: [
        { id: 'fcc-1', fromId: 'fc-1', toId: 'fc-2', color: '#334155' },
        { id: 'fcc-2', fromId: 'fc-2', toId: 'fc-3', label: 'Yes', color: '#CA8A04' },
        { id: 'fcc-3', fromId: 'fc-2', toId: 'fc-4', label: 'No', color: '#2563EB' },
        { id: 'fcc-4', fromId: 'fc-3', toId: 'fc-5', label: 'Verified', color: '#334155' },
        { id: 'fcc-5', fromId: 'fc-4', toId: 'fc-5', color: '#2563EB' },
      ],
      strokes: [],
    },
    {
      id: 'tpl-roadmap-q1q4',
      name: 'Product Roadmap',
      description: 'Quarterly timeline lanes (Q1–Q4) with initiative bars and milestone status.',
      framework: 'roadmap',
      nodes: [
        { id: 'rm-q1', kind: 'frame', x: 80, y: 80, width: 260, height: 420, title: 'Q1 • Foundation', text: 'Core E2EE & Vault', fillColor: '#F8FAFC', strokeColor: '#CBD5E1' },
        { id: 'rm-q2', kind: 'frame', x: 360, y: 80, width: 260, height: 420, title: 'Q2 • Collaboration', text: 'Guest links & comments', fillColor: '#EFF6FF', strokeColor: '#93C5FD' },
        { id: 'rm-q3', kind: 'frame', x: 640, y: 80, width: 260, height: 420, title: 'Q3 • Visual Suite', text: 'Canvas, Kanban & Mind Map', fillColor: '#F5F3FF', strokeColor: '#C4B5FD' },
        { id: 'rm-q4', kind: 'frame', x: 920, y: 80, width: 260, height: 420, title: 'Q4 • Scale', text: 'Enterprise & Mobile', fillColor: '#ECFDF5', strokeColor: '#6EE7B7' },
        { id: 'rm-b1', kind: 'roadmap_bar', x: 100, y: 155, width: 220, height: 74, title: 'ML-KEM-768 + GF(2^8)', text: 'Shipped', tag: 'Done', fillColor: '#10B981', strokeColor: '#059669', textColor: '#FFFFFF' },
        { id: 'rm-b2', kind: 'roadmap_bar', x: 380, y: 205, width: 220, height: 74, title: 'Password + Expiry Links', text: 'Active', tag: 'In Progress', fillColor: '#3B82F6', strokeColor: '#2563EB', textColor: '#FFFFFF' },
        { id: 'rm-b3', kind: 'roadmap_bar', x: 660, y: 255, width: 220, height: 74, title: 'Infinite Canvas & Templates', text: 'Active', tag: 'In Progress', fillColor: '#8B5CF6', strokeColor: '#7C3AED', textColor: '#FFFFFF' },
        { id: 'rm-b4', kind: 'roadmap_bar', x: 940, y: 305, width: 220, height: 74, title: 'Offline Sync & Export', text: 'Planned', tag: 'Planned', fillColor: '#1E293B', strokeColor: '#0F172A', textColor: '#FFFFFF' },
      ],
      connectors: [
        { id: 'rmc-1', fromId: 'rm-b1', toId: 'rm-b2', color: '#64748B', style: 'dashed' },
        { id: 'rmc-2', fromId: 'rm-b2', toId: 'rm-b3', color: '#64748B', style: 'dashed' },
        { id: 'rmc-3', fromId: 'rm-b3', toId: 'rm-b4', color: '#64748B', style: 'dashed' },
      ],
      strokes: [],
    },
    {
      id: 'tpl-mindmap-brainstorm',
      name: 'Mind Map',
      description: 'Branching, radial — for brainstorming and research.',
      framework: 'mindmap',
      nodes: [
        { id: 'mm-root', kind: 'pill', x: 370, y: 225, width: 170, height: 54, text: 'Launch Plan', fillColor: '#4B4E6D', strokeColor: '#4B4E6D', textColor: '#FFFFFF', bold: true, fontSize: 15 },
        { id: 'mm-l1', kind: 'pill', x: 100, y: 120, width: 140, height: 44, text: 'Team', fillColor: '#FFFFFF', strokeColor: '#D97706', bold: true },
        { id: 'mm-l2', kind: 'pill', x: 100, y: 230, width: 140, height: 44, text: 'Budget', fillColor: '#FFFFFF', strokeColor: '#EA580C', bold: true },
        { id: 'mm-l3', kind: 'pill', x: 100, y: 340, width: 140, height: 44, text: 'Timeline', fillColor: '#FFFFFF', strokeColor: '#E11D48', bold: true },
        { id: 'mm-r1', kind: 'pill', x: 670, y: 120, width: 140, height: 44, text: 'Audience', fillColor: '#FFFFFF', strokeColor: '#DC2626', bold: true },
        { id: 'mm-r2', kind: 'pill', x: 670, y: 230, width: 140, height: 44, text: 'Channel', fillColor: '#FFFFFF', strokeColor: '#DB2777', bold: true },
        { id: 'mm-r3', kind: 'pill', x: 670, y: 340, width: 140, height: 44, text: 'Message', fillColor: '#FFFFFF', strokeColor: '#7C3AED', bold: true },
      ],
      connectors: [
        { id: 'mmc-l1', fromId: 'mm-root', toId: 'mm-l1', color: '#D97706', curved: true },
        { id: 'mmc-l2', fromId: 'mm-root', toId: 'mm-l2', color: '#EA580C', curved: true },
        { id: 'mmc-l3', fromId: 'mm-root', toId: 'mm-l3', color: '#E11D48', curved: true },
        { id: 'mmc-r1', fromId: 'mm-root', toId: 'mm-r1', color: '#DC2626', curved: true },
        { id: 'mmc-r2', fromId: 'mm-root', toId: 'mm-r2', color: '#DB2777', curved: true },
        { id: 'mmc-r3', fromId: 'mm-root', toId: 'mm-r3', color: '#7C3AED', curved: true },
      ],
      strokes: [],
    },
    {
      id: 'tpl-logic-chart',
      name: 'Logic Chart',
      description: 'Top-down flow — processes and decision trees.',
      framework: 'logic_chart',
      nodes: [
        { id: 'lc-root', kind: 'pill', x: 100, y: 225, width: 180, height: 52, text: 'Hiring Process', fillColor: '#4B4E6D', strokeColor: '#4B4E6D', textColor: '#FFFFFF', bold: true },
        { id: 'lc-1', kind: 'pill', x: 370, y: 80, width: 150, height: 44, text: 'Job Title', fillColor: '#FFFFFF', strokeColor: '#DC2626', bold: true },
        { id: 'lc-2', kind: 'pill', x: 370, y: 155, width: 150, height: 44, text: 'Screen', fillColor: '#FFFFFF', strokeColor: '#DB2777', bold: true },
        { id: 'lc-3', kind: 'pill', x: 370, y: 230, width: 150, height: 44, text: 'Interview', fillColor: '#FFFFFF', strokeColor: '#7C3AED', bold: true },
        { id: 'lc-3a', kind: 'pill', x: 580, y: 230, width: 120, height: 44, text: 'Panel', fillColor: '#F5F3FF', strokeColor: '#7C3AED' },
        { id: 'lc-4', kind: 'pill', x: 370, y: 305, width: 150, height: 44, text: 'Offer', fillColor: '#FFFFFF', strokeColor: '#E11D48', bold: true },
        { id: 'lc-5', kind: 'pill', x: 370, y: 380, width: 150, height: 44, text: 'Onboard', fillColor: '#FFFFFF', strokeColor: '#EA580C', bold: true },
      ],
      connectors: [
        { id: 'lcc-1', fromId: 'lc-root', toId: 'lc-1', color: '#DC2626', curved: true },
        { id: 'lcc-2', fromId: 'lc-root', toId: 'lc-2', color: '#DB2777', curved: true },
        { id: 'lcc-3', fromId: 'lc-root', toId: 'lc-3', color: '#7C3AED', curved: true },
        { id: 'lcc-3a', fromId: 'lc-3', toId: 'lc-3a', color: '#7C3AED', curved: true },
        { id: 'lcc-4', fromId: 'lc-root', toId: 'lc-4', color: '#E11D48', curved: true },
        { id: 'lcc-5', fromId: 'lc-root', toId: 'lc-5', color: '#EA580C', curved: true },
      ],
      strokes: [],
    },
    {
      id: 'tpl-org-chart',
      name: 'Org Chart',
      description: 'Hierarchy — team and role planning.',
      framework: 'org_chart',
      nodes: [
        { id: 'oc-root', kind: 'rectangle', x: 370, y: 80, width: 180, height: 56, text: 'Marketing Team', fillColor: '#4B4E6D', strokeColor: '#4B4E6D', textColor: '#FFFFFF', bold: true },
        { id: 'oc-1', kind: 'rectangle', x: 80, y: 210, width: 130, height: 46, text: 'Lead', fillColor: '#FFFFFF', strokeColor: '#DC2626', bold: true },
        { id: 'oc-2', kind: 'rectangle', x: 235, y: 210, width: 130, height: 46, text: 'Content', fillColor: '#FFFFFF', strokeColor: '#DB2777', bold: true },
        { id: 'oc-3', kind: 'rectangle', x: 390, y: 210, width: 130, height: 46, text: 'Design', fillColor: '#FFFFFF', strokeColor: '#7C3AED', bold: true },
        { id: 'oc-3a', kind: 'rectangle', x: 395, y: 300, width: 120, height: 40, text: 'UI Design', fillColor: '#EDE9FE', strokeColor: '#8B5CF6' },
        { id: 'oc-4', kind: 'rectangle', x: 545, y: 210, width: 130, height: 46, text: 'SEO', fillColor: '#FFFFFF', strokeColor: '#E11D48', bold: true },
        { id: 'oc-5', kind: 'rectangle', x: 700, y: 210, width: 130, height: 46, text: 'Paid', fillColor: '#FFFFFF', strokeColor: '#EA580C', bold: true },
      ],
      connectors: [
        { id: 'occ-1', fromId: 'oc-root', toId: 'oc-1', color: '#DC2626' },
        { id: 'occ-2', fromId: 'oc-root', toId: 'oc-2', color: '#DB2777' },
        { id: 'occ-3', fromId: 'oc-root', toId: 'oc-3', color: '#7C3AED' },
        { id: 'occ-3a', fromId: 'oc-3', toId: 'oc-3a', color: '#8B5CF6' },
        { id: 'occ-4', fromId: 'oc-root', toId: 'oc-4', color: '#E11D48' },
        { id: 'occ-5', fromId: 'oc-root', toId: 'oc-5', color: '#EA580C' },
      ],
      strokes: [],
    },
    {
      id: 'tpl-outline',
      name: 'Outline',
      description: 'Linear, indented — for writing and structured notes.',
      framework: 'outline',
      nodes: [
        {
          id: 'ol-1',
          kind: 'frame',
          x: 120,
          y: 80,
          width: 360,
          height: 440,
          title: 'Outline • Effective Time Management',
          text: '▾ Planning & Prioritization\n   • Set SMART Goals\n   • Eisenhower Matrix\n\n▾ Execution & Focus\n   • Pomodoro Technique\n   • Deep Work Blocks\n\n▾ Organization & Tools\n   • Calendars & Planners\n   • Digital Encrypted Vaults\n\n▾ Review & Adapt\n   • Daily/Weekly Routine\n   • Identify Time Wasters',
          fillColor: '#FFFFFF',
          strokeColor: '#CBD5E1',
        },
      ],
      connectors: [],
      strokes: [],
    },
    {
      id: 'tpl-diagram-arch',
      name: 'Diagram Maker',
      description: 'System architecture & infrastructure blocks with labeled data-flow connectors.',
      framework: 'diagram',
      nodes: [
        { id: 'dg-1', kind: 'rectangle', x: 110, y: 220, width: 185, height: 84, text: 'Browser Client\n(WebCrypto AES-GCM)', fillColor: '#FFFFFF', strokeColor: '#111111', bold: true },
        { id: 'dg-2', kind: 'parallelogram', x: 390, y: 220, width: 205, height: 84, text: 'ML-KEM-768\nPQC Envelope', fillColor: '#ECFDF5', strokeColor: '#10B981', bold: true },
        { id: 'dg-3', kind: 'cylinder', x: 700, y: 120, width: 185, height: 96, text: 'Encrypted KV\nCiphertext Store', fillColor: '#EFF6FF', strokeColor: '#3B82F6', bold: true },
        { id: 'dg-4', kind: 'cylinder', x: 700, y: 310, width: 185, height: 96, text: 'GF(2^8) Shamir\n2-of-3 Shards', fillColor: '#F5F3FF', strokeColor: '#8B5CF6', bold: true },
      ],
      connectors: [
        { id: 'dgc-1', fromId: 'dg-1', toId: 'dg-2', label: 'Seal', color: '#111111' },
        { id: 'dgc-2', fromId: 'dg-2', toId: 'dg-3', label: 'PUT /api/canvas', color: '#2563EB' },
        { id: 'dgc-3', fromId: 'dg-2', toId: 'dg-4', label: 'Key Split', color: '#7C3AED', style: 'dashed' },
      ],
      strokes: [],
    },
    {
      id: 'tpl-sticky-retro',
      name: 'Sticky Notes Brainstorm',
      description: 'Color-coded sticky note cluster with emoji voting reactions for team retros.',
      framework: 'sticky',
      nodes: [
        { id: 'sn-1', kind: 'sticky', x: 110, y: 110, width: 210, height: 180, title: 'What went well', text: 'Zero-knowledge sync is super fast across devices.', fillColor: '#FEF08A', strokeColor: '#EAB308', reactions: [{ emoji: '👍', users: ['Owner'] }, { emoji: '🎉', users: ['Guest'] }] },
        { id: 'sn-2', kind: 'sticky', x: 350, y: 110, width: 210, height: 180, title: 'Ideas to explore', text: 'Add custom team templates & instant SVG export.', fillColor: '#BBF7D0', strokeColor: '#22C55E', reactions: [{ emoji: '💡', users: ['Owner'] }] },
        { id: 'sn-3', kind: 'sticky', x: 590, y: 110, width: 210, height: 180, title: 'Needs attention', text: 'Mobile touch panning & pinch-to-zoom polish.', fillColor: '#FBCFE8', strokeColor: '#EC4899', reactions: [{ emoji: '🔥', users: ['Owner'] }] },
        { id: 'sn-4', kind: 'sticky', x: 830, y: 110, width: 210, height: 180, title: 'Action items', text: 'Ship Stealth Canvas under Stealth Notes!', fillColor: '#BAE6FD', strokeColor: '#0EA5E9', reactions: [{ emoji: '✅', users: ['Owner'] }] },
      ],
      connectors: [],
      strokes: [],
    },
    {
      id: 'tpl-brainwriting-grid',
      name: 'Brainwriting 6-3-5',
      description: 'Structured silent brainwriting rounds with 3 idea columns per participant row.',
      framework: 'brainwriting',
      nodes: [
        { id: 'bw-h1', kind: 'frame', x: 80, y: 70, width: 250, height: 420, title: 'Round 1 • Core Ideas', text: 'Initial rapid concepts', fillColor: '#FAF5FF', strokeColor: '#C084FC' },
        { id: 'bw-h2', kind: 'frame', x: 360, y: 70, width: 250, height: 420, title: 'Round 2 • Build On', text: 'Expand & remix', fillColor: '#EFF6FF', strokeColor: '#93C5FD' },
        { id: 'bw-h3', kind: 'frame', x: 640, y: 70, width: 250, height: 420, title: 'Round 3 • Top Picks', text: 'Vote with reactions', fillColor: '#ECFDF5', strokeColor: '#6EE7B7' },
        { id: 'bw-c1', kind: 'sticky', x: 100, y: 145, width: 210, height: 130, title: 'Participant A', text: 'One-click encrypted PDF & PNG board export.', fillColor: '#FEF08A', strokeColor: '#EAB308', reactions: [{ emoji: '💡', users: ['Owner'] }] },
        { id: 'bw-c2', kind: 'sticky', x: 380, y: 145, width: 210, height: 130, title: 'Participant B', text: 'Add live cursor presence for guests!', fillColor: '#BAE6FD', strokeColor: '#0EA5E9', reactions: [{ emoji: '🔥', users: ['Owner'] }] },
        { id: 'bw-c3', kind: 'sticky', x: 660, y: 145, width: 210, height: 130, title: 'Final Pick', text: 'Ship both live cursors + PDF export together.', fillColor: '#BBF7D0', strokeColor: '#22C55E', reactions: [{ emoji: '✅', users: ['Owner'] }] },
      ],
      connectors: [
        { id: 'bwc-1', fromId: 'bw-c1', toId: 'bw-c2', color: '#64748B', style: 'dashed' },
        { id: 'bwc-2', fromId: 'bw-c2', toId: 'bw-c3', color: '#10B981' },
      ],
      strokes: [],
    },
    {
      id: 'tpl-project-tracker',
      name: 'Project Tracker',
      description: 'Track deliverables, owners, due dates, and priority status across workstreams.',
      framework: 'tracker',
      nodes: [
        { id: 'pt-c1', kind: 'kanban_column', x: 80, y: 80, width: 270, height: 430, title: 'High Priority', text: 'Due this week', fillColor: '#FEF2F2', strokeColor: '#FCA5A5' },
        { id: 'pt-c2', kind: 'kanban_column', x: 380, y: 80, width: 270, height: 430, title: 'Scheduled', text: 'Next milestone', fillColor: '#EFF6FF', strokeColor: '#93C5FD' },
        { id: 'pt-c3', kind: 'kanban_column', x: 680, y: 80, width: 270, height: 430, title: 'Completed', text: 'Verified & closed', fillColor: '#ECFDF5', strokeColor: '#6EE7B7' },
        { id: 'pt-t1', kind: 'kanban_card', x: 100, y: 155, width: 230, height: 110, title: 'Security Audit Sign-off', text: 'Owner: Alice • Due: Friday', tag: 'P0', fillColor: '#FFFFFF', strokeColor: '#FCA5A5' },
        { id: 'pt-t2', kind: 'kanban_card', x: 400, y: 155, width: 230, height: 110, title: 'Guest Mode QA Pass', text: 'Owner: Bob • Due: Next Tue', tag: 'P1', fillColor: '#FFFFFF', strokeColor: '#93C5FD' },
        { id: 'pt-t3', kind: 'kanban_card', x: 700, y: 155, width: 230, height: 110, title: 'PQC Envelope Spec', text: 'Owner: Alice • Shipped', tag: 'Done', fillColor: '#FFFFFF', strokeColor: '#6EE7B7' },
      ],
      connectors: [],
      strokes: [],
    },
    // ==================== M&A (3) ====================
    {
      id: 'tpl-ma-diligence',
      name: 'M&A Due Diligence Kanban',
      description: 'Track Financial, Legal, IP & Tech diligence workstreams during acquisition.',
      framework: 'kanban',
      industry: 'M&A',
      nodes: [
        { id: 'ma-c1', kind: 'kanban_column', x: 80, y: 80, width: 260, height: 420, title: 'Data Room Intake', text: 'VDR documents requested', fillColor: '#F8FAFC', strokeColor: '#CBD5E1' },
        { id: 'ma-c2', kind: 'kanban_column', x: 370, y: 80, width: 260, height: 420, title: 'Red Flag Review', text: 'Counsel & CPA audit', fillColor: '#FEF2F2', strokeColor: '#FCA5A5' },
        { id: 'ma-c3', kind: 'kanban_column', x: 660, y: 80, width: 260, height: 420, title: 'Cleared for Close', text: 'IC sign-off complete', fillColor: '#ECFDF5', strokeColor: '#6EE7B7' },
        { id: 'ma-k1', kind: 'kanban_card', x: 100, y: 155, width: 220, height: 100, title: 'Quality of Earnings', text: '3-year EBITDA normalization', tag: 'Finance', fillColor: '#FFFFFF', strokeColor: '#CBD5E1' },
        { id: 'ma-k2', kind: 'kanban_card', x: 390, y: 155, width: 220, height: 100, title: 'IP Chain of Title', text: 'Verify open-source & patent assignments', tag: 'Legal', fillColor: '#FFFFFF', strokeColor: '#FCA5A5' },
        { id: 'ma-k3', kind: 'kanban_card', x: 680, y: 155, width: 220, height: 100, title: 'HSR Antitrust Filing', text: 'Waiting period expired', tag: 'Cleared', fillColor: '#FFFFFF', strokeColor: '#6EE7B7' },
      ],
      connectors: [],
      strokes: [],
    },
    {
      id: 'tpl-ma-deal-roadmap',
      name: 'Deal Closing & Integration Roadmap',
      description: 'LOI to Day-100 post-merger integration milestones across Q1–Q4.',
      framework: 'roadmap',
      industry: 'M&A',
      nodes: [
        { id: 'mar-1', kind: 'frame', x: 80, y: 80, width: 250, height: 360, title: 'Phase 1 • LOI & Exclusivity', text: 'Valuation & term sheet', fillColor: '#F8FAFC', strokeColor: '#CBD5E1' },
        { id: 'mar-2', kind: 'frame', x: 350, y: 80, width: 250, height: 360, title: 'Phase 2 • Definitive SPA', text: 'Reps, warranties & escrow', fillColor: '#EFF6FF', strokeColor: '#93C5FD' },
        { id: 'mar-3', kind: 'frame', x: 620, y: 80, width: 250, height: 360, title: 'Phase 3 • Day-100 PMI', text: 'Synergies & systems cutover', fillColor: '#ECFDF5', strokeColor: '#6EE7B7' },
        { id: 'mar-b1', kind: 'roadmap_bar', x: 100, y: 160, width: 210, height: 70, title: 'Signed LOI ($48M EV)', text: 'Complete', tag: 'Done', fillColor: '#10B981', strokeColor: '#059669', textColor: '#FFFFFF' },
        { id: 'mar-b2', kind: 'roadmap_bar', x: 370, y: 200, width: 210, height: 70, title: 'SPA Markup & Disclosure', text: 'In Review', tag: 'Active', fillColor: '#3B82F6', strokeColor: '#2563EB', textColor: '#FFFFFF' },
        { id: 'mar-b3', kind: 'roadmap_bar', x: 640, y: 240, width: 210, height: 70, title: 'ERP & Payroll Cutover', text: 'Scheduled', tag: 'Planned', fillColor: '#1E293B', strokeColor: '#0F172A', textColor: '#FFFFFF' },
      ],
      connectors: [
        { id: 'marc-1', fromId: 'mar-b1', toId: 'mar-b2', color: '#64748B', style: 'dashed' },
        { id: 'marc-2', fromId: 'mar-b2', toId: 'mar-b3', color: '#64748B', style: 'dashed' },
      ],
      strokes: [],
    },
    {
      id: 'tpl-ma-synergy-mindmap',
      name: 'M&A Synergy & Risk Mind Map',
      description: 'Map revenue synergies, cost savings, and cultural integration risks.',
      framework: 'mindmap',
      industry: 'M&A',
      nodes: [
        { id: 'mam-root', kind: 'pill', x: 360, y: 210, width: 190, height: 54, text: 'AcqCo Synergy Map', fillColor: '#4B4E6D', strokeColor: '#4B4E6D', textColor: '#FFFFFF', bold: true },
        { id: 'mam-1', kind: 'pill', x: 100, y: 120, width: 160, height: 44, text: 'Cross-Sell Pipeline', fillColor: '#FFFFFF', strokeColor: '#10B981', bold: true },
        { id: 'mam-2', kind: 'pill', x: 100, y: 300, width: 160, height: 44, text: 'Cloud Infra Savings', fillColor: '#FFFFFF', strokeColor: '#3B82F6', bold: true },
        { id: 'mam-3', kind: 'pill', x: 640, y: 120, width: 160, height: 44, text: 'Key Talent Retention', fillColor: '#FFFFFF', strokeColor: '#F59E0B', bold: true },
        { id: 'mam-4', kind: 'pill', x: 640, y: 300, width: 160, height: 44, text: 'Customer Churn Risk', fillColor: '#FFFFFF', strokeColor: '#EF4444', bold: true },
      ],
      connectors: [
        { id: 'mamc-1', fromId: 'mam-root', toId: 'mam-1', color: '#10B981', curved: true },
        { id: 'mamc-2', fromId: 'mam-root', toId: 'mam-2', color: '#3B82F6', curved: true },
        { id: 'mamc-3', fromId: 'mam-root', toId: 'mam-3', color: '#F59E0B', curved: true },
        { id: 'mamc-4', fromId: 'mam-root', toId: 'mam-4', color: '#EF4444', curved: true },
      ],
      strokes: [],
    },
    // ==================== LAW & LEGAL (3) ====================
    {
      id: 'tpl-law-litigation',
      name: 'Litigation Case Strategy',
      description: 'Organize pleadings, discovery exhibits, witness depositions, and motions.',
      framework: 'kanban',
      industry: 'Law',
      nodes: [
        { id: 'lw-c1', kind: 'kanban_column', x: 80, y: 80, width: 260, height: 420, title: 'Pleadings & Motions', text: 'Court filings', fillColor: '#F8FAFC', strokeColor: '#CBD5E1' },
        { id: 'lw-c2', kind: 'kanban_column', x: 370, y: 80, width: 260, height: 420, title: 'Discovery & Exhibits', text: 'Bates-stamped evidence', fillColor: '#EFF6FF', strokeColor: '#93C5FD' },
        { id: 'lw-c3', kind: 'kanban_column', x: 660, y: 80, width: 260, height: 420, title: 'Trial Readiness', text: 'Witness prep & briefs', fillColor: '#ECFDF5', strokeColor: '#6EE7B7' },
        { id: 'lw-k1', kind: 'kanban_card', x: 100, y: 155, width: 220, height: 100, title: 'Motion for Summary Judgment', text: 'Rule 56 brief due Oct 14', tag: 'Urgent', fillColor: '#FFFFFF', strokeColor: '#FCA5A5' },
        { id: 'lw-k2', kind: 'kanban_card', x: 390, y: 155, width: 220, height: 100, title: 'Exhibit B-104 Contract', text: 'Privilege log verified', tag: 'Evidence', fillColor: '#FFFFFF', strokeColor: '#93C5FD' },
        { id: 'lw-k3', kind: 'kanban_card', x: 680, y: 155, width: 220, height: 100, title: 'Expert Witness Outline', text: 'Damages calculation model', tag: 'Ready', fillColor: '#FFFFFF', strokeColor: '#6EE7B7' },
      ],
      connectors: [],
      strokes: [],
    },
    {
      id: 'tpl-law-contract-flow',
      name: 'Contract Escalation Flowchart',
      description: 'Decision tree for NDA/MSA redlines, indemnity caps, and GC sign-off.',
      framework: 'flowchart',
      industry: 'Law',
      nodes: [
        { id: 'lcf-1', kind: 'pill', x: 340, y: 70, width: 210, height: 60, text: 'Counterparty Redline', fillColor: '#ECFDF5', strokeColor: '#10B981', bold: true },
        { id: 'lcf-2', kind: 'diamond', x: 350, y: 175, width: 190, height: 100, text: 'Liability Cap Changed?', fillColor: '#FEF9C3', strokeColor: '#EAB308', bold: true },
        { id: 'lcf-3', kind: 'rectangle', x: 100, y: 320, width: 210, height: 74, text: 'Escalate to General Counsel', fillColor: '#FEF2F2', strokeColor: '#EF4444' },
        { id: 'lcf-4', kind: 'rectangle', x: 580, y: 320, width: 210, height: 74, text: 'Approve via Playbook', fillColor: '#EFF6FF', strokeColor: '#3B82F6' },
      ],
      connectors: [
        { id: 'lcfc-1', fromId: 'lcf-1', toId: 'lcf-2', color: '#334155' },
        { id: 'lcfc-2', fromId: 'lcf-2', toId: 'lcf-3', label: 'Yes', color: '#EF4444' },
        { id: 'lcfc-3', fromId: 'lcf-2', toId: 'lcf-4', label: 'No', color: '#3B82F6' },
      ],
      strokes: [],
    },
    {
      id: 'tpl-law-governance',
      name: 'Corporate Entity & Holding Org Chart',
      description: 'Visualize parent HoldCo, IP subsidiaries, and regional operating entities.',
      framework: 'org_chart',
      industry: 'Law',
      nodes: [
        { id: 'lg-root', kind: 'rectangle', x: 350, y: 80, width: 200, height: 56, text: 'Sovereign HoldCo Ltd.', fillColor: '#4B4E6D', strokeColor: '#4B4E6D', textColor: '#FFFFFF', bold: true },
        { id: 'lg-1', kind: 'rectangle', x: 120, y: 210, width: 170, height: 50, text: 'US OpCo Inc. (DE)', fillColor: '#FFFFFF', strokeColor: '#3B82F6', bold: true },
        { id: 'lg-2', kind: 'rectangle', x: 365, y: 210, width: 170, height: 50, text: 'Swiss IP Holdings AG', fillColor: '#FFFFFF', strokeColor: '#10B981', bold: true },
        { id: 'lg-3', kind: 'rectangle', x: 610, y: 210, width: 170, height: 50, text: 'EU GmbH (Berlin)', fillColor: '#FFFFFF', strokeColor: '#8B5CF6', bold: true },
      ],
      connectors: [
        { id: 'lgc-1', fromId: 'lg-root', toId: 'lg-1', color: '#3B82F6' },
        { id: 'lgc-2', fromId: 'lg-root', toId: 'lg-2', color: '#10B981' },
        { id: 'lgc-3', fromId: 'lg-root', toId: 'lg-3', color: '#8B5CF6' },
      ],
      strokes: [],
    },
    // ==================== WEALTH & FINANCE (3) ====================
    {
      id: 'tpl-wealth-allocation',
      name: 'Family Office Asset Allocation',
      description: 'Map public equities, private credit, real assets, and liquidity reserves.',
      framework: 'mindmap',
      industry: 'Wealth',
      nodes: [
        { id: 'wa-root', kind: 'pill', x: 360, y: 210, width: 190, height: 54, text: 'Portfolio ($120M)', fillColor: '#4B4E6D', strokeColor: '#4B4E6D', textColor: '#FFFFFF', bold: true },
        { id: 'wa-1', kind: 'pill', x: 90, y: 120, width: 165, height: 44, text: 'Public Equities (40%)', fillColor: '#FFFFFF', strokeColor: '#10B981', bold: true },
        { id: 'wa-2', kind: 'pill', x: 90, y: 300, width: 165, height: 44, text: 'Private Credit (20%)', fillColor: '#FFFFFF', strokeColor: '#3B82F6', bold: true },
        { id: 'wa-3', kind: 'pill', x: 640, y: 120, width: 165, height: 44, text: 'Real Assets (25%)', fillColor: '#FFFFFF', strokeColor: '#F59E0B', bold: true },
        { id: 'wa-4', kind: 'pill', x: 640, y: 300, width: 165, height: 44, text: 'T-Bills & Cash (15%)', fillColor: '#FFFFFF', strokeColor: '#8B5CF6', bold: true },
      ],
      connectors: [
        { id: 'wac-1', fromId: 'wa-root', toId: 'wa-1', color: '#10B981', curved: true },
        { id: 'wac-2', fromId: 'wa-root', toId: 'wa-2', color: '#3B82F6', curved: true },
        { id: 'wac-3', fromId: 'wa-root', toId: 'wa-3', color: '#F59E0B', curved: true },
        { id: 'wac-4', fromId: 'wa-root', toId: 'wa-4', color: '#8B5CF6', curved: true },
      ],
      strokes: [],
    },
    {
      id: 'tpl-wealth-estate',
      name: 'Estate & Trust Tax Flowchart',
      description: 'Model grantor trusts, philanthropic DAFs, and generational wealth transfer.',
      framework: 'flowchart',
      industry: 'Wealth',
      nodes: [
        { id: 'we-1', kind: 'pill', x: 340, y: 70, width: 200, height: 58, text: 'Principal Liquidity Event', fillColor: '#ECFDF5', strokeColor: '#10B981', bold: true },
        { id: 'we-2', kind: 'diamond', x: 350, y: 175, width: 180, height: 95, text: 'QSBS Eligible?', fillColor: '#FEF9C3', strokeColor: '#EAB308', bold: true },
        { id: 'we-3', kind: 'rectangle', x: 100, y: 310, width: 200, height: 70, text: 'Non-Grantor Trust Stack', fillColor: '#EFF6FF', strokeColor: '#3B82F6' },
        { id: 'we-4', kind: 'rectangle', x: 580, y: 310, width: 200, height: 70, text: 'GRAT + Donor Advised Fund', fillColor: '#F5F3FF', strokeColor: '#8B5CF6' },
      ],
      connectors: [
        { id: 'wec-1', fromId: 'we-1', toId: 'we-2', color: '#334155' },
        { id: 'wec-2', fromId: 'we-2', toId: 'we-3', label: 'Yes', color: '#3B82F6' },
        { id: 'wec-3', fromId: 'we-2', toId: 'we-4', label: 'No', color: '#8B5CF6' },
      ],
      strokes: [],
    },
    {
      id: 'tpl-wealth-rebalance',
      name: 'Quarterly Wealth Review Tracker',
      description: 'Track tax-loss harvesting, K-1 filings, and manager fee audits.',
      framework: 'tracker',
      industry: 'Wealth',
      nodes: [
        { id: 'wr-c1', kind: 'kanban_column', x: 80, y: 80, width: 260, height: 400, title: 'Tax & Compliance', text: 'CPA deliverables', fillColor: '#FEF2F2', strokeColor: '#FCA5A5' },
        { id: 'wr-c2', kind: 'kanban_column', x: 370, y: 80, width: 260, height: 400, title: 'Rebalancing', text: 'Target drift > 3%', fillColor: '#EFF6FF', strokeColor: '#93C5FD' },
        { id: 'wr-c3', kind: 'kanban_column', x: 660, y: 80, width: 260, height: 400, title: 'Completed', text: 'Signed off', fillColor: '#ECFDF5', strokeColor: '#6EE7B7' },
        { id: 'wr-t1', kind: 'kanban_card', x: 100, y: 155, width: 220, height: 100, title: 'Schedule K-1 Collection', text: '14/16 funds received', tag: 'Tax', fillColor: '#FFFFFF', strokeColor: '#FCA5A5' },
        { id: 'wr-t2', kind: 'kanban_card', x: 390, y: 155, width: 220, height: 100, title: 'Trim Tech Overweight', text: 'Rotate $2.4M to Munis', tag: 'Action', fillColor: '#FFFFFF', strokeColor: '#93C5FD' },
        { id: 'wr-t3', kind: 'kanban_card', x: 680, y: 155, width: 220, height: 100, title: 'Custodian Fee Audit', text: 'Saved 12 bps annually', tag: 'Done', fillColor: '#FFFFFF', strokeColor: '#6EE7B7' },
      ],
      connectors: [],
      strokes: [],
    },
    // ==================== REAL ESTATE (3) ====================
    {
      id: 'tpl-re-acquisition',
      name: 'Property Acquisition Pipeline',
      description: 'Manage deal sourcing, underwriting, inspection, and escrow closing.',
      framework: 'kanban',
      industry: 'Real Estate',
      nodes: [
        { id: 're-c1', kind: 'kanban_column', x: 80, y: 80, width: 260, height: 410, title: 'Underwriting', text: 'Cap rate & NOI', fillColor: '#F8FAFC', strokeColor: '#CBD5E1' },
        { id: 're-c2', kind: 'kanban_column', x: 370, y: 80, width: 260, height: 410, title: 'Inspection & Debt', text: 'Phase I ESA & lender', fillColor: '#FEFCE8', strokeColor: '#FDE047' },
        { id: 're-c3', kind: 'kanban_column', x: 660, y: 80, width: 260, height: 410, title: 'Closed & Stabilized', text: 'Asset management', fillColor: '#ECFDF5', strokeColor: '#6EE7B7' },
        { id: 're-k1', kind: 'kanban_card', x: 100, y: 155, width: 220, height: 100, title: 'Oakridge Industrial Park', text: '6.8% Cap • 94% Occupied', tag: 'Industrial', fillColor: '#FFFFFF', strokeColor: '#CBD5E1' },
        { id: 're-k2', kind: 'kanban_card', x: 390, y: 155, width: 220, height: 100, title: 'Harborview Multifamily', text: 'Appraisal & title commitment', tag: 'Escrow', fillColor: '#FFFFFF', strokeColor: '#FDE047' },
        { id: 're-k3', kind: 'kanban_card', x: 680, y: 155, width: 220, height: 100, title: 'Midtown Medical Plaza', text: 'NNN leases renewed', tag: 'Yield', fillColor: '#FFFFFF', strokeColor: '#6EE7B7' },
      ],
      connectors: [],
      strokes: [],
    },
    {
      id: 'tpl-re-permitting',
      name: 'Zoning & Permitting Flowchart',
      description: 'Navigate municipal zoning, environmental review, and building permits.',
      framework: 'flowchart',
      industry: 'Real Estate',
      nodes: [
        { id: 'rep-1', kind: 'pill', x: 340, y: 70, width: 200, height: 58, text: 'Site Feasibility Study', fillColor: '#ECFDF5', strokeColor: '#10B981', bold: true },
        { id: 'rep-2', kind: 'diamond', x: 350, y: 175, width: 180, height: 95, text: 'By-Right Zoning?', fillColor: '#FEF9C3', strokeColor: '#EAB308', bold: true },
        { id: 'rep-3', kind: 'rectangle', x: 100, y: 310, width: 200, height: 70, text: 'Apply for Variance / CUP', fillColor: '#FEF2F2', strokeColor: '#EF4444' },
        { id: 'rep-4', kind: 'rectangle', x: 580, y: 310, width: 200, height: 70, text: 'Submit Building Permit', fillColor: '#EFF6FF', strokeColor: '#3B82F6' },
      ],
      connectors: [
        { id: 'repc-1', fromId: 'rep-1', toId: 'rep-2', color: '#334155' },
        { id: 'repc-2', fromId: 'rep-2', toId: 'rep-3', label: 'No', color: '#EF4444' },
        { id: 'repc-3', fromId: 'rep-2', toId: 'rep-4', label: 'Yes', color: '#3B82F6' },
      ],
      strokes: [],
    },
    {
      id: 'tpl-re-development',
      name: 'Development Construction Roadmap',
      description: 'Track land close, site prep, vertical build, and lease-up quarters.',
      framework: 'roadmap',
      industry: 'Real Estate',
      nodes: [
        { id: 'red-1', kind: 'frame', x: 80, y: 80, width: 250, height: 350, title: 'Q1 • Land & Entitlements', text: 'Close & grading', fillColor: '#F8FAFC', strokeColor: '#CBD5E1' },
        { id: 'red-2', kind: 'frame', x: 350, y: 80, width: 250, height: 350, title: 'Q2–Q3 • Vertical Build', text: 'Core, shell & MEP', fillColor: '#EFF6FF', strokeColor: '#93C5FD' },
        { id: 'red-3', kind: 'frame', x: 620, y: 80, width: 250, height: 350, title: 'Q4 • CO & Lease-Up', text: 'Certificate of Occupancy', fillColor: '#ECFDF5', strokeColor: '#6EE7B7' },
        { id: 'red-b1', kind: 'roadmap_bar', x: 100, y: 160, width: 210, height: 68, title: 'Site Grading & Utilities', text: 'Complete', tag: 'Done', fillColor: '#10B981', strokeColor: '#059669', textColor: '#FFFFFF' },
        { id: 'red-b2', kind: 'roadmap_bar', x: 370, y: 200, width: 210, height: 68, title: 'Steel & Facade Package', text: 'Active', tag: 'On Track', fillColor: '#3B82F6', strokeColor: '#2563EB', textColor: '#FFFFFF' },
        { id: 'red-b3', kind: 'roadmap_bar', x: 640, y: 240, width: 210, height: 68, title: 'Anchor Tenant Move-In', text: 'Planned', tag: 'Target', fillColor: '#8B5CF6', strokeColor: '#7C3AED', textColor: '#FFFFFF' },
      ],
      connectors: [
        { id: 'redc-1', fromId: 'red-b1', toId: 'red-b2', color: '#64748B', style: 'dashed' },
        { id: 'redc-2', fromId: 'red-b2', toId: 'red-b3', color: '#64748B', style: 'dashed' },
      ],
      strokes: [],
    },
    // ==================== HR & PEOPLE (3) ====================
    {
      id: 'tpl-hr-hiring-logic',
      name: 'HR Hiring Pipeline Logic Chart',
      description: 'Standardize sourcing, screening, panel interviews, and offer approval.',
      framework: 'logic_chart',
      industry: 'HR',
      nodes: [
        { id: 'hr-root', kind: 'pill', x: 100, y: 210, width: 180, height: 52, text: 'Hiring Funnel', fillColor: '#4B4E6D', strokeColor: '#4B4E6D', textColor: '#FFFFFF', bold: true },
        { id: 'hr-1', kind: 'pill', x: 360, y: 90, width: 160, height: 44, text: 'Recruiter Screen', fillColor: '#FFFFFF', strokeColor: '#3B82F6', bold: true },
        { id: 'hr-2', kind: 'pill', x: 360, y: 170, width: 160, height: 44, text: 'Technical / Case', fillColor: '#FFFFFF', strokeColor: '#8B5CF6', bold: true },
        { id: 'hr-3', kind: 'pill', x: 360, y: 250, width: 160, height: 44, text: 'Executive Panel', fillColor: '#FFFFFF', strokeColor: '#EC4899', bold: true },
        { id: 'hr-4', kind: 'pill', x: 360, y: 330, width: 160, height: 44, text: 'Offer & Background', fillColor: '#FFFFFF', strokeColor: '#10B981', bold: true },
      ],
      connectors: [
        { id: 'hrc-1', fromId: 'hr-root', toId: 'hr-1', color: '#3B82F6', curved: true },
        { id: 'hrc-2', fromId: 'hr-root', toId: 'hr-2', color: '#8B5CF6', curved: true },
        { id: 'hrc-3', fromId: 'hr-root', toId: 'hr-3', color: '#EC4899', curved: true },
        { id: 'hrc-4', fromId: 'hr-root', toId: 'hr-4', color: '#10B981', curved: true },
      ],
      strokes: [],
    },
    {
      id: 'tpl-hr-onboarding',
      name: '30-60-90 Day Onboarding Roadmap',
      description: 'Guide new hires through security setup, team shadowing, and first delivery.',
      framework: 'roadmap',
      industry: 'HR',
      nodes: [
        { id: 'ho-1', kind: 'frame', x: 80, y: 80, width: 250, height: 350, title: 'Days 1–30 • Foundation', text: 'Tools, PQC keys & culture', fillColor: '#F8FAFC', strokeColor: '#CBD5E1' },
        { id: 'ho-2', kind: 'frame', x: 350, y: 80, width: 250, height: 350, title: 'Days 31–60 • Contribution', text: 'Own sprint deliverables', fillColor: '#EFF6FF', strokeColor: '#93C5FD' },
        { id: 'ho-3', kind: 'frame', x: 620, y: 80, width: 250, height: 350, title: 'Days 61–90 • Ownership', text: 'Lead cross-team projects', fillColor: '#ECFDF5', strokeColor: '#6EE7B7' },
        { id: 'ho-b1', kind: 'roadmap_bar', x: 100, y: 160, width: 210, height: 68, title: 'Hardware & Vault Provisioning', text: 'Week 1', tag: 'Day 5', fillColor: '#10B981', strokeColor: '#059669', textColor: '#FFFFFF' },
        { id: 'ho-b2', kind: 'roadmap_bar', x: 370, y: 200, width: 210, height: 68, title: 'First Shipped Milestone', text: 'Month 2', tag: 'Goal', fillColor: '#3B82F6', strokeColor: '#2563EB', textColor: '#FFFFFF' },
        { id: 'ho-b3', kind: 'roadmap_bar', x: 640, y: 240, width: 210, height: 68, title: '90-Day Impact Review', text: 'Month 3', tag: 'Review', fillColor: '#8B5CF6', strokeColor: '#7C3AED', textColor: '#FFFFFF' },
      ],
      connectors: [
        { id: 'hoc-1', fromId: 'ho-b1', toId: 'ho-b2', color: '#64748B', style: 'dashed' },
        { id: 'hoc-2', fromId: 'ho-b2', toId: 'ho-b3', color: '#64748B', style: 'dashed' },
      ],
      strokes: [],
    },
    {
      id: 'tpl-hr-org-chart',
      name: 'Department Org & Headcount Chart',
      description: 'Plan reporting lines, open requisitions, and team leads.',
      framework: 'org_chart',
      industry: 'HR',
      nodes: [
        { id: 'hoc-root', kind: 'rectangle', x: 350, y: 80, width: 190, height: 54, text: 'VP of People & Ops', fillColor: '#4B4E6D', strokeColor: '#4B4E6D', textColor: '#FFFFFF', bold: true },
        { id: 'hoc-1', kind: 'rectangle', x: 110, y: 210, width: 160, height: 48, text: 'Talent Acquisition', fillColor: '#FFFFFF', strokeColor: '#3B82F6', bold: true },
        { id: 'hoc-2', kind: 'rectangle', x: 365, y: 210, width: 160, height: 48, text: 'Total Rewards', fillColor: '#FFFFFF', strokeColor: '#10B981', bold: true },
        { id: 'hoc-3', kind: 'rectangle', x: 620, y: 210, width: 160, height: 48, text: 'HRBP & Culture', fillColor: '#FFFFFF', strokeColor: '#8B5CF6', bold: true },
      ],
      connectors: [
        { id: 'hocc-1', fromId: 'hoc-root', toId: 'hoc-1', color: '#3B82F6' },
        { id: 'hocc-2', fromId: 'hoc-root', toId: 'hoc-2', color: '#10B981' },
        { id: 'hocc-3', fromId: 'hoc-root', toId: 'hoc-3', color: '#8B5CF6' },
      ],
      strokes: [],
    },
    // ==================== JOURNALISM & MEDIA (3) ====================
    {
      id: 'tpl-journo-investigation',
      name: 'Investigative Source & Evidence Map',
      description: 'Connect whistleblowers, FOIA records, shell entities, and corroboration.',
      framework: 'mindmap',
      industry: 'Journalism',
      nodes: [
        { id: 'jn-root', kind: 'pill', x: 360, y: 210, width: 190, height: 54, text: 'Investigation Core', fillColor: '#4B4E6D', strokeColor: '#4B4E6D', textColor: '#FFFFFF', bold: true },
        { id: 'jn-1', kind: 'pill', x: 90, y: 120, width: 165, height: 44, text: 'FOIA / Court Filings', fillColor: '#FFFFFF', strokeColor: '#3B82F6', bold: true },
        { id: 'jn-2', kind: 'pill', x: 90, y: 300, width: 165, height: 44, text: 'Encrypted Source A', fillColor: '#FFFFFF', strokeColor: '#10B981', bold: true },
        { id: 'jn-3', kind: 'pill', x: 640, y: 120, width: 165, height: 44, text: 'Corporate Registry', fillColor: '#FFFFFF', strokeColor: '#F59E0B', bold: true },
        { id: 'jn-4', kind: 'pill', x: 640, y: 300, width: 165, height: 44, text: 'Right-of-Reply Sent', fillColor: '#FFFFFF', strokeColor: '#EF4444', bold: true },
      ],
      connectors: [
        { id: 'jnc-1', fromId: 'jn-root', toId: 'jn-1', color: '#3B82F6', curved: true },
        { id: 'jnc-2', fromId: 'jn-root', toId: 'jn-2', color: '#10B981', curved: true },
        { id: 'jnc-3', fromId: 'jn-root', toId: 'jn-3', color: '#F59E0B', curved: true },
        { id: 'jnc-4', fromId: 'jn-root', toId: 'jn-4', color: '#EF4444', curved: true },
      ],
      strokes: [],
    },
    {
      id: 'tpl-journo-newsroom',
      name: 'Newsroom Editorial Desk Kanban',
      description: 'Track pitches, reporting, fact-checking, legal libel review, and publish.',
      framework: 'kanban',
      industry: 'Journalism',
      nodes: [
        { id: 'jd-c1', kind: 'kanban_column', x: 80, y: 80, width: 260, height: 410, title: 'Pitch & Reporting', text: 'Field interviews', fillColor: '#F8FAFC', strokeColor: '#CBD5E1' },
        { id: 'jd-c2', kind: 'kanban_column', x: 370, y: 80, width: 260, height: 410, title: 'Fact-Check & Legal', text: 'Pre-publication audit', fillColor: '#FEFCE8', strokeColor: '#FDE047' },
        { id: 'jd-c3', kind: 'kanban_column', x: 660, y: 80, width: 260, height: 410, title: 'Ready for Print', text: 'Copyedited & cleared', fillColor: '#ECFDF5', strokeColor: '#6EE7B7' },
        { id: 'jd-k1', kind: 'kanban_card', x: 100, y: 155, width: 220, height: 100, title: 'Supply Chain Expose', text: '3 independent sources', tag: 'Feature', fillColor: '#FFFFFF', strokeColor: '#CBD5E1' },
        { id: 'jd-k2', kind: 'kanban_card', x: 390, y: 155, width: 220, height: 100, title: 'Libel & Defamation Check', text: 'Counsel review in progress', tag: 'Legal', fillColor: '#FFFFFF', strokeColor: '#FDE047' },
        { id: 'jd-k3', kind: 'kanban_card', x: 680, y: 155, width: 220, height: 100, title: 'Sunday Front Page', text: 'Embargo lifts 06:00 UTC', tag: 'Embargo', fillColor: '#FFFFFF', strokeColor: '#6EE7B7' },
      ],
      connectors: [],
      strokes: [],
    },
    {
      id: 'tpl-journo-factcheck',
      name: 'Fact-Checking & Publication Flowchart',
      description: 'Verify primary documents, metadata integrity, and editorial sign-off.',
      framework: 'flowchart',
      industry: 'Journalism',
      nodes: [
        { id: 'jf-1', kind: 'pill', x: 340, y: 70, width: 200, height: 58, text: 'Draft Manuscript', fillColor: '#ECFDF5', strokeColor: '#10B981', bold: true },
        { id: 'jf-2', kind: 'diamond', x: 350, y: 175, width: 180, height: 95, text: '2+ Primary Sources?', fillColor: '#FEF9C3', strokeColor: '#EAB308', bold: true },
        { id: 'jf-3', kind: 'rectangle', x: 100, y: 310, width: 200, height: 70, text: 'Hold & Corroborate', fillColor: '#FEF2F2', strokeColor: '#EF4444' },
        { id: 'jf-4', kind: 'rectangle', x: 580, y: 310, width: 200, height: 70, text: 'Publish & Archive Hash', fillColor: '#EFF6FF', strokeColor: '#3B82F6' },
      ],
      connectors: [
        { id: 'jfc-1', fromId: 'jf-1', toId: 'jf-2', color: '#334155' },
        { id: 'jfc-2', fromId: 'jf-2', toId: 'jf-3', label: 'No', color: '#EF4444' },
        { id: 'jfc-3', fromId: 'jf-2', toId: 'jf-4', label: 'Yes', color: '#3B82F6' },
      ],
      strokes: [],
    },
    // ==================== STRATEGY, BUSINESS & PLANNING (14) ====================
    {
      id: 'tpl-swot-analysis',
      name: 'SWOT Analysis',
      description: 'Evaluate Strengths, Weaknesses, Opportunities, and Threats in a 2x2 matrix.',
      framework: 'sticky',
      industry: 'Core',
      nodes: [
        { id: 'sw-s', kind: 'frame', x: 80, y: 80, width: 320, height: 220, title: 'Strengths', text: '• Zero-knowledge PQC E2EE\n• All-in-one privacy suite\n• Fast client-side sync', fillColor: '#ECFDF5', strokeColor: '#10B981' },
        { id: 'sw-w', kind: 'frame', x: 420, y: 80, width: 320, height: 220, title: 'Weaknesses', text: '• Brand awareness in enterprise\n• Mobile offline parity', fillColor: '#FEF2F2', strokeColor: '#EF4444' },
        { id: 'sw-o', kind: 'frame', x: 80, y: 320, width: 320, height: 220, title: 'Opportunities', text: '• Regulated M&A, Law & Wealth\n• AI privacy concerns driving migration', fillColor: '#EFF6FF', strokeColor: '#3B82F6' },
        { id: 'sw-t', kind: 'frame', x: 420, y: 320, width: 320, height: 220, title: 'Threats', text: '• Incumbent suite bundling\n• Shifting compliance mandates', fillColor: '#FEFCE8', strokeColor: '#EAB308' },
      ],
      connectors: [],
      strokes: [],
    },
    {
      id: 'tpl-business-plan-canvas',
      name: 'Business Plan Canvas',
      description: '9-block Business Model Canvas covering Value Prop, Channels, Revenue & Costs.',
      framework: 'whiteboard',
      industry: 'Core',
      nodes: [
        { id: 'bp-1', kind: 'frame', x: 60, y: 80, width: 190, height: 320, title: 'Key Partners', text: '• Cloud KV & Edge\n• Security Auditors', fillColor: '#F8FAFC', strokeColor: '#CBD5E1' },
        { id: 'bp-2', kind: 'frame', x: 265, y: 80, width: 190, height: 155, title: 'Key Activities', text: '• PQC R&D\n• Enterprise Sales', fillColor: '#EFF6FF', strokeColor: '#93C5FD' },
        { id: 'bp-3', kind: 'frame', x: 265, y: 245, width: 190, height: 155, title: 'Key Resources', text: '• Cryptography IP\n• Engineering Team', fillColor: '#EFF6FF', strokeColor: '#93C5FD' },
        { id: 'bp-4', kind: 'frame', x: 470, y: 80, width: 210, height: 320, title: 'Value Propositions', text: '• Zero-Knowledge Collaboration\n• ML-KEM-768 + AES-256-GCM', fillColor: '#ECFDF5', strokeColor: '#10B981' },
        { id: 'bp-5', kind: 'frame', x: 695, y: 80, width: 190, height: 155, title: 'Customer Relations', text: '• Self-serve & Dedicated CSM', fillColor: '#FAF5FF', strokeColor: '#C084FC' },
        { id: 'bp-6', kind: 'frame', x: 695, y: 245, width: 190, height: 155, title: 'Channels', text: '• Product-Led Growth\n• Law/M&A Partners', fillColor: '#FAF5FF', strokeColor: '#C084FC' },
        { id: 'bp-7', kind: 'frame', x: 900, y: 80, width: 190, height: 320, title: 'Customer Segments', text: '• Law Firms & M&A\n• Family Offices & HR', fillColor: '#FEFCE8', strokeColor: '#EAB308' },
        { id: 'bp-8', kind: 'frame', x: 60, y: 415, width: 505, height: 120, title: 'Cost Structure', text: '• R&D Engineering, Zero-Knowledge Infra, Audits', fillColor: '#FEF2F2', strokeColor: '#FCA5A5' },
        { id: 'bp-9', kind: 'frame', x: 585, y: 415, width: 505, height: 120, title: 'Revenue Streams', text: '• Pro Seat Subscriptions, Enterprise Vault Tiers', fillColor: '#ECFDF5', strokeColor: '#6EE7B7' },
      ],
      connectors: [],
      strokes: [],
    },
    {
      id: 'tpl-okr-planning',
      name: 'OKR Planning',
      description: 'Align Objectives, measurable Key Results, and quarterly initiatives.',
      framework: 'tracker',
      industry: 'Core',
      nodes: [
        { id: 'okr-obj', kind: 'pill', x: 340, y: 70, width: 320, height: 58, text: 'Objective: Become #1 Sovereign Suite', fillColor: '#111111', strokeColor: '#111111', textColor: '#FFFFFF', bold: true },
        { id: 'okr-kr1', kind: 'kanban_card', x: 80, y: 185, width: 250, height: 120, title: 'KR1: 10,000 Active Workspaces', text: 'Current: 6,400 (64%)', tag: 'On Track', fillColor: '#ECFDF5', strokeColor: '#10B981' },
        { id: 'okr-kr2', kind: 'kanban_card', x: 375, y: 185, width: 250, height: 120, title: 'KR2: <50ms E2EE Sync Latency', text: 'Current: 42ms p95', tag: 'Achieved', fillColor: '#EFF6FF', strokeColor: '#3B82F6' },
        { id: 'okr-kr3', kind: 'kanban_card', x: 670, y: 185, width: 250, height: 120, title: 'KR3: 50 Enterprise M&A Orgs', text: 'Current: 31 signed (62%)', tag: 'In Progress', fillColor: '#FEFCE8', strokeColor: '#EAB308' },
      ],
      connectors: [
        { id: 'okrc-1', fromId: 'okr-obj', toId: 'okr-kr1', color: '#10B981' },
        { id: 'okrc-2', fromId: 'okr-obj', toId: 'okr-kr2', color: '#3B82F6' },
        { id: 'okrc-3', fromId: 'okr-obj', toId: 'okr-kr3', color: '#EAB308' },
      ],
      strokes: [],
    },
    {
      id: 'tpl-calendar-2026',
      name: 'Calendar 2026',
      description: 'Full-year 2026 12-month planning grid for launches, milestones & events.',
      framework: 'roadmap',
      industry: 'Core',
      nodes: [
        'Jan 2026', 'Feb 2026', 'Mar 2026', 'Apr 2026',
        'May 2026', 'Jun 2026', 'Jul 2026', 'Aug 2026',
        'Sep 2026', 'Oct 2026', 'Nov 2026', 'Dec 2026',
      ].map((m, idx) => ({
        id: `cal26-${idx + 1}`,
        kind: 'frame' as const,
        x: 60 + (idx % 4) * 240,
        y: 70 + Math.floor(idx / 4) * 170,
        width: 220,
        height: 150,
        title: m,
        text: idx === 0 ? 'Q1 Kickoff & OKRs' : idx === 10 ? 'Stealth Canvas Launch' : '• Add milestones...',
        fillColor: idx % 3 === 0 ? '#EFF6FF' : idx % 3 === 1 ? '#ECFDF5' : '#FAF8F5',
        strokeColor: idx % 3 === 0 ? '#93C5FD' : idx % 3 === 1 ? '#6EE7B7' : '#CBD5E1',
      })),
      connectors: [],
      strokes: [],
    },
    {
      id: 'tpl-pitch-deck-13',
      name: 'Pitch Deck Presentation (13 Slides)',
      description: 'Complete 13-slide investor deck storyboard from Title & Problem to Ask.',
      framework: 'outline',
      industry: 'Core',
      nodes: [
        '01. Title & Vision', '02. The Problem', '03. The Solution', '04. Why Now',
        '05. Market Size (TAM/SAM/SOM)', '06. Product Demo', '07. Traction & Metrics', '08. Business Model',
        '09. Go-To-Market', '10. Competition & Moat', '11. 3-Year Financials', '12. Founding Team',
        '13. The Ask & Use of Funds',
      ].map((slide, idx) => ({
        id: `pd13-${idx + 1}`,
        kind: 'frame' as const,
        x: 60 + (idx % 4) * 250,
        y: 70 + Math.floor(idx / 4) * 165,
        width: 230,
        height: 145,
        title: slide,
        text: 'Key takeaway & visual...',
        fillColor: idx === 0 || idx === 12 ? '#111111' : '#FFFFFF',
        strokeColor: idx === 0 || idx === 12 ? '#111111' : '#CBD5E1',
        textColor: idx === 0 || idx === 12 ? '#FFFFFF' : '#111111',
      })),
      connectors: [],
      strokes: [],
    },
    {
      id: 'tpl-business-proposal',
      name: 'Business Proposal',
      description: 'Client-ready proposal board: Executive Summary, Scope, Timeline & Pricing.',
      framework: 'outline',
      industry: 'Core',
      nodes: [
        { id: 'prp-1', kind: 'frame', x: 80, y: 80, width: 250, height: 200, title: '1. Executive Summary', text: 'Client goals & proposed encrypted architecture.', fillColor: '#F8FAFC', strokeColor: '#CBD5E1' },
        { id: 'prp-2', kind: 'frame', x: 350, y: 80, width: 250, height: 200, title: '2. Scope & Deliverables', text: '• Phase 1 Discovery\n• Phase 2 Rollout\n• Phase 3 Training', fillColor: '#EFF6FF', strokeColor: '#93C5FD' },
        { id: 'prp-3', kind: 'frame', x: 620, y: 80, width: 250, height: 200, title: '3. Timeline (8 Weeks)', text: 'Milestones & weekly sign-offs.', fillColor: '#FEFCE8', strokeColor: '#EAB308' },
        { id: 'prp-4', kind: 'frame', x: 80, y: 300, width: 390, height: 150, title: '4. Investment & Pricing', text: 'Fixed Milestone: $45,000 USD • Net 30', fillColor: '#ECFDF5', strokeColor: '#10B981' },
        { id: 'prp-5', kind: 'frame', x: 490, y: 300, width: 380, height: 150, title: '5. Terms & Next Steps', text: 'Execute via Stealth Sign QES.', fillColor: '#FAF5FF', strokeColor: '#8B5CF6' },
      ],
      connectors: [],
      strokes: [],
    },
    {
      id: 'tpl-fishbone-diagram',
      name: 'Fishbone Diagram (Ishikawa)',
      description: 'Root-cause analysis across People, Process, Technology & Environment.',
      framework: 'diagram',
      industry: 'Core',
      nodes: [
        { id: 'fb-head', kind: 'pill', x: 680, y: 210, width: 200, height: 64, text: 'Problem Statement', fillColor: '#EF4444', strokeColor: '#DC2626', textColor: '#FFFFFF', bold: true },
        { id: 'fb-1', kind: 'rectangle', x: 120, y: 80, width: 170, height: 56, text: 'People & Training', fillColor: '#EFF6FF', strokeColor: '#3B82F6', bold: true },
        { id: 'fb-2', kind: 'rectangle', x: 380, y: 80, width: 170, height: 56, text: 'Process & SOPs', fillColor: '#ECFDF5', strokeColor: '#10B981', bold: true },
        { id: 'fb-3', kind: 'rectangle', x: 120, y: 340, width: 170, height: 56, text: 'Technology & Infra', fillColor: '#FAF5FF', strokeColor: '#8B5CF6', bold: true },
        { id: 'fb-4', kind: 'rectangle', x: 380, y: 340, width: 170, height: 56, text: 'Measurement & QA', fillColor: '#FEFCE8', strokeColor: '#EAB308', bold: true },
      ],
      connectors: [
        { id: 'fbc-1', fromId: 'fb-1', toId: 'fb-head', color: '#3B82F6' },
        { id: 'fbc-2', fromId: 'fb-2', toId: 'fb-head', color: '#10B981' },
        { id: 'fbc-3', fromId: 'fb-3', toId: 'fb-head', color: '#8B5CF6' },
        { id: 'fbc-4', fromId: 'fb-4', toId: 'fb-head', color: '#EAB308' },
      ],
      strokes: [],
    },
    {
      id: 'tpl-pest-analysis',
      name: 'PEST Analysis',
      description: 'Macro-environmental scan: Political, Economic, Social & Technological.',
      framework: 'sticky',
      industry: 'Core',
      nodes: [
        { id: 'ps-p', kind: 'frame', x: 80, y: 80, width: 320, height: 210, title: 'Political', text: '• Data sovereignty laws (GDPR, HIPAA)\n• Post-quantum compliance mandates', fillColor: '#EFF6FF', strokeColor: '#3B82F6' },
        { id: 'ps-e', kind: 'frame', x: 420, y: 80, width: 320, height: 210, title: 'Economic', text: '• Enterprise SaaS consolidation\n• Cyber-insurance premium pressure', fillColor: '#ECFDF5', strokeColor: '#10B981' },
        { id: 'ps-s', kind: 'frame', x: 80, y: 310, width: 320, height: 210, title: 'Social', text: '• Remote-first collaboration\n• Zero-trust privacy expectations', fillColor: '#FAF5FF', strokeColor: '#8B5CF6' },
        { id: 'ps-t', kind: 'frame', x: 420, y: 310, width: 320, height: 210, title: 'Technological', text: '• NIST ML-KEM-768 adoption\n• WebCrypto & Edge KV speed', fillColor: '#FEFCE8', strokeColor: '#EAB308' },
      ],
      connectors: [],
      strokes: [],
    },
    {
      id: 'tpl-user-persona',
      name: 'User Persona System',
      description: 'Define target user demographics, core goals, frustrations, and channels.',
      framework: 'whiteboard',
      industry: 'Core',
      nodes: [
        { id: 'up-hdr', kind: 'pill', x: 80, y: 70, width: 340, height: 56, text: 'Persona: General Counsel / Partner', fillColor: '#111111', strokeColor: '#111111', textColor: '#FFFFFF', bold: true },
        { id: 'up-1', kind: 'sticky', x: 80, y: 150, width: 220, height: 170, title: 'Goals', text: '• Zero-leak deal rooms\n• Fast external client review', fillColor: '#BBF7D0', strokeColor: '#22C55E' },
        { id: 'up-2', kind: 'sticky', x: 320, y: 150, width: 220, height: 170, title: 'Pain Points', text: '• Clients hate creating new accounts\n• Unencrypted PDFs in email', fillColor: '#FBCFE8', strokeColor: '#EC4899' },
        { id: 'up-3', kind: 'sticky', x: 560, y: 150, width: 220, height: 170, title: 'Quote & Channels', text: '"Give me guest links with passwords." • LinkedIn, LegalTech', fillColor: '#BAE6FD', strokeColor: '#0EA5E9' },
      ],
      connectors: [],
      strokes: [],
    },
    {
      id: 'tpl-gtm-plan',
      name: 'Go-To-Market (GTM) Plan',
      description: 'Coordinate ICP, positioning, launch channels, and conversion funnel.',
      framework: 'roadmap',
      industry: 'Core',
      nodes: [
        { id: 'gtm-1', kind: 'frame', x: 80, y: 80, width: 230, height: 340, title: '1. ICP & Positioning', text: 'Mid-market Law, M&A & Tech teams.', fillColor: '#F8FAFC', strokeColor: '#CBD5E1' },
        { id: 'gtm-2', kind: 'frame', x: 330, y: 80, width: 230, height: 340, title: '2. Acquisition Channels', text: 'Product Hunt, Partner Co-sell, SEO', fillColor: '#EFF6FF', strokeColor: '#93C5FD' },
        { id: 'gtm-3', kind: 'frame', x: 580, y: 80, width: 230, height: 340, title: '3. Launch & Conversion', text: 'Free Guest Link -> Paid Workspace', fillColor: '#ECFDF5', strokeColor: '#6EE7B7' },
      ],
      connectors: [
        { id: 'gtmc-1', fromId: 'gtm-1', toId: 'gtm-2', color: '#3B82F6' },
        { id: 'gtmc-2', fromId: 'gtm-2', toId: 'gtm-3', color: '#10B981' },
      ],
      strokes: [],
    },
    {
      id: 'tpl-strategy-goal',
      name: 'Strategy & Goal Alignment',
      description: 'Connect North Star vision to 3 strategic pillars and quarterly goals.',
      framework: 'mindmap',
      industry: 'Core',
      nodes: [
        { id: 'sg-root', kind: 'pill', x: 350, y: 70, width: 220, height: 56, text: 'North Star Goal 2026', fillColor: '#111111', strokeColor: '#111111', textColor: '#FFFFFF', bold: true },
        { id: 'sg-1', kind: 'rectangle', x: 90, y: 200, width: 200, height: 90, title: 'Pillar 1: Security', text: '100% PQC ML-KEM-768 across all apps', fillColor: '#ECFDF5', strokeColor: '#10B981' },
        { id: 'sg-2', kind: 'rectangle', x: 360, y: 200, width: 200, height: 90, title: 'Pillar 2: Velocity', text: 'Seamless guest links & templates', fillColor: '#EFF6FF', strokeColor: '#3B82F6' },
        { id: 'sg-3', kind: 'rectangle', x: 630, y: 200, width: 200, height: 90, title: 'Pillar 3: Growth', text: '3x enterprise workspace adoption', fillColor: '#FAF5FF', strokeColor: '#8B5CF6' },
      ],
      connectors: [
        { id: 'sgc-1', fromId: 'sg-root', toId: 'sg-1', color: '#10B981', curved: true },
        { id: 'sgc-2', fromId: 'sg-root', toId: 'sg-2', color: '#3B82F6', curved: true },
        { id: 'sgc-3', fromId: 'sg-root', toId: 'sg-3', color: '#8B5CF6', curved: true },
      ],
      strokes: [],
    },
    {
      id: 'tpl-customer-journey',
      name: 'Customer Journey Map',
      description: 'Map Awareness, Consideration, Onboarding, Collaboration & Advocacy stages.',
      framework: 'flowchart',
      industry: 'Core',
      nodes: [
        { id: 'cj-1', kind: 'pill', x: 70, y: 160, width: 160, height: 64, text: '1. Awareness', fillColor: '#EFF6FF', strokeColor: '#3B82F6', bold: true },
        { id: 'cj-2', kind: 'pill', x: 270, y: 160, width: 160, height: 64, text: '2. Guest Invite', fillColor: '#FEFCE8', strokeColor: '#EAB308', bold: true },
        { id: 'cj-3', kind: 'pill', x: 470, y: 160, width: 160, height: 64, text: '3. First Board', fillColor: '#ECFDF5', strokeColor: '#10B981', bold: true },
        { id: 'cj-4', kind: 'pill', x: 670, y: 160, width: 160, height: 64, text: '4. Team Upgrade', fillColor: '#FAF5FF', strokeColor: '#8B5CF6', bold: true },
      ],
      connectors: [
        { id: 'cjc-1', fromId: 'cj-1', toId: 'cj-2', color: '#334155' },
        { id: 'cjc-2', fromId: 'cj-2', toId: 'cj-3', color: '#334155' },
        { id: 'cjc-3', fromId: 'cj-3', toId: 'cj-4', color: '#334155' },
      ],
      strokes: [],
    },
    {
      id: 'tpl-eisenhower-matrix',
      name: 'Eisenhower Priority Matrix',
      description: 'Prioritize tasks by Urgent vs. Important into Do, Schedule, Delegate & Drop.',
      framework: 'sticky',
      industry: 'Core',
      nodes: [
        { id: 'em-1', kind: 'frame', x: 80, y: 80, width: 310, height: 200, title: 'Urgent + Important (DO)', text: '• Fix critical security patch\n• Ship client deliverable', fillColor: '#FEF2F2', strokeColor: '#EF4444' },
        { id: 'em-2', kind: 'frame', x: 410, y: 80, width: 310, height: 200, title: 'Not Urgent + Important (SCHEDULE)', text: '• Q2 Strategy & OKRs\n• Architecture refactor', fillColor: '#ECFDF5', strokeColor: '#10B981' },
        { id: 'em-3', kind: 'frame', x: 80, y: 300, width: 310, height: 200, title: 'Urgent + Not Important (DELEGATE)', text: '• Routine vendor inquiries', fillColor: '#FEFCE8', strokeColor: '#EAB308' },
        { id: 'em-4', kind: 'frame', x: 410, y: 300, width: 310, height: 200, title: 'Not Urgent + Not Important (DROP)', text: '• Unnecessary status meetings', fillColor: '#F8FAFC', strokeColor: '#CBD5E1' },
      ],
      connectors: [],
      strokes: [],
    },
    {
      id: 'tpl-retro-sailboat',
      name: 'Retrospective Sailboat',
      description: 'Team retro: Wind (helps), Anchors (slows), Rocks (risks) & Island (goal).',
      framework: 'sticky',
      industry: 'Core',
      nodes: [
        { id: 'sb-1', kind: 'sticky', x: 90, y: 120, width: 200, height: 160, title: 'Wind (Propelling Us)', text: 'Fast E2EE templates & live cursors!', fillColor: '#BAE6FD', strokeColor: '#0EA5E9', reactions: [{ emoji: '🔥', users: ['Owner'] }] },
        { id: 'sb-2', kind: 'sticky', x: 320, y: 120, width: 200, height: 160, title: 'Anchors (Holding Back)', text: 'Manual QA cycles on mobile viewports.', fillColor: '#FED7AA', strokeColor: '#F97316' },
        { id: 'sb-3', kind: 'sticky', x: 550, y: 120, width: 200, height: 160, title: 'Rocks (Risks)', text: 'Browser popup blockers on meeting launch.', fillColor: '#FBCFE8', strokeColor: '#EC4899' },
        { id: 'sb-4', kind: 'sticky', x: 780, y: 120, width: 200, height: 160, title: 'Island (Goal)', text: '100% seamless meeting + canvas sync!', fillColor: '#BBF7D0', strokeColor: '#22C55E', reactions: [{ emoji: '✅', users: ['Owner'] }] },
      ],
      connectors: [],
      strokes: [],
    },
  ];
}

export function createFrameworkSnippet(
  framework: CanvasFramework,
  offsetX = 120,
  offsetY = 100
): { nodes: CanvasNode[]; connectors: CanvasConnector[] } {
  const tpl = getBuiltInCanvasTemplates().find((t) => t.framework === framework);
  if (!tpl) return { nodes: [], connectors: [] };

  const idMap = new Map<string, string>();
  const groupId = `grp-${crypto.randomUUID().slice(0, 8)}`;
  const groupLabel = tpl.name;
  const minX = tpl.nodes.length ? Math.min(...tpl.nodes.map((n) => n.x)) : 0;
  const minY = tpl.nodes.length ? Math.min(...tpl.nodes.map((n) => n.y)) : 0;

  const nodes: CanvasNode[] = tpl.nodes.map((n) => {
    const newId = `node-${crypto.randomUUID().slice(0, 8)}`;
    idMap.set(n.id, newId);
    return {
      ...JSON.parse(JSON.stringify(n)),
      id: newId,
      groupId,
      groupLabel,
      x: Math.round(n.x - minX + offsetX),
      y: Math.round(n.y - minY + offsetY),
    };
  });

  const connectors: CanvasConnector[] = tpl.connectors
    .map((c) => ({
      ...c,
      id: `conn-${crypto.randomUUID().slice(0, 8)}`,
      groupId,
      fromId: idMap.get(c.fromId) || c.fromId,
      toId: idMap.get(c.toId) || c.toId,
    }));

  return { nodes, connectors };
}

export function createBlankCanvasDocument(params: {
  id?: string;
  title?: string;
  framework?: CanvasFramework;
  template?: CanvasTemplate;
  ownerName?: string;
  ownerEmail?: string;
  category?: string;
}): CanvasDocument {
  const now = new Date().toISOString();
  const id = params.id || `canvas-${crypto.randomUUID().slice(0, 8)}`;
  const tpl = params.template;
  const nodes = tpl ? JSON.parse(JSON.stringify(tpl.nodes)) as CanvasNode[] : [];
  const connectors = tpl ? JSON.parse(JSON.stringify(tpl.connectors)) as CanvasConnector[] : [];
  const strokes = tpl ? JSON.parse(JSON.stringify(tpl.strokes)) as CanvasStroke[] : [];

  return {
    id,
    title: params.title || tpl?.name || 'Untitled Canvas',
    framework: tpl?.framework || params.framework || 'whiteboard',
    category: params.category,
    trashedAt: null,
    ownerName: params.ownerName || 'Workspace Owner',
    ownerEmail: params.ownerEmail || 'user@stealthrelay.com',
    createdAt: now,
    updatedAt: now,
    version: 1,
    nodes,
    connectors,
    strokes,
    publicLinkEnabled: false,
    publicLinkRole: 'viewer',
    publicLinkPasswordHash: null,
    publicLinkExpiresAt: null,
    blockedGuestSessionIds: [],
    collaborators: [],
    comments: [],
    suggestions: [],
  };
}
