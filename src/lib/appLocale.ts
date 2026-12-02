'use client';

import { useState, useEffect, useCallback } from 'react';

export type AppLocale = 'en-US' | 'en-GB';
export type WeekStartDay = 'Sunday' | 'Monday';

const LOCALE_STORAGE_KEY = 'stealth_app_locale';
const REGION_STORAGE_KEY = 'stealth_app_region';
const TZ_STORAGE_KEY = 'stealth_app_tz';
const WEEK_STORAGE_KEY = 'stealth_app_week_start';
const LOCALE_EVENT = 'stealth-locale-change';

const US_TO_UK_PAIRS: Array<[RegExp, string]> = [
  [/\bColor Theme\b/g, 'Colour Theme'],
  [/\bColor theme\b/g, 'Colour theme'],
  [/\bcolor theme\b/g, 'colour theme'],
  [/\bColor\b/g, 'Colour'],
  [/\bcolor\b/g, 'colour'],
  [/\bColors\b/g, 'Colours'],
  [/\bcolors\b/g, 'colours'],
  [/\bOrganization\b/g, 'Organisation'],
  [/\borganization\b/g, 'organisation'],
  [/\bOrganizations\b/g, 'Organisations'],
  [/\borganizations\b/g, 'organisations'],
  [/\bAuthorize\b/g, 'Authorise'],
  [/\bauthorize\b/g, 'authorise'],
  [/\bAuthorized\b/g, 'Authorised'],
  [/\bauthorized\b/g, 'authorised'],
  [/\bCustomize\b/g, 'Customise'],
  [/\bcustomize\b/g, 'customise'],
  [/\bCustomized\b/g, 'Customised'],
  [/\bcustomized\b/g, 'customised'],
  [/\bAnalyze\b/g, 'Analyse'],
  [/\banalyze\b/g, 'analyse'],
  [/\bCanceled\b/g, 'Cancelled'],
  [/\bcanceled\b/g, 'cancelled'],
  [/\bCanceling\b/g, 'Cancelling'],
  [/\bcanceling\b/g, 'cancelling'],
  [/\bBehavior\b/g, 'Behaviour'],
  [/\bbehavior\b/g, 'behaviour'],
  [/\bCatalog\b/g, 'Catalogue'],
  [/\bcatalog\b/g, 'catalogue'],
  [/\bCenter\b/g, 'Centre'],
  [/\bcenter\b/g, 'centre'],
  [/\bLicense\b/g, 'Licence'],
  [/\blicense\b/g, 'licence'],
  [/\bSynchronize\b/g, 'Synchronise'],
  [/\bsynchronize\b/g, 'synchronise'],
  [/\bSynchronized\b/g, 'Synchronised'],
  [/\bsynchronized\b/g, 'synchronised'],
  [/\bInitialization\b/g, 'Initialisation'],
  [/\binitialization\b/g, 'initialisation'],
  [/\bInitialized\b/g, 'Initialised'],
  [/\binitialized\b/g, 'initialised'],
  [/\bFavorites\b/g, 'Favourites'],
  [/\bfavorites\b/g, 'favourites'],
  [/\bSummarize\b/g, 'Summarise'],
  [/\bsummarize\b/g, 'summarise'],
  [/\bSanitize\b/g, 'Sanitise'],
  [/\bsanitize\b/g, 'sanitise'],
  [/\bSanitized\b/g, 'Sanitised'],
  [/\bsanitized\b/g, 'sanitised'],
  [/\bUnrecognized\b/g, 'Unrecognised'],
  [/\bunrecognized\b/g, 'unrecognised'],
  [/\bMinimize\b/g, 'Minimise'],
  [/\bminimize\b/g, 'minimise'],
];

