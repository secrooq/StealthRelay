/**
 * EMAIL TEMPLATE SYSTEM FOR STEALTH SIGN DISPATCH
 * Manages customizable transactional email invitations sent to document signers.
 */

export interface EmailTemplate {
  id: string;
  name: string;
  category: 'General' | 'Contracts' | 'HR' | 'Finance' | 'Urgent';
  subject: string;
  heading: string;
  greeting: string;
  body: string;
  buttonText: string;
  footnoteNotice?: string;
  isDefault?: boolean;
  lastModified?: number;
}

export const DEFAULT_EMAIL_TEMPLATES: EmailTemplate[] = [
  // 1. Standard Signature Request (Default)
  {
    id: 'tpl-email-standard',
    name: 'Standard Signature Request',
    category: 'General',
    subject: 'Signature Requested: "{{document_title}}" from {{sender_name}}',
    heading: 'Signature Requested for Review',
    greeting: 'Hello {{recipient_name}},',
    body: '{{sender_name}} ({{sender_email}}) has requested your legal electronic signature on "{{document_title}}". Please review the document and complete your signature before the execution deadline.',
    buttonText: 'Review & Sign Document ↗',
    footnoteNotice: 'Protected with NIST FIPS 203 ML-KEM-768 post-quantum encryption and anchored to Bitcoin Blockchain via OpenTimestamps.',
    isDefault: true,
    lastModified: Date.now() - 86400000
  },

  // 2. Urgent / Priority Contract Execution
  {
    id: 'tpl-email-urgent',
    name: 'Urgent Priority Contract Execution',
    category: 'Urgent',
    subject: 'URGENT: Time-Sensitive Signature Required for "{{document_title}}"',
    heading: 'Priority Execution Ceremony Required',
    greeting: 'Attention: {{recipient_name}},',
    body: 'This is an expedited priority execution request for "{{document_title}}". All required terms have been finalized by {{sender_name}}. Please review and sign immediately to avoid commercial closing delays.',
    buttonText: 'Complete Priority Signature ↗',
    footnoteNotice: 'Priority delivery with tamper-evident audit certificate and immediate blockchain anchoring upon execution.',
    isDefault: false,
    lastModified: Date.now() - 172800000
  },

  // 3. Executive Employment Offer Letter Welcome
  {
    id: 'tpl-email-offer',
    name: 'Executive Employment Offer Welcome',
    category: 'HR',
    subject: 'Congratulations! Your Offer Letter for "{{document_title}}" is Ready to Sign',
    heading: 'Welcome to the Team — Offer Execution',
    greeting: 'Dear {{recipient_name}},',
    body: 'We are thrilled to extend this formal offer of employment to join {{company_name}}. Please review the compensation, equity incentive, and covenants in "{{document_title}}" and sign electronically below.',
    buttonText: 'Review Offer & Sign ↗',
    footnoteNotice: 'Official executive offer ceremony. Conforms to UK Employment Rights Act and US ESIGN standards.',
    isDefault: false,
    lastModified: Date.now() - 259200000
  },

  // 4. Commercial Tax Invoice & Payment Request
  {
    id: 'tpl-email-invoice',
    name: 'Commercial Invoice & Payment Acceptance',
    category: 'Finance',
    subject: 'Commercial Invoice & Payment Authorization: "{{document_title}}"',
    heading: 'Invoice Payment & Signature Authorization',
    greeting: 'Attention Accounts Payable: {{recipient_name}},',
    body: 'Please review and authorize the commercial terms and payment requirements attached to invoice "{{document_title}}". You can complete payment and signature directly through this verified session.',
    buttonText: 'Authorize & Sign Invoice ↗',
    footnoteNotice: 'Commercial payment and cryptographic non-repudiation receipt generated automatically upon completion.',
    isDefault: false,
    lastModified: Date.now() - 345600000
  },

  // 5. Mutual Non-Disclosure Agreement (NDA)
  {
    id: 'tpl-email-nda',
    name: 'Mutual Non-Disclosure Agreement (NDA)',
    category: 'Contracts',
    subject: 'Confidential NDA Execution: "{{document_title}}"',
    heading: 'Mutual Non-Disclosure Agreement',
    greeting: 'Hello {{recipient_name}},',
    body: 'In order to establish confidential discussions and protect proprietary disclosures between {{company_name}} and your organization, please review and execute the mutual non-disclosure agreement.',
    buttonText: 'Execute Mutual NDA ↗',
    footnoteNotice: 'Bilateral trade secret protection agreement under English Law with 3-year confidentiality term.',
    isDefault: false,
    lastModified: Date.now() - 432000000
  }
];

