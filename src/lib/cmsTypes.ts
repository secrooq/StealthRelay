export type CmsPublishStatus = 'published' | 'review' | 'draft' | 'trash';
export type CmsVisibility = 'public' | 'logged_in';
export type CmsEditRole = 'super_admin' | 'content_admin' | 'viewer';
export type CmsApprovalStatus = 'approved' | 'pending_review' | 'changes_requested';

export interface CmsFaqItem {
  q: string;
  a: string;
}

export interface CmsHowToStep {
  name: string;
  text: string;
}

export interface CmsGeoFact {
  fact: string;
  sourceUrl: string;
}

export interface CmsOutlineHeading {
  level: 1 | 2 | 3;
  text: string;
}

export interface CmsPageRow {
  id: string;
  title: string;
  h1_title?: string;
  slug: string;
  route_path: string;
  status: CmsPublishStatus;
  content: string;
  excerpt: string;
  hero_subtitle: string;
  featured_image?: string;
  categories?: string; // JSON array string
  tags?: string; // JSON array string
  content_language?: string;
  visibility?: CmsVisibility;
  ownership_user_id?: string;
  bylines?: string;
  published_at?: string;
  expires_at?: string;
  who_can_edit?: CmsEditRole;
  approval_status?: CmsApprovalStatus;
  approved_by?: string;
  approved_at?: string;
  content_modified?: number;
  // SEO
  meta_title: string;
  meta_description: string;
  focus_keyword: string;
  secondary_keywords?: string;
  canonical_url?: string;
  noindex: number;
  // AEO
  aeo_answer_box?: string;
  aeo_h2_questions?: number;
  aeo_faqs_json?: string;
  aeo_has_table_or_list?: number;
  aeo_speakable?: number;
  aeo_speakable_text?: string;
  aeo_howto_steps_json?: string;
  // GEO
  geo_summary?: string;
  geo_definition?: string;
  geo_facts_json?: string;
  geo_entity?: string;
  geo_quotable_line?: string;
  author_name?: string;
  author_role?: string;
  author_bio?: string;
  show_last_updated?: number;
  // Social / OG
  og_title?: string;
  og_description?: string;
  og_image: string;
  twitter_card?: 'summary' | 'summary_large_image';
  social_avatar?: string;
  sections_json?: string;
  // Computed Scores
  seo_score?: number;
  aeo_score?: number;
  geo_score?: number;
  is_core: number;
  author: string;
  created_at: string;
  updated_at: string;
}

export interface CmsPostRow {
  id: string;
  title: string;
  h1_title?: string;
  slug: string;
  status: CmsPublishStatus;
  excerpt: string;
  content: string;
  author_name: string;
  author_role?: string;
  author_bio?: string;
  featured_image: string;
  category: string;
  categories?: string; // JSON array string for multi-category support
  tags: string; // JSON array string
  content_language?: string;
  visibility?: CmsVisibility;
  ownership_user_id?: string;
  bylines?: string;
  expires_at?: string;
  who_can_edit?: CmsEditRole;
  approval_status?: CmsApprovalStatus;
  approved_by?: string;
  approved_at?: string;
  meta_title: string;
  meta_description: string;
  focus_keyword: string;
  secondary_keywords?: string;
  canonical_url?: string;
  aeo_answer_box?: string;
  aeo_h2_questions?: number;
  aeo_faqs_json?: string;
  aeo_has_table_or_list?: number;
  aeo_speakable?: number;
  aeo_speakable_text?: string;
  aeo_howto_steps_json?: string;
  geo_summary?: string;
  geo_definition?: string;
  geo_facts_json?: string;
  geo_entity?: string;
  geo_quotable_line?: string;
  show_last_updated?: number;
  og_title?: string;
  og_description?: string;
  og_image?: string;
  twitter_card?: 'summary' | 'summary_large_image';
  social_avatar?: string;
  seo_score?: number;
  aeo_score?: number;
  geo_score?: number;
  published_at: string;
  created_at: string;
  updated_at: string;
}

export interface CmsRevisionRow {
  id: string;
  entity_type: 'page' | 'post';
  entity_id: string;
  title: string;
  status: string;
  snapshot_json: string;
  saved_by: string;
  created_at: string;
}

export interface CmsFieldAuditRow {
  id: string;
  entity_type: 'page' | 'post';
  entity_id: string;
  entity_title: string;
  field_name: string;
  old_value: string;
  new_value: string;
  changed_by: string;
  changed_role: string;
  created_at: string;
}

export interface CmsMediaRow {
  id: string;
  filename: string;
  url: string;
  mime_type: string;
  size_bytes: number;
  alt_text: string;
  folder: string;
  is_uploaded: number;
  storage_backend?: string;
  storage_key?: string;
  created_at: string;
}

