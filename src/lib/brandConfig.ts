export interface BrandConfig {
  brandName: string;
  tagline: string;
  logoDataUrl: string; // Data URL or HTTPS image URL set by Super Admin
  updatedAt: number;
}

const BRAND_CONFIG_STORAGE_KEY = 'stealthrelay_brand_config_v1';

export const DEFAULT_BRAND_CONFIG: BrandConfig = {
  brandName: 'StealthRelay',
  tagline: 'Confidential Zero Trace Workspace',
  logoDataUrl: '/logo.png',
  updatedAt: 0,
};

export function getBrandConfig(): BrandConfig {
  if (typeof window === 'undefined') return DEFAULT_BRAND_CONFIG;
  try {
    const raw = localStorage.getItem(BRAND_CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_BRAND_CONFIG;
    const parsed = JSON.parse(raw) as Partial<BrandConfig>;
    return {
      brandName: parsed.brandName?.trim() || DEFAULT_BRAND_CONFIG.brandName,
      tagline: parsed.tagline?.trim() || DEFAULT_BRAND_CONFIG.tagline,
      logoDataUrl: parsed.logoDataUrl || '',
      updatedAt: parsed.updatedAt || Date.now(),
    };
  } catch {
    return DEFAULT_BRAND_CONFIG;
  }
}

export function saveBrandConfig(config: Partial<BrandConfig>): BrandConfig {
  const current = getBrandConfig();
  const next: BrandConfig = {
    brandName: config.brandName?.trim() || current.brandName || 'StealthRelay',
    tagline: config.tagline?.trim() || current.tagline || 'Zero-Knowledge Sovereign Enclave',
    logoDataUrl: config.logoDataUrl !== undefined ? config.logoDataUrl : current.logoDataUrl,
    updatedAt: Date.now(),
  };
  if (typeof window !== 'undefined') {
    localStorage.setItem(BRAND_CONFIG_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('stealthrelay-brand-updated', { detail: next }));
  }
  return next;
}

export function resetBrandConfig(): BrandConfig {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(BRAND_CONFIG_STORAGE_KEY);
    window.dispatchEvent(new CustomEvent('stealthrelay-brand-updated', { detail: DEFAULT_BRAND_CONFIG }));
  }
  return DEFAULT_BRAND_CONFIG;
}

export function getViewerIdentityLabel(): { isLoggedIn: boolean; label: string; email?: string } {
  if (typeof window === 'undefined') return { isLoggedIn: false, label: 'Guest User' };
  const email =
    localStorage.getItem('user_email') ||
    localStorage.getItem('stealthrelay_user_email') ||
    localStorage.getItem('auth_email') ||
    '';
  const sessionToken =
    localStorage.getItem('stealthrelay_session') ||
    localStorage.getItem('user_id') ||
    '';
  if (email.trim()) {
    return { isLoggedIn: true, label: email.trim(), email: email.trim() };
  }
  if (sessionToken.trim()) {
    return { isLoggedIn: true, label: 'Logged-in User' };
  }
  return { isLoggedIn: false, label: 'Guest User' };
}