export interface EmailRenderVariables {
  recipient_name: string;
  recipient_email?: string;
  recipient_role_label?: string;
  recipient_action_role?: string;
  access_mode_note?: string;
  private_note?: string;
  document_title: string;
  sender_name: string;
  sender_email: string;
  signing_url: string;
  company_name: string;
  envelope_id: string;
  days_to_complete?: number;
}

export type RecipientPermissionKey =
  | 'sign'
  | 'approve'
  | 'view_only'
  | 'manage_recipients'
  | 'guest_sign'
  | 'owner';

export interface RecipientPermissionMeta {
  permission: RecipientPermissionKey;
  label: string;
  badge: string;
  emailRoleLabel: string;
  emailHeading: string;
  emailBodyFallback: string;
  emailButtonText: string;
  canSign: boolean;
  canApprove: boolean;
  isViewOnly: boolean;
  canManageRecipients: boolean;
}

export function getRecipientPermissionMeta(
  actionRole?: string,
  role?: string,
  modeParam?: string | null
): RecipientPermissionMeta {
  if (modeParam === 'view' || actionRole === 'receives_copy' || role === 'viewer') {
    return {
      permission: 'view_only',
      label: 'View Only (Copy)',
      badge: 'View Only',
      emailRoleLabel: 'Copy Recipient (View Only)',
      emailHeading: 'Document Copy Shared for Your Records',
      emailBodyFallback:
        '{{sender_name}} ({{sender_email}}) has shared a copy of "{{document_title}}" with you for read-only viewing and download.',
      emailButtonText: 'View Document Copy ↗',
      canSign: false,
      canApprove: false,
      isViewOnly: true,
      canManageRecipients: false,
    };
  }

  if (actionRole === 'approver' || role === 'approver') {
    return {
      permission: 'approve',
      label: 'Can Approve',
      badge: 'Can Approve',
      emailRoleLabel: 'Approver (Approval Required)',
      emailHeading: 'Document Approval Requested',
      emailBodyFallback:
        '{{sender_name}} ({{sender_email}}) has requested your formal review and approval on "{{document_title}}". Please review and approve before the deadline.',
      emailButtonText: 'Review & Approve Document ↗',
      canSign: false,
      canApprove: true,
      isViewOnly: false,
      canManageRecipients: false,
    };
  }

  if (actionRole === 'manages_recipients') {
    return {
      permission: 'manage_recipients',
      label: 'Manage Recipients',
      badge: 'Manage Recipients',
      emailRoleLabel: 'Recipient Manager (Can Manage Recipients & Sign)',
      emailHeading: 'Recipient Management & Document Access',
      emailBodyFallback:
        '{{sender_name}} ({{sender_email}}) granted you permission to manage recipients and sign "{{document_title}}".',
      emailButtonText: 'Manage Recipients & Open Document ↗',
      canSign: true,
      canApprove: false,
      isViewOnly: false,
      canManageRecipients: true,
    };
  }

  if (actionRole === 'in_person') {
    return {
      permission: 'sign',
      label: 'In-Person Signer',
      badge: 'Can Sign',
      emailRoleLabel: 'In-Person Signer (Can Sign)',
      emailHeading: 'In-Person Signature Ready',
      emailBodyFallback:
        '{{sender_name}} ({{sender_email}}) has prepared "{{document_title}}" for your in-person signature.',
      emailButtonText: 'Open In-Person Signing ↗',
      canSign: true,
      canApprove: false,
      isViewOnly: false,
      canManageRecipients: false,
    };
  }

  if (actionRole === 'with_witness') {
    return {
      permission: 'sign',
      label: 'Sign with Witness',
      badge: 'Can Sign',
      emailRoleLabel: 'Signatory with Witness (Can Sign)',
      emailHeading: 'Signature with Witness Requested',
      emailBodyFallback:
        '{{sender_name}} ({{sender_email}}) has requested your witnessed electronic signature on "{{document_title}}".',
      emailButtonText: 'Review & Sign with Witness ↗',
      canSign: true,
      canApprove: false,
      isViewOnly: false,
      canManageRecipients: false,
    };
  }

  return {
    permission: 'sign',
    label: 'Can Sign',
    badge: 'Can Sign',
    emailRoleLabel: 'Required Signer (Can Sign)',
    emailHeading: 'Signature Requested for Review',
    emailBodyFallback:
      '{{sender_name}} ({{sender_email}}) has requested your legal electronic signature on "{{document_title}}". Please review the document and complete your signature before the execution deadline.',
    emailButtonText: 'Review & Sign Document ↗',
    canSign: true,
    canApprove: false,
    isViewOnly: false,
    canManageRecipients: false,
  };
}

