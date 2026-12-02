'use client';

import React, { useState } from 'react';
import {
  Users,
  Building,
  Plus,
  X,
  Image as ImageIcon,
} from 'lucide-react';
import type { ContactPayload } from '@/lib/contactsCrypto';

export type ContactFormMode = 'person' | 'company';

function makeAvatarDataUri(bg: string, fg: string, kind: 'person' | 'org'): string {
  const glyph =
    kind === 'person'
      ? `<circle cx="250" cy="185" r="72" fill="${fg}"/><path d="M120 400c0-66 58-115 130-115s130 49 130 115" fill="${fg}"/>`
      : `<rect x="145" y="130" width="210" height="240" rx="22" fill="${fg}"/><rect x="190" y="180" width="42" height="42" rx="6" fill="${bg}"/><rect x="268" y="180" width="42" height="42" rx="6" fill="${bg}"/><rect x="190" y="250" width="42" height="42" rx="6" fill="${bg}"/><rect x="268" y="250" width="42" height="42" rx="6" fill="${bg}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="500" viewBox="0 0 500 500"><rect width="500" height="500" rx="80" fill="${bg}"/>${glyph}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const PRESET_PERSON_AVATARS = [
  { id: 'p-slate', label: 'Slate', url: makeAvatarDataUri('#111827', '#F9FAFB', 'person') },
  { id: 'p-indigo', label: 'Indigo', url: makeAvatarDataUri('#4338CA', '#EEF2FF', 'person') },
  { id: 'p-emerald', label: 'Emerald', url: makeAvatarDataUri('#047857', '#ECFDF5', 'person') },
  { id: 'p-stone', label: 'Stone', url: makeAvatarDataUri('#44403C', '#FAF9F6', 'person') },
];

export const PRESET_ORG_AVATARS = [
  { id: 'o-charcoal', label: 'Charcoal', url: makeAvatarDataUri('#111111', '#FFFFFF', 'org') },
  { id: 'o-indigo', label: 'Navy', url: makeAvatarDataUri('#1E3A8A', '#E0E7FF', 'org') },
  { id: 'o-teal', label: 'Teal', url: makeAvatarDataUri('#0F766E', '#CCFBF1', 'org') },
  { id: 'o-zinc', label: 'Zinc', url: makeAvatarDataUri('#3F3F46', '#F4F4F5', 'org') },
];

export const EMPLOYEE_COUNT_OPTIONS = [
  '1 (Solo)',
  '2-10',
  '2-50',
  '11-50',
  '51-100',
  '100+',
  '500+',
];

export const DEFAULT_CONTACT_CATEGORIES = [
  'General',
  'Clients',
  'Partners',
  'Personal',
  'Vendors',
  'Advisors',
  'CRM Companies',
  'CRM People',
];

export const DEFAULT_CONTACT_TAGS = [
  '#vip',
  '#client',
  '#partner',
  '#team',
  '#crm',
  '#company',
  '#person',
];

const CONTACTS_CATS_KEY = 'stealth_contacts_custom_cats_v1';
const CONTACTS_TAGS_KEY = 'stealth_contacts_custom_tags_v1';
const CRM_CATS_KEY = 'stealth_crm_custom_cats_v1';
const CRM_TAGS_KEY = 'stealth_crm_custom_tags_v1';

export function formatTagWithHash(raw: string): string {
  const clean = raw.trim().replace(/^#+/, '');
  return clean ? `#${clean}` : '';
}

export function loadSavedContactTaxonomy(): { categories: string[]; tags: string[] } {
  if (typeof window === 'undefined') {
    return { categories: [], tags: [] };
  }
  const readList = (key: string): string[] => {
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(parsed) ? parsed.map((v) => String(v || '').trim()).filter(Boolean) : [];
    } catch {
      return [];
    }
  };
  const cats = Array.from(new Set([...readList(CONTACTS_CATS_KEY), ...readList(CRM_CATS_KEY)]));
  const rawTags = [...readList(CONTACTS_TAGS_KEY), ...readList(CRM_TAGS_KEY)];
  const tags = Array.from(new Set(rawTags.map(formatTagWithHash).filter(Boolean)));
  return { categories: cats, tags };
}