const UK_TO_US_PAIRS: Array<[RegExp, string]> = [
  [/\bColour Theme\b/g, 'Color Theme'],
  [/\bColour theme\b/g, 'Color theme'],
  [/\bcolour theme\b/g, 'color theme'],
  [/\bColour\b/g, 'Color'],
  [/\bcolour\b/g, 'color'],
  [/\bColours\b/g, 'Colors'],
  [/\bcolours\b/g, 'colors'],
  [/\bOrganisation\b/g, 'Organization'],
  [/\borganisation\b/g, 'organization'],
  [/\bOrganisations\b/g, 'Organizations'],
  [/\borganisations\b/g, 'organizations'],
  [/\bAuthorise\b/g, 'Authorize'],
  [/\bauthorise\b/g, 'authorize'],
  [/\bAuthorised\b/g, 'Authorized'],
  [/\bauthorised\b/g, 'authorized'],
  [/\bCustomise\b/g, 'Customize'],
  [/\bcustomise\b/g, 'customize'],
  [/\bCustomised\b/g, 'Customized'],
  [/\bcustomised\b/g, 'customized'],
  [/\bAnalyse\b/g, 'Analyze'],
  [/\banalyse\b/g, 'analyze'],
  [/\bCancelled\b/g, 'Canceled'],
  [/\bcancelled\b/g, 'canceled'],
  [/\bCancelling\b/g, 'Canceling'],
  [/\bcancelling\b/g, 'canceling'],
  [/\bBehaviour\b/g, 'Behavior'],
  [/\bbehaviour\b/g, 'behavior'],
  [/\bCatalogue\b/g, 'Catalog'],
  [/\bcatalogue\b/g, 'catalog'],
  [/\bCentre\b/g, 'Center'],
  [/\bcentre\b/g, 'center'],
  [/\bLicence\b/g, 'License'],
  [/\blicence\b/g, 'license'],
  [/\bSynchronise\b/g, 'Synchronize'],
  [/\bsynchronise\b/g, 'synchronize'],
  [/\bSynchronised\b/g, 'Synchronized'],
  [/\bsynchronised\b/g, 'synchronized'],
  [/\bInitialisation\b/g, 'Initialization'],
  [/\binitialisation\b/g, 'initialization'],
  [/\bInitialised\b/g, 'Initialized'],
  [/\binitialised\b/g, 'initialized'],
  [/\bFavourites\b/g, 'Favorites'],
  [/\bfavourites\b/g, 'favorites'],
  [/\bSummarise\b/g, 'Summarize'],
  [/\bsummarise\b/g, 'summarize'],
  [/\bSanitise\b/g, 'Sanitize'],
  [/\bsanitise\b/g, 'sanitize'],
  [/\bSanitised\b/g, 'Sanitized'],
  [/\bsanitised\b/g, 'sanitized'],
  [/\bUnrecognised\b/g, 'Unrecognized'],
  [/\bunrecognised\b/g, 'unrecognized'],
  [/\bMinimise\b/g, 'Minimize'],
  [/\bminimise\b/g, 'minimize'],
];