/**
 * Replace placeholders like {{recipient_name}} in subject/body strings
 */
export function interpolateEmailVariables(templateText: string, vars: EmailRenderVariables): string {
  if (!templateText) return '';
  return templateText
    .replace(/\{\{recipient_name\}\}/g, vars.recipient_name || 'Signer')
    .replace(/\{\{recipient_email\}\}/g, vars.recipient_email || '')
    .replace(/\{\{recipient_role\}\}/g, vars.recipient_role_label || 'Required Signer (Can Sign)')
    .replace(/\{\{private_note\}\}/g, vars.private_note || '')
    .replace(/\{\{document_title\}\}/g, vars.document_title || 'Document')
    .replace(/\{\{sender_name\}\}/g, vars.sender_name || 'StealthRelay User')
    .replace(/\{\{sender_email\}\}/g, vars.sender_email || 'business@stealthrelay.com')
    .replace(/\{\{signing_url\}\}/g, vars.signing_url || '#')
    .replace(/\{\{company_name\}\}/g, vars.company_name || 'StealthRelay')
    .replace(/\{\{envelope_id\}\}/g, vars.envelope_id || 'env-00000')
    .replace(/\{\{days_to_complete\}\}/g, String(vars.days_to_complete || 7))
    .replace(/\{\{expiration_days\}\}/g, String(vars.days_to_complete || 7));
}

/**
 * Generate full HTML for an invitation email from template and variables
 */