export function saveCustomContactCategory(category: string): string[] {
  const clean = category.trim();
  if (!clean || typeof window === 'undefined') return [];
  try {
    const existing = JSON.parse(localStorage.getItem(CONTACTS_CATS_KEY) || '[]');
    const next = Array.from(new Set([...(Array.isArray(existing) ? existing : []), clean]));
    localStorage.setItem(CONTACTS_CATS_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [clean];
  }
}

export function saveCustomContactTag(tag: string): string[] {
  const formatted = formatTagWithHash(tag);
  if (!formatted || typeof window === 'undefined') return [];
  try {
    const existing = JSON.parse(localStorage.getItem(CONTACTS_TAGS_KEY) || '[]');
    const next = Array.from(new Set([...(Array.isArray(existing) ? existing : []), formatted]));
    localStorage.setItem(CONTACTS_TAGS_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [formatted];
  }
}

export function createEmptyContactPayload(
  mode: ContactFormMode,
  overrides: Partial<ContactPayload> = {}
): ContactPayload {
  const uid = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  return {
    firstName: '',
    lastName: '',
    company: '',
    jobTitle: '',
    organization: mode === 'company' ? '' : 'Personal',
    category: mode === 'company' ? 'CRM Companies' : 'General',
    gender: 'unspecified',
    dateOfBirth: '',
    notes: '',
    photoUrl: '',
    entityType: mode,
    companyDomain: '',
    companyOwner: '',
    annualIncome: '',
    registrationDate: '',
    employeeCount: '',
    emails: [{ id: `em_${uid}`, type: 'work', email: '', isPrimary: true }],
    phones: [{ id: `ph_${uid}`, type: mode === 'company' ? 'work' : 'mobile', number: '', isPrimary: true }],
    urls: [],
    socials: [],
    tags: [],
    homeAddress: { street: '' },
    workAddress: { street: '' },
    ...overrides,
  };
}

export function normalizeContactPayloadForSave(
  formData: ContactPayload,
  mode: ContactFormMode,
  sourceProduct?: string
): { payload: ContactPayload; error?: string } {
  const cleanName =
    mode === 'company'
      ? (formData.company || formData.firstName || '').trim()
      : [formData.firstName, formData.lastName].filter(Boolean).join(' ').trim();

  if (!cleanName) {
    return {
      payload: formData,
      error: mode === 'company' ? 'Please enter the Company Name.' : 'Please enter the Name.',
    };
  }

  const normalizedTags = (formData.tags || [])
    .map(formatTagWithHash)
    .filter(Boolean);

  const combinedTags =
    sourceProduct === 'Stealth CRM'
      ? [...normalizedTags, '#crm', mode === 'company' ? '#company' : '#person']
      : normalizedTags;

  const filteredTags =
    mode === 'company'
      ? Array.from(new Set(combinedTags.filter((t) => t !== '#person')))
      : Array.from(new Set(combinedTags.filter((t) => t !== '#company')));

  const domainVal = (formData.companyDomain || '').trim();
  const normalizedDomainUrl = domainVal
    ? domainVal.startsWith('http://') || domainVal.startsWith('https://')
      ? domainVal
      : `https://${domainVal}`
    : '';
  const cleanedUrls = (formData.urls || []).filter((u) => u.url.trim() !== '');
  if (mode === 'company' && normalizedDomainUrl && !cleanedUrls.some((u) => u.url === normalizedDomainUrl)) {
    cleanedUrls.unshift({ id: `url_domain_${Date.now()}`, type: 'company', url: normalizedDomainUrl });
  }

  const payload: ContactPayload = {
    ...formData,
    firstName: cleanName,
    lastName: '',
    company: mode === 'company' ? cleanName : (formData.company || '').trim(),
    organization: mode === 'company' ? cleanName : (formData.company || formData.organization || 'Personal').trim(),
    entityType: mode,
    sourceProduct: sourceProduct || formData.sourceProduct,
    category: (formData.category || (mode === 'company' ? 'CRM Companies' : 'General')).trim(),
    tags: filteredTags,
    emails: (formData.emails || []).filter((e) => e.email.trim() !== ''),
    phones: (formData.phones || []).filter((p) => p.number.trim() !== ''),
    urls: cleanedUrls,
    socials: (formData.socials || []).filter((s) => s.handle.trim() !== ''),
    updatedAt: new Date().toISOString(),
  };

  return { payload };
}

interface ContactProfileFieldsProps {
  mode: ContactFormMode;
  onModeChange?: (mode: ContactFormMode) => void;
  showModeToggle?: boolean;
  formData: ContactPayload;
  onChange: (next: ContactPayload) => void;
  selectableCategories: string[];
  selectableTags: string[];
  onAddCustomCategory: (cat: string) => void;
  onAddCustomTag: (tag: string) => void;
  error?: string;
  onError?: (msg: string) => void;
  idPrefix?: string;
}

export default function ContactProfileFields({
  mode,
  onModeChange,
  showModeToggle = false,
  formData,
  onChange,
  selectableCategories,
  selectableTags,
  onAddCustomCategory,
  onAddCustomTag,
  error = '',
  onError,
  idPrefix = 'contact-form',
}: ContactProfileFieldsProps) {
  const [newCategoryInline, setNewCategoryInline] = useState('');
  const [newTagInput, setNewTagInput] = useState('');

  const updateForm = (patch: Partial<ContactPayload>) => {
    onChange({ ...formData, ...patch });
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      onError?.('Image must be under 5MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = 500;
          canvas.height = 500;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            const minSide = Math.min(img.width, img.height);
            const startX = (img.width - minSide) / 2;
            const startY = (img.height - minSide) / 2;
            ctx.drawImage(img, startX, startY, minSide, minSide, 0, 0, 500, 500);
            const resized = canvas.toDataURL('image/jpeg', 0.9);
            updateForm({ photoUrl: resized });
          }
        } catch {
          updateForm({ photoUrl: reader.result as string });
        }
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAddCategory = () => {
    const clean = newCategoryInline.trim();
    if (!clean) return;
    onAddCustomCategory(clean);
    updateForm({ category: clean });
    setNewCategoryInline('');
  };

  const handleAddTag = () => {
    const formatted = formatTagWithHash(newTagInput);
    if (!formatted) return;
    onAddCustomTag(formatted);
    const current = formData.tags || [];
    if (!current.includes(formatted)) {
      updateForm({ tags: [...current, formatted] });
    }
    setNewTagInput('');
  };

  const mergedCategories = Array.from(
    new Set([
      ...selectableCategories,
      ...(formData.category?.trim() ? [formData.category.trim()] : []),
    ])
  ).sort();

  const mergedTags = Array.from(
    new Set([
      ...selectableTags,
      ...(formData.tags || []).map(formatTagWithHash).filter(Boolean),
    ])
  ).sort();

  const photoInputId = `${idPrefix}-photo-input`;

  return (
    <div className="space-y-4 text-xs">
      {showModeToggle && onModeChange && (
        <div className="flex items-center gap-1.5 bg-[#F6F5F3] p-1 rounded-xl border border-[#EDEBE7]">
          <button
            id={`${idPrefix}-type-personal-btn`}
            type="button"
            onClick={() => onModeChange('person')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
              mode === 'person' ? 'bg-white text-black shadow-xs' : 'text-[#716F6A] hover:text-black'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Personal</span>
          </button>
          <button
            id={`${idPrefix}-type-organization-btn`}
            type="button"
            onClick={() => onModeChange('company')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
              mode === 'company' ? 'bg-white text-black shadow-xs' : 'text-[#716F6A] hover:text-black'
            }`}
          >
            <Building className="w-3.5 h-3.5" />
            <span>Organization</span>
          </button>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {/* Avatar Picker or 500x500 Photo / Logo Upload */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-3.5 bg-[#FAF9F6] rounded-2xl border border-[#EDEBE7]">
        <label
          htmlFor={photoInputId}
          className="relative group shrink-0 cursor-pointer block"
          title="Upload 500×500px image"
        >
          {formData.photoUrl ? (
            <img
              src={formData.photoUrl}
              alt="Avatar preview"
              className="w-16 h-16 rounded-2xl object-cover border-2 border-[#111111] shadow-xs"
            />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-[#EFECE6] border-2 border-dashed border-[#CCC9C3] group-hover:border-black text-[#716F6A] flex flex-col items-center justify-center transition">
              <ImageIcon className="w-6 h-6 text-[#8A8884] group-hover:text-black" />
              <span className="text-[9px] font-mono font-bold mt-0.5">500×500</span>
            </div>
          )}
        </label>

        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor={photoInputId}
              className="cursor-pointer px-3 py-1.5 rounded-xl bg-white border border-[#DDD9D1] hover:bg-[#F0EEEA] text-[#111111] text-xs font-bold transition inline-flex items-center gap-1.5 shadow-xs"
            >
              <ImageIcon className="w-3.5 h-3.5 text-[#111111]" />
              <span>
                {mode === 'company' ? 'Upload Logo (500×500)' : 'Upload Photo (500×500)'}
              </span>
            </label>
            <input
              id={photoInputId}
              type="file"
              onChange={handlePhotoUpload}
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
            />
            {formData.photoUrl && (
              <button
                type="button"
                onClick={() => updateForm({ photoUrl: '' })}
                className="px-2.5 py-1.5 text-xs text-red-600 hover:text-red-700 font-bold cursor-pointer"
              >
                Remove
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-mono text-[#716F6A]">Or choose avatar:</span>
            {(mode === 'company' ? PRESET_ORG_AVATARS : PRESET_PERSON_AVATARS).map((av) => (
              <button
                key={av.id}
                type="button"
                onClick={() => updateForm({ photoUrl: av.url })}
                title={`Choose ${av.label} avatar`}
                className={`w-7 h-7 rounded-lg overflow-hidden border transition cursor-pointer ${
                  formData.photoUrl === av.url ? 'border-black ring-2 ring-black/20' : 'border-[#DDD9D1] hover:border-black'
                }`}
              >
                <img src={av.url} alt={av.label} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {mode === 'person' ? (
        <>
          <div>
            <label className="block text-[11px] font-mono uppercase text-[#716F6A] mb-1">Name *</label>
            <input
              id={`${idPrefix}-name`}
              type="text"
              placeholder="e.g. Elena Vance"
              value={formData.firstName}
              onChange={(e) => updateForm({ firstName: e.target.value, lastName: '' })}
              className="w-full p-2.5 rounded-xl border border-[#EDEBE7] bg-[#F6F5F3] focus:bg-white outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-mono uppercase text-[#716F6A] mb-1">Company</label>
              <input
                id={`${idPrefix}-company`}
                type="text"
                placeholder="e.g. Acme Holdings"
                value={formData.company || ''}
                onChange={(e) => updateForm({ company: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-[#EDEBE7] bg-[#F6F5F3] focus:bg-white outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-mono uppercase text-[#716F6A] mb-1">Job Title</label>
              <input
                id={`${idPrefix}-job-title`}
                type="text"
                placeholder="e.g. Managing Director"
                value={formData.jobTitle || ''}
                onChange={(e) => updateForm({ jobTitle: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-[#EDEBE7] bg-[#F6F5F3] focus:bg-white outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-mono uppercase text-[#716F6A] mb-1">Gender</label>
              <select
                id={`${idPrefix}-gender`}
                value={formData.gender || 'unspecified'}
                onChange={(e) => updateForm({ gender: e.target.value as any })}
                className="w-full p-2.5 rounded-xl border border-[#EDEBE7] bg-[#F6F5F3] focus:bg-white outline-none"
              >
                <option value="unspecified">Unspecified</option>
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="non-binary">Non-binary</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-mono uppercase text-[#716F6A] mb-1">Date of Birth</label>
              <input
                id={`${idPrefix}-dob`}
                type="date"
                value={formData.dateOfBirth || ''}
                onChange={(e) => updateForm({ dateOfBirth: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-[#EDEBE7] bg-[#F6F5F3] focus:bg-white outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-mono uppercase text-[#716F6A] mb-1">Home Address</label>
              <input
                id={`${idPrefix}-home-address`}
                type="text"
                placeholder="Street, City, Country"
                value={formData.homeAddress?.street || ''}
                onChange={(e) =>
                  updateForm({
                    homeAddress: { ...formData.homeAddress, street: e.target.value },
                  })
                }
                className="w-full p-2.5 rounded-xl border border-[#EDEBE7] bg-[#F6F5F3] focus:bg-white outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-mono uppercase text-[#716F6A] mb-1">Work Address</label>
              <input
                id={`${idPrefix}-work-address`}
                type="text"
                placeholder="Office, City, Country"
                value={formData.workAddress?.street || ''}
                onChange={(e) =>
                  updateForm({
                    workAddress: { ...formData.workAddress, street: e.target.value },
                  })
                }
                className="w-full p-2.5 rounded-xl border border-[#EDEBE7] bg-[#F6F5F3] focus:bg-white outline-none"
              />
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-mono uppercase text-[#716F6A] mb-1">Company Name *</label>
              <input
                id={`${idPrefix}-org-name`}
                type="text"
                placeholder="e.g. Nordic Capital Group"
                value={formData.company || formData.firstName}
                onChange={(e) =>
                  updateForm({
                    company: e.target.value,
                    firstName: e.target.value,
                    organization: e.target.value,
                  })
                }
                className="w-full p-2.5 rounded-xl border border-[#EDEBE7] bg-[#F6F5F3] focus:bg-white outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-mono uppercase text-[#716F6A] mb-1">Company Owner</label>
              <input
                id={`${idPrefix}-org-owner`}
                type="text"
                placeholder="e.g. Soren Lindqvist"
                value={formData.companyOwner || ''}
                onChange={(e) => updateForm({ companyOwner: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-[#EDEBE7] bg-[#F6F5F3] focus:bg-white outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-mono uppercase text-[#716F6A] mb-1">Company Domain</label>
              <input
                id={`${idPrefix}-org-domain`}
                type="text"
                placeholder="e.g. nordiccap.example"
                value={formData.companyDomain || ''}
                onChange={(e) => updateForm({ companyDomain: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-[#EDEBE7] bg-[#F6F5F3] focus:bg-white outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-mono uppercase text-[#716F6A] mb-1">Company Income</label>
              <input
                id={`${idPrefix}-org-income`}
                type="text"
                placeholder="e.g. $45,000,000"
                value={formData.annualIncome || ''}
                onChange={(e) => updateForm({ annualIncome: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-[#EDEBE7] bg-[#F6F5F3] focus:bg-white outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-mono uppercase text-[#716F6A] mb-1">
                Date of Company Registration
              </label>
              <input
                id={`${idPrefix}-org-reg-date`}
                type="date"
                value={formData.registrationDate || ''}
                onChange={(e) => updateForm({ registrationDate: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-[#EDEBE7] bg-[#F6F5F3] focus:bg-white outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-mono uppercase text-[#716F6A] mb-1">Employees Count</label>
              <select
                id={`${idPrefix}-org-employees`}
                value={formData.employeeCount || ''}
                onChange={(e) => updateForm({ employeeCount: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-[#EDEBE7] bg-[#F6F5F3] focus:bg-white outline-none"
              >
                <option value="">Select employees count...</option>
                {EMPLOYEE_COUNT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase text-[#716F6A] mb-1">Company Address</label>
            <input
              id={`${idPrefix}-org-address`}
              type="text"
              placeholder="Headquarters street, city, country"
              value={formData.workAddress?.street || ''}
              onChange={(e) =>
                updateForm({
                  workAddress: { ...formData.workAddress, street: e.target.value },
                })
              }
              className="w-full p-2.5 rounded-xl border border-[#EDEBE7] bg-[#F6F5F3] focus:bg-white outline-none"
            />
          </div>
        </>
      )}

      {/* MULTIPLE PHONES */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="text-[11px] font-mono uppercase text-[#716F6A]">
            {mode === 'company' ? 'Company Phones (Multiple)' : 'Phone Numbers (Multiple)'}
          </label>
          <button
            type="button"
            onClick={() =>
              updateForm({
                phones: [
                  ...(formData.phones || []),
                  { id: `ph_${Date.now()}`, type: mode === 'company' ? 'work' : 'mobile', number: '' },
                ],
              })
            }
            className="text-[11px] font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3 h-3" /> Add Phone
          </button>
        </div>
        <div className="space-y-2">
          {(formData.phones || []).map((ph, idx) => (
            <div key={ph.id} className="flex items-center gap-2">
              <select
                value={ph.type}
                onChange={(e) => {
                  const updated = [...formData.phones];
                  updated[idx] = { ...updated[idx], type: e.target.value as any };
                  updateForm({ phones: updated });
                }}
                className="w-24 p-2 rounded-xl border border-[#EDEBE7] bg-[#F6F5F3] text-[11px]"
              >
                <option value="mobile">Mobile</option>
                <option value="work">Work</option>
                <option value="home">Home</option>
                <option value="other">Other</option>
              </select>
              <input
                type="tel"
                placeholder="+1 555-0100"
                value={ph.number}
                onChange={(e) => {
                  const updated = [...formData.phones];
                  updated[idx] = { ...updated[idx], number: e.target.value };
                  updateForm({ phones: updated });
                }}
                className="flex-1 p-2 rounded-xl border border-[#EDEBE7] bg-[#F6F5F3] focus:bg-white outline-none text-xs"
              />
              {formData.phones.length > 1 && (
                <button
                  type="button"
                  onClick={() => updateForm({ phones: formData.phones.filter((_, i) => i !== idx) })}
                  className="text-[#8A8884] hover:text-red-600 p-1 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* MULTIPLE EMAILS */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="text-[11px] font-mono uppercase text-[#716F6A]">
            {mode === 'company' ? 'Company Emails (Multiple)' : 'Email Addresses (Multiple)'}
          </label>
          <button
            type="button"
            onClick={() =>
              updateForm({
                emails: [...(formData.emails || []), { id: `em_${Date.now()}`, type: 'work', email: '' }],
              })
            }
            className="text-[11px] font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3 h-3" /> Add Email
          </button>
        </div>
        <div className="space-y-2">
          {(formData.emails || []).map((em, idx) => (
            <div key={em.id} className="flex items-center gap-2">
              <select
                value={em.type}
                onChange={(e) => {
                  const updated = [...formData.emails];
                  updated[idx] = { ...updated[idx], type: e.target.value as any };
                  updateForm({ emails: updated });
                }}
                className="w-24 p-2 rounded-xl border border-[#EDEBE7] bg-[#F6F5F3] text-[11px]"
              >
                <option value="work">Work</option>
                <option value="personal">Personal</option>
                <option value="other">Other</option>
              </select>
              <input
                id={idx === 0 ? `${idPrefix}-primary-email` : undefined}
                type="email"
                placeholder="contact@company.com"
                value={em.email}
                onChange={(e) => {
                  const updated = [...formData.emails];
                  updated[idx] = { ...updated[idx], email: e.target.value };
                  updateForm({ emails: updated });
                }}
                className="flex-1 p-2 rounded-xl border border-[#EDEBE7] bg-[#F6F5F3] focus:bg-white outline-none text-xs"
              />
              {formData.emails.length > 1 && (
                <button
                  type="button"
                  onClick={() => updateForm({ emails: formData.emails.filter((_, i) => i !== idx) })}
                  className="text-[#8A8884] hover:text-red-600 p-1 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* MULTIPLE WEBSITES / DOMAINS & SOCIAL LINKS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[11px] font-mono uppercase text-[#716F6A]">Websites / Domains</label>
            <button
              type="button"
              onClick={() =>
                updateForm({
                  urls: [
                    ...(formData.urls || []),
                    { id: `u_${Date.now()}`, type: mode === 'company' ? 'company' : 'personal', url: '' },
                  ],
                })
              }
              className="text-[11px] font-bold text-blue-600 hover:text-blue-700 flex items-center gap-0.5 cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Add Website
            </button>
          </div>
          <div className="space-y-1.5">
            {(formData.urls || []).length === 0 ? (
              <p className="text-[11px] text-[#8A8884] italic py-1">No extra websites added.</p>
            ) : (
              (formData.urls || []).map((u, idx) => (
                <div key={u.id} className="flex items-center gap-1.5">
                  <input
                    type="url"
                    placeholder="https://example.com"
                    value={u.url}
                    onChange={(e) => {
                      const updated = [...formData.urls];
                      updated[idx] = { ...updated[idx], url: e.target.value };
                      updateForm({ urls: updated });
                    }}
                    className="flex-1 p-2 rounded-xl border border-[#EDEBE7] bg-[#F6F5F3] focus:bg-white outline-none text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => updateForm({ urls: formData.urls.filter((_, i) => i !== idx) })}
                    className="text-[#8A8884] hover:text-red-600 p-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[11px] font-mono uppercase text-[#716F6A]">Social Media Links</label>
            <button
              type="button"
              onClick={() =>
                updateForm({
                  socials: [...(formData.socials || []), { id: `s_${Date.now()}`, platform: 'linkedin', handle: '' }],
                })
              }
              className="text-[11px] font-bold text-blue-600 hover:text-blue-700 flex items-center gap-0.5 cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Add Social
            </button>
          </div>
          <div className="space-y-1.5">
            {(formData.socials || []).length === 0 ? (
              <p className="text-[11px] text-[#8A8884] italic py-1">No social links added.</p>
            ) : (
              (formData.socials || []).map((s, idx) => (
                <div key={s.id} className="flex items-center gap-1.5">
                  <select
                    value={s.platform}
                    onChange={(e) => {
                      const updated = [...formData.socials];
                      updated[idx] = { ...updated[idx], platform: e.target.value };
                      updateForm({ socials: updated });
                    }}
                    className="w-24 p-2 rounded-xl border border-[#EDEBE7] bg-[#F6F5F3] text-[11px]"
                  >
                    <option value="linkedin">LinkedIn</option>
                    <option value="twitter">X / Twitter</option>
                    <option value="github">GitHub</option>
                    <option value="instagram">Instagram</option>
                    <option value="youtube">YouTube</option>
                    <option value="other">Other</option>
                  </select>
                  <input
                    type="text"
                    placeholder="@handle or URL"
                    value={s.handle}
                    onChange={(e) => {
                      const updated = [...formData.socials];
                      updated[idx] = { ...updated[idx], handle: e.target.value };
                      updateForm({ socials: updated });
                    }}
                    className="flex-1 min-w-0 p-2 rounded-xl border border-[#EDEBE7] bg-[#F6F5F3] focus:bg-white outline-none text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => updateForm({ socials: formData.socials.filter((_, i) => i !== idx) })}
                    className="text-[#8A8884] hover:text-red-600 p-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* CATEGORY (Dropdown + Inline Add New) */}
      <div>
        <label className="block text-[11px] font-mono uppercase text-[#716F6A] mb-1">
          Category (Choose or Add New)
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <select
            id={`${idPrefix}-category-select`}
            value={formData.category || 'General'}
            onChange={(e) => updateForm({ category: e.target.value })}
            className="w-full p-2.5 rounded-xl border border-[#EDEBE7] bg-[#F6F5F3] focus:bg-white outline-none text-xs font-medium"
          >
            {mergedCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-1.5">
            <input
              id={`${idPrefix}-new-category-input`}
              type="text"
              placeholder="New category..."
              value={newCategoryInline}
              onChange={(e) => setNewCategoryInline(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCategory();
                }
              }}
              className="flex-1 p-2.5 rounded-xl border border-[#EDEBE7] bg-[#F6F5F3] focus:bg-white outline-none text-xs"
            />
            <button
              id={`${idPrefix}-add-category-btn`}
              type="button"
              onClick={handleAddCategory}
              className="px-3 py-2.5 rounded-xl bg-white border border-[#DDD9D1] hover:bg-[#F0EEEA] text-[#111111] text-xs font-bold transition shrink-0 cursor-pointer"
            >
              Add
            </button>
          </div>
        </div>
      </div>

      {/* TAGS (Toggle Dropdown/Chips + Inline Add New) */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="text-[11px] font-mono uppercase text-[#716F6A]">Tags (Choose or Add New)</label>
          <span className="text-[10px] font-mono text-[#8A8884]">{(formData.tags || []).length} selected</span>
        </div>

        {(formData.tags || []).length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-2 p-2 bg-[#FAF9F6] rounded-xl border border-[#EDEBE7]">
            {(formData.tags || []).map((t) => (
              <span
                key={t}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#111111] text-white text-[11px] font-mono font-bold"
              >
                <span>{t}</span>
                <button
                  type="button"
                  onClick={() => updateForm({ tags: (formData.tags || []).filter((item) => item !== t) })}
                  className="text-[#CCC9C3] hover:text-white cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
          <select
            id={`${idPrefix}-tag-select`}
            value=""
            onChange={(e) => {
              const tag = e.target.value;
              if (!tag) return;
              const current = formData.tags || [];
              if (!current.includes(tag)) {
                updateForm({ tags: [...current, tag] });
              }
            }}
            className="w-full p-2.5 rounded-xl border border-[#EDEBE7] bg-[#F6F5F3] focus:bg-white outline-none text-xs font-medium"
          >
            <option value="">Choose existing tag...</option>
            {mergedTags.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5">
            <input
              id={`${idPrefix}-new-tag-input`}
              type="text"
              placeholder="Add new tag (e.g. priority)..."
              value={newTagInput}
              onChange={(e) => setNewTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ',') {
                  e.preventDefault();
                  handleAddTag();
                }
              }}
              className="flex-1 p-2.5 rounded-xl border border-[#EDEBE7] bg-[#F6F5F3] focus:bg-white outline-none text-xs"
            />
            <button
              id={`${idPrefix}-add-tag-btn`}
              type="button"
              onClick={handleAddTag}
              className="px-3 py-2.5 rounded-xl bg-white border border-[#DDD9D1] hover:bg-[#F0EEEA] text-[#111111] text-xs font-bold transition flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1">
          {mergedTags.map((tag) => {
            const isAdded = (formData.tags || []).includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => {
                  const current = formData.tags || [];
                  updateForm({
                    tags: current.includes(tag)
                      ? current.filter((t) => t !== tag)
                      : [...current, tag],
                  });
                }}
                className={`px-2 py-0.5 rounded-md text-[11px] font-mono transition cursor-pointer ${
                  isAdded ? 'bg-black text-white font-bold' : 'bg-[#F0EEEA] hover:bg-[#E5E2DC] text-[#555555]'
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>
      </div>

      {/* ENCRYPTED NOTES */}
      <div>
        <label className="block text-[11px] font-mono uppercase text-[#716F6A] mb-1">Encrypted Notes</label>
        <textarea
          id={`${idPrefix}-notes`}
          rows={3}
          placeholder="Private notes encrypted on your device..."
          value={formData.notes || ''}
          onChange={(e) => updateForm({ notes: e.target.value })}
          className="w-full p-2.5 rounded-xl border border-[#EDEBE7] bg-[#F6F5F3] focus:bg-white outline-none"
        />
      </div>
    </div>
  );
}
