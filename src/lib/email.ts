/**
 * CENTRALIZED SECURE EMAIL DELIVERY INTERFACE
 * Dispatches high-fidelity, zero-jargon transactional communications using the Brevo REST API.
 */

import { getEnv } from './db';
import { logger } from "@/lib/logger";

export interface SendEmailOptions {
  to: string;
  subject: string;
  htmlContent: string;
  replyTo?: string;
  brevoApiKey?: string;
}

export async function sendEmail({ to, subject, htmlContent, replyTo, brevoApiKey }: SendEmailOptions): Promise<boolean> {
  const { logAudit } = await import('@/lib/audit');
  const activeBrevoKey = brevoApiKey || getEnv('BREVO_API_KEY') || (typeof process !== 'undefined' ? process.env?.BREVO_API_KEY : undefined);
  const finalHtml =
    /<!doctype/i.test(htmlContent) || htmlContent.includes('/icon-192.png')
      ? htmlContent
      : wrapBrandedEmailHtml({ title: subject, bodyHtml: htmlContent });
  
  // 1. Try Mailchannels Delivery Bridge First (Cloudflare Edge Outbound)
  try {
    logger.info(`[EMAIL_ROUTING] Attempting native Mailchannels edge broadcast for: ${to}`);
    const response = await fetch('https://api.mailchannels.net/tx/v1/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        personalizations: [
          {
            to: [{ email: to }]
          }
        ],
        from: {
          email: 'info@stealthrelay.com',
          name: 'StealthRelay'
        },
        subject: subject,
        content: [
          {
            type: 'text/html',
            value: finalHtml
          }
        ]
      })
    });

    if (response.ok || response.status === 202) {
      logger.info(`[EMAIL_ROUTING] Mailchannels edge broadcast succeeded for: ${to}`);
      await logAudit({
        userId: to,
        action: 'EMAIL_DISPATCH_SUCCESS',
        resourceType: 'RELAY',
        severity: 'INFO',
        details: { to, subject, provider: 'Mailchannels' }
      });
      return true;
    } else {
      const errText = await response.text().catch(() => '');
      logger.warn(`[EMAIL_ROUTING] Mailchannels rejected edge dispatch: ${response.status} - ${errText}. Attempting fallback...`);
    }
  } catch (error) {
    logger.warn('[EMAIL_ROUTING] Mailchannels transmission failed. Attempting fallback...', error);
  }

  // 2. Fallback to Brevo SMTP REST API
  if (activeBrevoKey) {
    try {
      logger.info(`[EMAIL_ROUTING] Initiating Brevo SMTP fallback transmission for: ${to}`);
      const payload = {
        sender: { name: 'StealthRelay', email: 'info@stealthrelay.com' },
        to: [{ email: to }],
        subject: subject,
        htmlContent: finalHtml
      };

      const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          'api-key': activeBrevoKey
        },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        logger.info(`[EMAIL_ROUTING] Brevo SMTP fallback transmission succeeded for: ${to}`);
        await logAudit({
          userId: to,
          action: 'EMAIL_DISPATCH_SUCCESS',
          resourceType: 'RELAY',
          severity: 'INFO',
          details: { to, subject, provider: 'Brevo' }
        });
        return true;
      }

      const errBody = await response.text().catch(() => '');
      logger.error('[EMAIL_ROUTING] Brevo SMTP fallback failed:', errBody);
    } catch (error) {
      logger.error('[EMAIL_ROUTING] Brevo SMTP fallback exception:', error);
    }
  } else {
    logger.warn('[EMAIL_ROUTING] Brevo API Key missing. Fallback path unavailable.');
  }

  await logAudit({
    userId: to,
    action: 'EMAIL_DISPATCH_FAILURE',
    resourceType: 'RELAY',
    severity: 'WARNING',
    details: { to, subject }
  });

  return false;
}

/**
 * Resolves the base origin for email image assets (logo-email.png, icon-192.png).
 */