export function generateInvitationEmailHtml(template: EmailTemplate, vars: EmailRenderVariables): { subject: string; html: string } {
  const subject = interpolateEmailVariables(template.subject, vars);
  const heading = interpolateEmailVariables(template.heading, vars);
  const greeting = interpolateEmailVariables(template.greeting, vars);
  const body = interpolateEmailVariables(template.body, vars);
  const buttonText = interpolateEmailVariables(template.buttonText, vars);
  const footnote = interpolateEmailVariables(template.footnoteNotice || '', vars);
  const roleLabel = vars.recipient_role_label || 'Required Signer (Can Sign)';
  const accessNote =
    vars.access_mode_note ||
    'If you sign in with a StealthRelay account, your verified email is shown on the document; you may also access this personal link directly as a Guest User.';

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${escapeEmailHtml(subject)}</title>
    </head>
    <body style="margin: 0; padding: 0; background-color: #FAF8F5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #111111;">
      <table width="100%" cellpadding="0" cellspacing="0" style="padding: 40px 20px;">
        <tr>
          <td align="center">
            <table width="100%" style="max-width: 580px; background-color: #FFFFFF; border: 1px solid #E8E5DC; border-radius: 20px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.04);">
              
              <!-- Brand Header -->
              <tr>
                <td style="padding: 22px 32px; background-color: #111111; color: #FFFFFF;">
                  <table width="100%">
                    <tr>
                      <td style="vertical-align: middle;">
                        <img src="https://stealthrelay.com/icon-192.png" alt="StealthRelay" width="26" height="26" style="display: inline-block; width: 26px; height: 26px; border-radius: 6px; vertical-align: middle; margin-right: 8px;" />
                        <span style="font-size: 16px; font-weight: 800; letter-spacing: -0.5px; vertical-align: middle;">StealthRelay &bull; Stealth Sign</span>
                        <span style="font-size: 10px; font-family: monospace; background-color: rgba(255,255,255,0.15); padding: 3px 8px; border-radius: 9999px; margin-left: 8px; vertical-align: middle;">PQC ML-KEM-768</span>
                      </td>
                      <td align="right" style="font-size: 11px; color: #AAAAAA; font-family: monospace; vertical-align: middle;">
                        CONFIDENTIAL
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>

              <!-- Main Content -->
              <tr>
                <td style="padding: 36px 32px;">
                  <div style="display: inline-block; padding: 4px 10px; border-radius: 9999px; background-color: #ECFDF5; color: #065F46; border: 1px solid #A7F3D0; font-size: 11px; font-family: monospace; font-weight: bold; margin-bottom: 12px;">
                    PERMISSION: ${escapeEmailHtml(roleLabel.toUpperCase())}
                  </div>

                  <h1 style="font-size: 20px; font-weight: 800; margin: 0 0 16px 0; color: #111111; line-height: 1.3;">
                    ${escapeEmailHtml(heading)}
                  </h1>

                  <p style="font-size: 14px; line-height: 1.6; color: #333333; margin: 0 0 16px 0;">
                    ${escapeEmailHtml(greeting)}
                  </p>

                  <p style="font-size: 14px; line-height: 1.6; color: #444444; margin: 0 0 20px 0;">
                    ${escapeEmailHtml(body)}
                  </p>

                  ${
                    vars.private_note
                      ? `<div style="background-color: #FFFBEB; border: 1px solid #FDE68A; border-radius: 12px; padding: 12px 14px; margin-bottom: 20px; font-size: 12px; color: #78350F;">
                          <strong>Private Note from Sender:</strong> ${escapeEmailHtml(vars.private_note)}
                        </div>`
                      : ''
                  }

                  <!-- Document Summary Card -->
                  <table width="100%" style="background-color: #FAF8F5; border: 1px solid #EDEBE7; border-radius: 14px; padding: 18px; margin-bottom: 24px;">
                    <tr>
                      <td>
                        <div style="font-size: 10px; font-family: monospace; text-transform: uppercase; color: #888888; font-weight: bold; margin-bottom: 4px;">
                          Document Envelope • Expires in ${vars.days_to_complete || 7} days
                        </div>
                        <div style="font-size: 15px; font-weight: 800; color: #111111;">${escapeEmailHtml(vars.document_title)}</div>
                        <div style="font-size: 11px; font-family: monospace; color: #666666; margin-top: 4px;">ID: ${escapeEmailHtml(vars.envelope_id)} • Sender: ${escapeEmailHtml(vars.sender_email)}</div>
                        <div style="font-size: 11px; font-family: monospace; color: #047857; margin-top: 4px;">Recipient: ${escapeEmailHtml(vars.recipient_email || vars.recipient_name)} • Role: ${escapeEmailHtml(roleLabel)}</div>
                      </td>
                    </tr>
                  </table>

                  <!-- Primary Action Button -->
                  <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom: 24px;">
                    <tr>
                      <td align="center">
                        <a href="${escapeEmailHtml(vars.signing_url)}" style="display: inline-block; background-color: #111111; color: #FFFFFF; font-size: 14px; font-weight: 700; text-decoration: none; padding: 14px 32px; border-radius: 12px; letter-spacing: 0.2px;">
                          ${escapeEmailHtml(buttonText)}
                        </a>
                      </td>
                    </tr>
                  </table>

                  <div style="background-color: #F6F5F3; border: 1px solid #E8E5DC; border-radius: 12px; padding: 12px 14px; margin-bottom: 20px; font-size: 11px; color: #555555; line-height: 1.5;">
                    <strong>User &amp; Guest Access:</strong> ${escapeEmailHtml(accessNote)}
                  </div>

                  <p style="font-size: 12px; color: #777777; line-height: 1.5; margin: 0 0 6px 0;">
                    Alternative link (copy and paste into your browser):
                  </p>
                  <p style="font-size: 11px; font-family: monospace; color: #555555; word-break: break-all; margin: 0 0 24px 0;">
                    ${escapeEmailHtml(vars.signing_url)}
                  </p>

                  <hr style="border: none; border-top: 1px solid #EEEEEE; margin: 24px 0;" />

                  <!-- Statutory & PQC Notice -->
                  <p style="font-size: 11px; color: #888888; line-height: 1.5; margin: 0;">
                    <strong>Security Notice:</strong> ${escapeEmailHtml(footnote)}
                  </p>
                </td>
              </tr>

              <!-- Footer -->
              <tr>
                <td style="padding: 18px 32px; background-color: #F6F5F3; border-top: 1px solid #EDEBE7; text-align: center; font-size: 11px; color: #6B7280;">
                  <strong style="color: #111111;">${escapeEmailHtml(vars.company_name)} &mdash; Confidential Zero Trace Workspace</strong><br/>
                  No AI. No Trace. No One Can Open It. &bull; &copy; ${new Date().getFullYear()} Zero-Knowledge Digital Execution.
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;

  return { subject, html };
}

