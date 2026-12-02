import { z } from 'zod';

const BLOCKED_JUNK_REGEX = /^(ss|sdsd|2323|asdf|test|xxx|123|abc|qwerty|foo|bar)$/i;

function isValidHttpsUrl(urlString: string): boolean {
  if (!urlString || !urlString.trim()) return true;
  const trimmed = urlString.trim();
  if (!trimmed.startsWith('https://') && !trimmed.startsWith('http://')) return false;
  try {
    const parsed = new URL(trimmed);
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

export const passItemValidationSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, { message: 'Title must be at least 2 characters long' })
    .max(100, { message: 'Title must be under 100 characters' })
    .refine(val => !BLOCKED_JUNK_REGEX.test(val), {
      message: 'Placeholder or test title (e.g. ss, sdsd, 2323) is not permitted'
    }),
  category: z
    .string()
    .trim()
    .min(2, { message: 'Category must be at least 2 characters long' })
    .max(50, { message: 'Category must be under 50 characters' }),
  folder_id: z.string().nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(30)).optional().default([]),
  
  // Login credentials fields
  email: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine(val => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), {
      message: 'Invalid email address'
    }),
  username: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine(val => !val || val.length >= 2, {
      message: 'Username must be at least 2 characters'
    })
    .refine(val => !val || !BLOCKED_JUNK_REGEX.test(val), {
      message: 'Placeholder username (e.g. ss, sdsd, 2323) is not permitted'
    }),
  password: z.string().optional().nullable(),
  url: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine(val => !val || isValidHttpsUrl(val), {
      message: 'Website URL must be a valid https:// address (e.g. https://github.com)'
    }),
  totpSecret: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine(val => !val || /^otpauth:\/\/totp\//i.test(val) || /^[A-Z2-7=\s-]+$/i.test(val), {
      message: 'TOTP secret key must be valid Base32 (A-Z, 2-7) or an otpauth://totp/ URI'
    }),

  // Payment card fields
  cardholderName: z.string().trim().optional().nullable(),
  cardNumber: z.string().trim().optional().nullable(),
  expiry: z.string().trim().optional().nullable(),
  cvv: z.string().trim().optional().nullable(),
  billingAddress: z.string().trim().optional().nullable(),

  // Identity fields
  fullName: z.string().trim().optional().nullable(),
  phone: z.string().trim().optional().nullable(),
  address: z.string().trim().optional().nullable(),
  idNumber: z.string().trim().optional().nullable(),

  // Secrets & Notes
  secretValue: z.string().optional().nullable(),
  notes: z.string().optional().nullable()
});

export type PassItemInput = z.infer<typeof passItemValidationSchema>;

export function validatePassItem(input: unknown): { success: true; data: PassItemInput } | { success: false; error: string; fieldErrors: Record<string, string> } {
  const result = passItemValidationSchema.safeParse(input);
  if (result.success) {
    return { success: true, data: result.data };
  }

  const fieldErrors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0]?.toString() || 'form';
    if (!fieldErrors[field]) {
      fieldErrors[field] = issue.message;
    }
  }

  return {
    success: false,
    error: result.error.issues[0]?.message || 'Validation failed',
    fieldErrors
  };
}