export function resolveEmailAssetOrigin(): string {
  const configured = getEnv('NEXT_PUBLIC_APP_URL') || getEnv('AUTH_URL');
  if (configured && configured.startsWith('http')) {
    return configured.replace(/\/+$/, '');
  }
  return 'https://stealthrelay.com';
}

export function getBrandedEmailHeaderHtml(subtitle = 'Confidential Zero Trace Workspace', origin?: string): string {
  const baseUrl = (origin || resolveEmailAssetOrigin()).replace(/\/+$/, '');
  return `
    <div style="background-color: #FFFFFF; padding: 24px 32px; border-bottom: 1px solid #E5E7EB;">
      <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
        <tr>
          <td style="vertical-align: middle;">
            <a href="${baseUrl}" style="text-decoration: none; display: inline-flex; align-items: center; gap: 10px; color: #111111;">
              <img src="${baseUrl}/icon-192.png" alt="StealthRelay" width="32" height="32" style="display: inline-block; width: 32px; height: 32px; border-radius: 8px; vertical-align: middle;" />
              <span style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 18px; font-weight: 800; letter-spacing: -0.02em; color: #111111; vertical-align: middle; margin-left: 8px;">StealthRelay</span>
            </a>
          </td>
          <td align="right" style="vertical-align: middle; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #6B7280;">
            ${subtitle}
          </td>
        </tr>
      </table>
    </div>
  `;
}

export function getBrandedEmailFooterHtml(origin?: string): string {
  const baseUrl = (origin || resolveEmailAssetOrigin()).replace(/\/+$/, '');
  return `
    <div style="background-color: #FCFCFA; padding: 22px 32px; border-top: 1px solid #E5E7EB; text-align: center; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
      <p style="margin: 0 0 6px 0; font-size: 12px; font-weight: 700; color: #111111;">
        StealthRelay &mdash; Confidential Zero Trace Workspace
      </p>
      <p style="margin: 0 0 8px 0; font-size: 11px; color: #6B7280;">
        No AI. No Trace. No One Can Open It.
      </p>
      <p style="margin: 0; font-size: 10px; color: #9CA3AF;">
        &copy; ${new Date().getFullYear()} <a href="${baseUrl}" style="color: #6B7280; text-decoration: none;">StealthRelay</a> &bull; Zero-Knowledge Cryptography
      </p>
    </div>
  `;
}

export function wrapBrandedEmailHtml(opts: {
  title: string;
  subtitle?: string;
  bodyHtml: string;
  origin?: string;
}): string {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${opts.title}</title>
    </head>
    <body style="margin: 0; padding: 28px 16px; background-color: #FCFCFA; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #111111;">
      <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
        <tr>
          <td align="center">
            <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="max-width: 600px; background-color: #FFFFFF; border: 1px solid #E5E7EB; border-radius: 16px; overflow: hidden;">
              <tr>
                <td>
                  ${getBrandedEmailHeaderHtml(opts.subtitle || 'Confidential Zero Trace Workspace', opts.origin)}
                </td>
              </tr>
              <tr>
                <td style="padding: 32px;">
                  ${opts.bodyHtml}
                </td>
              </tr>
              <tr>
                <td>
                  ${getBrandedEmailFooterHtml(opts.origin)}
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;
}

/**
 * Generates the HTML structure for Mailbox Verification.
 */