function escapeEmailHtml(value?: string): string {
  if (!value) return '';
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface CompletionSignerSummary {
  name: string;
  email: string;
  company?: string;
  role?: string;
  signedAt?: number;
  signatureHash?: string;
}

export interface CompletionEmailParams {
  recipient_name: string;
  recipient_email: string;
  document_title: string;
  envelope_id: string;
  company_name?: string;
  sender_name: string;
  sender_email: string;
  verify_url: string;
  completed_at: number;
  document_sha256: string;
  merkle_root: string;
  ots_receipt_sha256: string;
  tamper_seal_hash: string;
  estimated_block: string;
  signers: CompletionSignerSummary[];
}

/**
 * Generates the Multi-Party Execution Complete & Blockchain Court Proof Certificate Email
 * dispatched to the sender and all signers once every required party has signed.
 */
export function generateCompletionEmailHtml(params: CompletionEmailParams): { subject: string; html: string } {
  const companyLabel = escapeEmailHtml(params.company_name || 'StealthRelay');
  const docTitle = escapeEmailHtml(params.document_title);
  const recipientName = escapeEmailHtml(params.recipient_name || params.recipient_email);
  const completedDateStr = new Date(params.completed_at).toUTCString();

  const subject = `Executed & Blockchain Sealed: "${params.document_title}" — All Parties Signed`;

  const signerRowsHtml = params.signers
    .map(
      (signer) => `
      <tr style="border-bottom: 1px solid #EDEBE7;">
        <td style="padding: 10px 8px; font-size: 12px; color: #111111;">
          <strong>${escapeEmailHtml(signer.name)}</strong><br />
          <span style="font-size: 11px; color: #555555; font-family: monospace;">${escapeEmailHtml(signer.email)}</span>
        </td>
        <td style="padding: 10px 8px; font-size: 11px; color: #333333;">
          ${escapeEmailHtml(signer.company || 'Counterparty')}<br />
          <span style="color: #666666;">${escapeEmailHtml(signer.role || 'Signatory')}</span>
        </td>
        <td style="padding: 10px 8px; font-size: 11px; font-family: monospace; color: #047857;">
          SIGNED<br />
          <span style="color: #555555;">${signer.signedAt ? new Date(signer.signedAt).toISOString().replace('T', ' ').slice(0, 19) + 'Z' : 'Verified'}</span>
        </td>
        <td style="padding: 10px 8px; font-size: 10px; font-family: monospace; color: #444444; word-break: break-all;">
          ${escapeEmailHtml(signer.signatureHash ? `${signer.signatureHash.slice(0, 20)}...` : 'SHA-256 Sealed')}
        </td>
      </tr>`
    )
    .join('');

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${escapeEmailHtml(subject)}</title>
    </head>
    <body style="margin: 0; padding: 0; background-color: #FAF8F5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #111111;">
      <table width="100%" cellpadding="0" cellspacing="0" style="padding: 36px 16px;">
        <tr>
          <td align="center">
            <table width="100%" style="max-width: 620px; background-color: #FFFFFF; border: 1px solid #E8E5DC; border-radius: 20px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.04);">
              <tr>
                <td style="padding: 22px 32px; background-color: #111111; color: #FFFFFF;">
                  <table width="100%">
                    <tr>
                      <td style="vertical-align: middle;">
                        <img src="https://stealthrelay.com/icon-192.png" alt="StealthRelay" width="26" height="26" style="display: inline-block; width: 26px; height: 26px; border-radius: 6px; vertical-align: middle; margin-right: 8px;" />
                        <span style="font-size: 16px; font-weight: 800; letter-spacing: -0.4px; vertical-align: middle;">${companyLabel} &bull; Stealth Sign</span>
                        <span style="font-size: 10px; font-family: monospace; background-color: rgba(16,185,129,0.2); color: #6EE7B7; border: 1px solid rgba(16,185,129,0.4); padding: 3px 8px; border-radius: 9999px; margin-left: 8px; vertical-align: middle;">OPENTIMESTAMPS SEALED</span>
                      </td>
                      <td align="right" style="font-size: 11px; color: #10B981; font-family: monospace; font-weight: bold; vertical-align: middle;">
                        100% EXECUTED
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>

              <tr>
                <td style="padding: 32px;">
                  <div style="display: inline-block; padding: 4px 10px; border-radius: 9999px; background-color: #ECFDF5; color: #065F46; border: 1px solid #A7F3D0; font-size: 11px; font-family: monospace; font-weight: bold; margin-bottom: 12px;">
                    MULTI-PARTY SIGNING COMPLETED • COURT PROOF ISSUED
                  </div>

                  <h1 style="font-size: 20px; font-weight: 800; margin: 0 0 12px 0; color: #111111; line-height: 1.3;">
                    All Required Signatures Completed for &ldquo;${docTitle}&rdquo;
                  </h1>

                  <p style="font-size: 14px; line-height: 1.6; color: #333333; margin: 0 0 20px 0;">
                    Hello ${recipientName}, every designated signatory has completed execution of <strong>${docTitle}</strong>. The finalized agreement, cryptographic field digests, and signatures have been sealed into an immutable OpenTimestamps Bitcoin Merkle tree anchored via NIST FIPS 203 ML-KEM-768 + GF(2^8) Shamir security.
                  </p>

                  <!-- Envelope Summary -->
                  <table width="100%" style="background-color: #FAF8F5; border: 1px solid #E8E5DC; border-radius: 14px; padding: 16px; margin-bottom: 20px;">
                    <tr>
                      <td style="font-size: 12px; color: #333333;">
                        <div style="font-size: 10px; font-family: monospace; text-transform: uppercase; color: #666666; font-weight: bold; margin-bottom: 4px;">Sealed Envelope Metadata</div>
                        <div><strong>Document:</strong> ${docTitle}</div>
                        <div style="font-family: monospace; font-size: 11px; margin-top: 4px;">Envelope ID: ${escapeEmailHtml(params.envelope_id)}</div>
                        <div style="font-family: monospace; font-size: 11px; margin-top: 2px;">Sender: ${escapeEmailHtml(params.sender_name)} (${escapeEmailHtml(params.sender_email)})</div>
                        <div style="font-family: monospace; font-size: 11px; margin-top: 2px;">Finalized At: ${escapeEmailHtml(completedDateStr)}</div>
                      </td>
                    </tr>
                  </table>

                  <!-- Signer Roster Table -->
                  <div style="font-size: 11px; font-family: monospace; text-transform: uppercase; font-weight: bold; color: #555555; margin-bottom: 8px;">
                    Completed Signatory Roster
                  </div>
                  <table width="100%" cellpadding="0" cellspacing="0" style="border: 1px solid #E8E5DC; border-radius: 12px; border-collapse: collapse; margin-bottom: 22px;">
                    <thead>
                      <tr style="background-color: #FAF8F5; border-bottom: 1px solid #E8E5DC; text-align: left; font-size: 10px; font-family: monospace; color: #666666; text-transform: uppercase;">
                        <th style="padding: 8px;">Signatory</th>
                        <th style="padding: 8px;">Company &amp; Role</th>
                        <th style="padding: 8px;">Status &amp; Time</th>
                        <th style="padding: 8px;">Signature Digest</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${signerRowsHtml}
                    </tbody>
                  </table>

                  <!-- Blockchain Proof Table -->
                  <div style="font-size: 11px; font-family: monospace; text-transform: uppercase; font-weight: bold; color: #555555; margin-bottom: 8px;">
                    Cryptographic &amp; Bitcoin OpenTimestamps Court Proof
                  </div>
                  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #FAF8F5; border: 1px solid #E8E5DC; border-radius: 14px; padding: 16px; margin-bottom: 24px; font-family: monospace; font-size: 11px;">
                    <tr>
                      <td style="padding: 4px 0; color: #555555;">Document SHA-256:</td>
                    </tr>
                    <tr>
                      <td style="padding: 0 0 8px 0; color: #111111; font-weight: bold; word-break: break-all;">${escapeEmailHtml(params.document_sha256)}</td>
                    </tr>
                    <tr>
                      <td style="padding: 4px 0; color: #555555;">OpenTimestamps Merkle Root:</td>
                    </tr>
                    <tr>
                      <td style="padding: 0 0 8px 0; color: #047857; font-weight: bold; word-break: break-all;">${escapeEmailHtml(params.merkle_root)}</td>
                    </tr>
                    <tr>
                      <td style="padding: 4px 0; color: #555555;">OTS Receipt SHA-256:</td>
                    </tr>
                    <tr>
                      <td style="padding: 0 0 8px 0; color: #111111; word-break: break-all;">${escapeEmailHtml(params.ots_receipt_sha256)}</td>
                    </tr>
                    <tr>
                      <td style="padding: 4px 0; color: #555555;">Tamper-Evident Digital Seal:</td>
                    </tr>
                    <tr>
                      <td style="padding: 0 0 8px 0; color: #111111; word-break: break-all;">${escapeEmailHtml(params.tamper_seal_hash)}</td>
                    </tr>
                    <tr>
                      <td style="padding: 4px 0; color: #555555;">Bitcoin Anchor Reference: <strong style="color: #111111;">${escapeEmailHtml(params.estimated_block)}</strong></td>
                    </tr>
                    <tr>
                      <td style="padding: 4px 0 0 0; color: #065F46; font-weight: bold;">Protocol: NIST FIPS 203 ML-KEM-768 + GF(2^8) SSS + OpenTimestamps RFC</td>
                    </tr>
                  </table>

                  <!-- CTA Button -->
                  <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom: 20px;">
                    <tr>
                      <td align="center">
                        <a href="${escapeEmailHtml(params.verify_url)}" style="display: inline-block; background-color: #111111; color: #FFFFFF; font-size: 13px; font-weight: 700; text-decoration: none; padding: 14px 28px; border-radius: 12px;">
                          Verify Court Proof &amp; Download .ots Receipt ↗
                        </a>
                      </td>
                    </tr>
                  </table>

                  <p style="font-size: 11px; font-family: monospace; color: #666666; word-break: break-all; margin: 0;">
                    Public Verification Certificate URL: ${escapeEmailHtml(params.verify_url)}
                  </p>
                </td>
              </tr>

              <tr>
                <td style="padding: 18px 32px; background-color: #F6F5F3; border-top: 1px solid #EDEBE7; text-align: center; font-size: 11px; color: #6B7280;">
                  <strong style="color: #111111;">${companyLabel} &mdash; Confidential Zero Trace Workspace</strong><br/>
                  No AI. No Trace. No One Can Open It. &bull; &copy; ${new Date().getFullYear()} Court-Admissible Cryptographic Execution Proof.
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;

  return { subject, html };
}