export function localizeText(text: string, locale: AppLocale): string {
  let out = String(text || '');
  const rules = locale === 'en-GB' ? US_TO_UK_PAIRS : UK_TO_US_PAIRS;
  for (const [pattern, replacement] of rules) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

export function formatLocaleDate(dateInput: Date | string | number, locale: AppLocale): string {
  try {
    const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
    if (Number.isNaN(d.getTime())) return String(dateInput);
    return d.toLocaleDateString(locale, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return String(dateInput);
  }
}

export function getStoredLocale(): AppLocale {
  if (typeof window === 'undefined') return 'en-US';
  const raw = localStorage.getItem(LOCALE_STORAGE_KEY);
  return raw === 'en-GB' ? 'en-GB' : 'en-US';
}

export function applyBackendLocaleDom(locale: AppLocale) {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = locale;
  document.documentElement.setAttribute('data-app-locale', locale);
}

export function setStoredLocale(next: AppLocale) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(LOCALE_STORAGE_KEY, next);
  if (next === 'en-GB') {
    localStorage.setItem(REGION_STORAGE_KEY, 'United Kingdom');
    localStorage.setItem(WEEK_STORAGE_KEY, 'Monday');
    const curTz = localStorage.getItem(TZ_STORAGE_KEY);
    if (!curTz || curTz.includes('Pacific')) {
      localStorage.setItem(TZ_STORAGE_KEY, 'London (GMT+00:00)');
    }
  } else {
    localStorage.setItem(REGION_STORAGE_KEY, 'United States');
    localStorage.setItem(WEEK_STORAGE_KEY, 'Sunday');
    const curTz = localStorage.getItem(TZ_STORAGE_KEY);
    if (!curTz || curTz.includes('London')) {
      localStorage.setItem(TZ_STORAGE_KEY, 'Pacific (GMT-08:00)');
    }
  }
  applyBackendLocaleDom(next);
  window.dispatchEvent(new CustomEvent(LOCALE_EVENT, { detail: { locale: next } }));
}

export function useAppLocale() {
  const [locale, setLocaleState] = useState<AppLocale>('en-US');
  const [regionFormat, setRegionFormatState] = useState<string>('United States');
  const [timeZone, setTimeZoneState] = useState<string>('Pacific (GMT-08:00)');
  const [startWeekOn, setStartWeekOnState] = useState<WeekStartDay>('Sunday');

  const syncFromStorage = useCallback(() => {
    if (typeof window === 'undefined') return;
    const loc = getStoredLocale();
    setLocaleState(loc);
    setRegionFormatState(
      localStorage.getItem(REGION_STORAGE_KEY) || (loc === 'en-GB' ? 'United Kingdom' : 'United States')
    );
    setTimeZoneState(
      localStorage.getItem(TZ_STORAGE_KEY) || (loc === 'en-GB' ? 'London (GMT+00:00)' : 'Pacific (GMT-08:00)')
    );
    const wk = localStorage.getItem(WEEK_STORAGE_KEY);
    setStartWeekOnState(wk === 'Monday' || wk === 'Sunday' ? wk : loc === 'en-GB' ? 'Monday' : 'Sunday');
    applyBackendLocaleDom(loc);
  }, []);

  useEffect(() => {
    syncFromStorage();
    const handler = () => syncFromStorage();
    window.addEventListener(LOCALE_EVENT, handler);
    window.addEventListener('storage', handler);
    return () => {
      window.removeEventListener(LOCALE_EVENT, handler);
      window.removeEventListener('storage', handler);
    };
  }, [syncFromStorage]);

  const setLocale = useCallback((next: AppLocale) => {
    setStoredLocale(next);
    syncFromStorage();
  }, [syncFromStorage]);

  const setRegionFormat = useCallback((val: string) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(REGION_STORAGE_KEY, val);
      window.dispatchEvent(new CustomEvent(LOCALE_EVENT));
    }
    setRegionFormatState(val);
  }, []);

  const setTimeZone = useCallback((val: string) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(TZ_STORAGE_KEY, val);
      window.dispatchEvent(new CustomEvent(LOCALE_EVENT));
    }
    setTimeZoneState(val);
  }, []);

  const setStartWeekOn = useCallback((val: WeekStartDay) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(WEEK_STORAGE_KEY, val);
      window.dispatchEvent(new CustomEvent(LOCALE_EVENT));
    }
    setStartWeekOnState(val);
  }, []);

  const t = useCallback(
    (us: string, uk?: string) => {
      if (locale === 'en-GB') {
        return uk !== undefined ? uk : localizeText(us, 'en-GB');
      }
      return localizeText(us, 'en-US');
    },
    [locale]
  );

  const l = useCallback((text: string) => localizeText(text, locale), [locale]);

  const formatDate = useCallback(
    (dateInput: Date | string | number) => formatLocaleDate(dateInput, locale),
    [locale]
  );

  return {
    locale,
    setLocale,
    regionFormat,
    setRegionFormat,
    timeZone,
    setTimeZone,
    startWeekOn,
    setStartWeekOn,
    t,
    l,
    formatDate,
  };
}