export interface CmsSnippetRow {
  id: string;
  name: string;
  category: 'verification' | 'analytics' | 'ads' | 'dns' | 'custom';
  placement: 'head' | 'body_start' | 'footer';
  scope: 'frontend' | 'all';
  code: string;
  description: string;
  enabled: number;
  is_system: number;
  created_at: string;
  updated_at: string;
}

export interface CmsMenuItem {
  id: string;
  label: string;
  url: string;
  type: 'page' | 'custom';
  newTab?: boolean;
  target?: '_self' | '_blank';
  cssClass?: string;
  parentId?: string;
}

export interface CmsMenuRow {
  id: string;
  name: string;
  location: string;
  items_json: string;
  updated_at: string;
}

export interface CmsRedirectRow {
  id: string;
  source_path: string;
  destination_path: string;
  status_code: number;
  rule_group?: string;
  is_active: number;
  hits: number;
  notes: string;
  created_at: string;
  updated_at?: string;
}

export interface Cms404Row {
  id: string;
  path: string;
  referrer: string;
  user_agent?: string;
  hits: number;
  resolved: number;
  last_seen_at: string;
}

export interface CmsNotFoundDesignConfig {
  badgeText: string;
  headline: string;
  message: string;
  theme: 'light' | 'dark' | 'minimal';
  primaryCtaLabel: string;
  primaryCtaUrl: string;
  secondaryCtaLabel: string;
  secondaryCtaUrl: string;
  showSearchBox: boolean;
  showQuickLinks: boolean;
  autoLog404: boolean;
}

export type BlogSidebarWidgetKey = 'search' | 'categories' | 'tags' | 'recent_posts' | 'about_cta';

export interface CmsBlogSidebarConfig {
  showSearch: boolean;
  searchTitle: string;
  searchPlaceholder: string;
  showCategories: boolean;
  categoriesTitle: string;
  showCategoryCounts: boolean;
  showTags: boolean;
  tagsTitle: string;
  showTagCounts: boolean;
  showRecentPosts: boolean;
  recentPostsTitle: string;
  recentPostsCount: number;
  showAboutCta: boolean;
  aboutTitle: string;
  aboutText: string;
  ctaLabel: string;
  ctaUrl: string;
  widgetOrder: BlogSidebarWidgetKey[];
}

export const DEFAULT_NOT_FOUND_CONFIG: CmsNotFoundDesignConfig = {
  badgeText: 'HTTP 404 • Route Not Found',
  headline: 'This encrypted route does not exist',
  message: 'The link may have moved, expired, or never existed in this Zero Trace Workspace.',
  theme: 'light',
  primaryCtaLabel: 'Return Home',
  primaryCtaUrl: '/',
  secondaryCtaLabel: 'Explore Products',
  secondaryCtaUrl: '/solutions',
  showSearchBox: true,
  showQuickLinks: true,
  autoLog404: true,
};

export const DEFAULT_BLOG_SIDEBAR_CONFIG: CmsBlogSidebarConfig = {
  showSearch: true,
  searchTitle: 'Search Briefings',
  searchPlaceholder: 'Search articles & security topics...',
  showCategories: true,
  categoriesTitle: 'Categories',
  showCategoryCounts: true,
  showTags: true,
  tagsTitle: 'Popular Tags',
  showTagCounts: false,
  showRecentPosts: true,
  recentPostsTitle: 'Recent Posts',
  recentPostsCount: 5,
  showAboutCta: true,
  aboutTitle: 'Briefing Room Intelligence',
  aboutText: 'Answer-first guides on zero-knowledge workflows, M&A security, and client-side encryption.',
  ctaLabel: 'Try it in your workspace',
  ctaUrl: '/pricing',
  widgetOrder: ['search', 'categories', 'tags', 'recent_posts', 'about_cta'],
};

export interface CmsWidgetRow {
  id: string;
  zone: string;
  title: string;
  config_json: string;
  enabled: number;
  updated_at: string;
}

export interface CmsTaxonomyRow {
  id: string;
  kind: 'category' | 'tag';
  name: string;
  slug: string;
  description: string;
  created_at: string;
}

export interface PageToFixItem {
  id: string;
  type: 'page' | 'post';
  title: string;
  path: string;
  status: string;
  seoScore?: number;
  aeoScore?: number;
  geoScore?: number;
  issues: string[];
  severity: 'high' | 'medium' | 'low';
}

export const AI_CRAWLER_BOTS = [
  'GPTBot',
  'ChatGPT-User',
  'OAI-SearchBot',
  'ClaudeBot',
  'Anthropic-AI',
  'PerplexityBot',
  'Google-Extended',
  'CCBot',
  'Bytespider',
] as const;