export function buildVerificationEmailHtml(verificationLink: string): string {
  return wrapBrandedEmailHtml({
    title: 'Verify Your Linked Mailbox — StealthRelay',
    subtitle: 'Mailbox Verification',
    bodyHtml: `
      <h1 style="font-size: 20px; font-weight: 800; margin: 0 0 14px 0; color: #111111;">Verify your linked mailbox</h1>
      <p style="font-size: 14px; line-height: 1.6; color: #4B5563; margin: 0 0 16px 0;">
        You added this email address to your StealthRelay workspace as a destination mailbox. Confirm ownership below to start routing encrypted email relays cleanly:
      </p>
      <div style="text-align: center; margin: 28px 0;">
        <a href="${verificationLink}" style="display: inline-block; background-color: #111111; color: #FFFFFF; font-weight: 700; font-size: 13px; text-decoration: none; padding: 13px 28px; border-radius: 10px;">
          Verify Mailbox
        </a>
      </div>
      <p style="font-size: 12px; color: #6B7280; margin: 0 0 8px 0;">Direct activation URL:</p>
      <p style="font-size: 11px; font-family: monospace; color: #374151; background-color: #F9FAFB; border: 1px solid #E5E7EB; border-radius: 8px; padding: 10px; word-break: break-all; margin: 0 0 16px 0;">
        ${verificationLink}
      </p>
      <p style="font-size: 12px; color: #9CA3AF; margin: 0;">If you did not request this, you can safely ignore this message.</p>
    `,
  });
}

/**
 * Resolves the dynamic Brevo contact list ID for "Stealthrelay list" or defaults to ID 2.
 */
export async function getBrevoListId(apiKey: string): Promise<number> {
  try {
    const res = await fetch('https://api.brevo.com/v3/contacts/lists?limit=50&offset=0', {
      method: 'GET',
      headers: {
        'accept': 'application/json',
        'api-key': apiKey
      }
    });
    if (res.ok) {
      const data = await res.json() as any;
      if (data && Array.isArray(data.lists)) {
        // Search for a list named "Stealthrelay list" or similar
        const found = data.lists.find((l: any) => 
          l.name.toLowerCase().replace(/[\s_-]/g, '') === 'stealthrelaylist'
        );
        if (found) {
          logger.info(`[BREVO] Dynamically resolved "Stealthrelay list" to ID: ${found.id}`);
          return found.id;
        }
      }
    }
  } catch (err) {
    logger.error('[BREVO] Error resolving contacts list ID:', err);
  }
  return 2; // Standard fallback list ID
}

/**
 * Enrolls a target email address into the dedicated Brevo contact list.
 */
export async function syncContactToBrevo(email: string, apiKey?: string): Promise<boolean> {
  // Gracefully resolve api key if not passed explicitly
  const brevoApiKey = apiKey || getEnv("BREVO_API_KEY");
  if (!brevoApiKey) {
    logger.warn('[BREVO] API Key missing. Contact sync bypassed.');
    return false;
  }

  try {
    const listId = await getBrevoListId(brevoApiKey);
    logger.info(`[BREVO] Registering email ${email} into list ${listId}`);
    
    const response = await fetch('https://api.brevo.com/v3/contacts', {
      method: 'POST',
      headers: {
        'accept': 'application/json',
        'content-type': 'application/json',
        'api-key': brevoApiKey
      },
      body: JSON.stringify({
        email: email,
        listIds: [listId],
        updateEnabled: true
      })
    });

    if (response.ok) {
      logger.info(`[BREVO] Contact ${email} successfully synchronized to list ID ${listId}`);
      return true;
    } else {
      const errText = await response.text();
      // If contact already exists but needs list enrollment update
      if (errText.includes("already exist") || response.status === 400) {
        logger.info(`[BREVO] Contact ${email} already exists. Attempting enrollment update...`);
        try {
          const updateRes = await fetch(`https://api.brevo.com/v3/contacts/${encodeURIComponent(email)}`, {
            method: 'PUT',
            headers: {
              'accept': 'application/json',
              'content-type': 'application/json',
              'api-key': brevoApiKey
            },
            body: JSON.stringify({
              listIds: [listId]
            })
          });
          if (updateRes.ok) {
            logger.info(`[BREVO] Contact ${email} membership successfully updated.`);
            return true;
          }
        } catch (updateErr) {
          logger.error('[BREVO] Contact update request failed:', updateErr);
        }
      }
      logger.warn(`[BREVO] Contacts sync endpoint returned status ${response.status}: ${errText}`);
    }
  } catch (error) {
    logger.error('[BREVO] Contact registration exception:', error);
  }
  return false;
}

