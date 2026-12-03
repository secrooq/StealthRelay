import { DocumentSigner, SignerField } from './signCrypto';

export interface DocumentTemplate {
  id: string;
  title: string;
  category: 'Legal' | 'HR' | 'Accounting' | 'Operations';
  description: string;
  prefilledFieldCount: number;
  isSharedWithWorkspace: boolean;
  lastUsed: string;
  documentType: string;
  content: string;
  defaultSigners: DocumentSigner[];
  defaultFields: SignerField[];
}

export const REAL_LEGAL_TEMPLATES: DocumentTemplate[] = [
  // 1. Offer Letter.pdf
  {
    id: 'tpl-offer-letter-01',
    title: 'Offer Letter.pdf',
    category: 'HR',
    description: 'Formal employment offer letter detailing position, annual compensation, equity vesting, benefits, and at-will terms.',
    prefilledFieldCount: 5,
    isSharedWithWorkspace: true,
    lastUsed: 'Today',
    documentType: 'Offer Letter',
    content: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #111111; line-height: 1.6; max-width: 700px; margin: 0 auto; padding: 20px 0;">
        <div style="border-bottom: 2px solid #111111; padding-bottom: 16px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: flex-end;">
          <div>
            <h1 style="font-size: 22px; font-weight: 900; margin: 0; text-transform: uppercase; letter-spacing: -0.5px;">StealthRelay Technologies Ltd.</h1>
            <p style="font-size: 11px; color: #555555; margin: 4px 0 0 0; font-family: monospace;">128 City Road, London, EC1V 2NX, United Kingdom</p>
          </div>
          <div style="text-align: right; font-family: monospace; font-size: 11px; color: #666666;">
            <div>REF: HR-OFFER-2026-081</div>
            <div>DATE: ${new Date().toISOString().split('T')[0]}</div>
          </div>
        </div>

        <h2 style="font-size: 16px; font-weight: 800; margin-bottom: 12px; color: #111111; text-transform: uppercase; letter-spacing: 0.5px;">Formal Offer of Employment</h2>
        
        <p style="font-size: 13px; margin-bottom: 12px;">Dear <strong style="color: #111111;">Candidate</strong>,</p>
        <p style="font-size: 13px; margin-bottom: 16px;">We are delighted to extend this formal offer of employment to join StealthRelay Technologies Ltd. (&ldquo;Company&rdquo;). This document sets forth the terms and conditions of your proposed position.</p>

        <div style="background-color: #F8F9FA; border: 1px solid #E9ECEF; border-radius: 8px; padding: 16px; margin-bottom: 20px;">
          <table style="width: 100%; font-size: 12px; border-collapse: collapse;">
            <tr style="border-bottom: 1px solid #E9ECEF;"><td style="padding: 6px 0; font-weight: bold; width: 35%;">Position Title:</td><td style="padding: 6px 0;">Senior Cryptographic Systems Engineer</td></tr>
            <tr style="border-bottom: 1px solid #E9ECEF;"><td style="padding: 6px 0; font-weight: bold;">Reporting To:</td><td style="padding: 6px 0;">VP of Engineering</td></tr>
            <tr style="border-bottom: 1px solid #E9ECEF;"><td style="padding: 6px 0; font-weight: bold;">Commencement Date:</td><td style="padding: 6px 0;">First Monday of upcoming month</td></tr>
            <tr style="border-bottom: 1px solid #E9ECEF;"><td style="padding: 6px 0; font-weight: bold;">Base Compensation:</td><td style="padding: 6px 0; font-family: monospace; font-weight: bold;">$135,000.00 USD per annum (paid semi-monthly)</td></tr>
            <tr><td style="padding: 6px 0; font-weight: bold;">Equity Incentive:</td><td style="padding: 6px 0;">25,000 Stock Options (4-year vesting with 1-year cliff)</td></tr>
          </table>
        </div>

        <h3 style="font-size: 13px; font-weight: 700; margin: 16px 0 6px 0; text-transform: uppercase;">1. At-Will Employment &amp; Duties</h3>
        <p style="font-size: 12px; color: #333333; margin-bottom: 12px;">Your employment with the Company is for no specified period and constitutes at-will employment. You are free to resign at any time, for any reason, and the Company retains the same right to terminate employment at any time in accordance with applicable labor standards.</p>

        <h3 style="font-size: 13px; font-weight: 700; margin: 16px 0 6px 0; text-transform: uppercase;">2. Benefits &amp; Paid Time Off</h3>
        <p style="font-size: 12px; color: #333333; margin-bottom: 12px;">You will be eligible to participate in comprehensive medical, dental, and vision insurance schemes, as well as 25 calendar days of paid time off (PTO) annually plus standard public holidays.</p>

        <h3 style="font-size: 13px; font-weight: 700; margin: 16px 0 6px 0; text-transform: uppercase;">3. Acceptance &amp; Execution</h3>
        <p style="font-size: 12px; color: #333333; margin-bottom: 24px;">To accept this offer, please affix your digital signature below. This offer remains valid for seven (7) calendar days from receipt.</p>

        <div style="margin-top: 36px; padding-top: 16px; border-top: 1px solid #CCCCCC; display: grid; grid-template-columns: 1fr 1fr; gap: 32px;">
          <div>
            <p style="font-size: 11px; font-weight: bold; text-transform: uppercase; margin-bottom: 24px;">For StealthRelay Technologies Ltd.:</p>
            <div style="border-bottom: 1px solid #111111; height: 32px; margin-bottom: 6px;"></div>
            <p style="font-size: 11px; margin: 0; font-weight: bold;">Director of Human Resources</p>
            <p style="font-size: 10px; color: #666666; margin: 2px 0 0 0;">StealthRelay Legal Enclave</p>
          </div>
          <div>
            <p style="font-size: 11px; font-weight: bold; text-transform: uppercase; margin-bottom: 24px;">Candidate Acceptance &amp; Signature:</p>
            <div style="border-bottom: 1px solid #111111; height: 32px; margin-bottom: 6px;"></div>
            <p style="font-size: 11px; margin: 0; font-weight: bold;">Candidate Name</p>
            <p style="font-size: 10px; color: #666666; margin: 2px 0 0 0;">Verified Electronic Execution</p>
          </div>
        </div>
      </div>
    `,
    defaultSigners: [
      { id: 'sig-hr', name: 'Director of HR', email: 'hr@stealthrelay.com', role: 'Employer', status: 'pending', authType: 'email_otp' },
      { id: 'sig-cand', name: 'Selected Candidate', email: 'candidate@domain.com', role: 'Employee', status: 'pending', authType: 'email_otp' }
    ],
    defaultFields: [
      { id: 'f-off-1', type: 'signature', signerId: 'sig-hr', page: 1, x: 10, y: 82, width: 24, height: 6, required: true },
      { id: 'f-off-2', type: 'signature', signerId: 'sig-cand', page: 1, x: 55, y: 82, width: 24, height: 6, required: true },
      { id: 'f-off-3', type: 'date', signerId: 'sig-hr', page: 1, x: 10, y: 90, width: 16, height: 5, value: '2026-11-12' },
      { id: 'f-off-4', type: 'date', signerId: 'sig-cand', page: 1, x: 55, y: 90, width: 16, height: 5, value: '2026-11-12' }
    ]
  },

  // 2. Executive Employment Offer & IP Assignment
  {
    id: 'tpl-exec-offer-02',
    title: 'Executive Employment Offer & IP Assignment',
    category: 'HR',
    description: 'Comprehensive C-level employment agreement with Proprietary Information and Inventions Assignment (PIIA), non-compete, and confidentiality.',
    prefilledFieldCount: 5,
    isSharedWithWorkspace: true,
    lastUsed: 'Yesterday',
    documentType: 'Employment Offer',
    content: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #111111; line-height: 1.6; max-width: 700px; margin: 0 auto; padding: 20px 0;">
        <div style="border-bottom: 2px solid #111111; padding-bottom: 16px; margin-bottom: 20px; text-align: center;">
          <h1 style="font-size: 20px; font-weight: 900; margin: 0; text-transform: uppercase; letter-spacing: -0.3px;">Executive Employment Agreement &amp; IP Assignment</h1>
          <p style="font-size: 11px; color: #555555; margin: 4px 0 0 0; font-family: monospace;">StealthRelay Sovereign Infrastructure • Executive Governance Division</p>
        </div>

        <p style="font-size: 12px; margin-bottom: 12px;">This Executive Employment and Intellectual Property Assignment Agreement (&ldquo;Agreement&rdquo;) is entered into between <strong style="color: #111111;">StealthRelay Technologies Ltd.</strong> (&ldquo;Company&rdquo;) and <strong style="color: #111111;">Executive Appointee</strong> (&ldquo;Executive&rdquo;).</p>

        <h3 style="font-size: 12px; font-weight: 700; margin: 14px 0 4px 0; text-transform: uppercase;">1. Executive Office &amp; Responsibilities</h3>
        <p style="font-size: 12px; color: #333333; margin-bottom: 10px;">Executive shall serve as <strong>Vice President of Infrastructure &amp; Security</strong>, exercising fiduciary diligence, strategic leadership, and overall direction over the Company's post-quantum zero-knowledge enclaves.</p>

        <h3 style="font-size: 12px; font-weight: 700; margin: 14px 0 4px 0; text-transform: uppercase;">2. Total Executive Compensation</h3>
        <p style="font-size: 12px; color: #333333; margin-bottom: 10px;">Company shall pay Executive an annual base salary of <strong>$185,000.00 USD</strong>, subject to standard deductions, payable semi-monthly, plus an annual performance incentive bonus targeted at 25% of base salary upon milestone achievement.</p>

        <h3 style="font-size: 12px; font-weight: 700; margin: 14px 0 4px 0; text-transform: uppercase;">3. Proprietary Information &amp; Inventions Assignment (PIIA)</h3>
        <p style="font-size: 12px; color: #333333; margin-bottom: 10px;">Executive hereby assigns and transfers exclusively to the Company all worldwide right, title, and interest in and to any and all inventions, patents, codebases, cryptographic protocols, trade secrets, and designs conceived or developed during tenure, whether during work hours or using Company assets.</p>

        <h3 style="font-size: 12px; font-weight: 700; margin: 14px 0 4px 0; text-transform: uppercase;">4. Non-Solicitation &amp; Restrictive Covenants</h3>
        <p style="font-size: 12px; color: #333333; margin-bottom: 16px;">For twelve (12) months following termination of employment for any reason, Executive covenants not to directly or indirectly solicit, recruit, or entice away any employee, contractor, or commercial partner of the Company.</p>

        <div style="margin-top: 32px; padding-top: 16px; border-top: 1px solid #CCCCCC; display: grid; grid-template-columns: 1fr 1fr; gap: 32px;">
          <div>
            <p style="font-size: 11px; font-weight: bold; text-transform: uppercase; margin-bottom: 24px;">For Company: Chief Executive Officer</p>
            <div style="border-bottom: 1px solid #111111; height: 32px; margin-bottom: 6px;"></div>
            <p style="font-size: 11px; margin: 0; font-weight: bold;">Chief Executive Officer</p>
          </div>
          <div>
            <p style="font-size: 11px; font-weight: bold; text-transform: uppercase; margin-bottom: 24px;">Executive Appointee &amp; Assignor</p>
            <div style="border-bottom: 1px solid #111111; height: 32px; margin-bottom: 6px;"></div>
            <p style="font-size: 11px; margin: 0; font-weight: bold;">Executive Signature</p>
          </div>
        </div>
      </div>
    `,
    defaultSigners: [
      { id: 'sig-ceo', name: 'Chief Executive Officer', email: 'ceo@stealthrelay.com', role: 'Company', status: 'pending', authType: 'email_otp' },
      { id: 'sig-exec', name: 'Executive Appointee', email: 'executive@candidate.io', role: 'Executive', status: 'pending', authType: 'email_otp' }
    ],
    defaultFields: [
      { id: 'f-exe-1', type: 'signature', signerId: 'sig-ceo', page: 1, x: 10, y: 80, width: 24, height: 6, required: true },
      { id: 'f-exe-2', type: 'signature', signerId: 'sig-exec', page: 1, x: 55, y: 80, width: 24, height: 6, required: true },
      { id: 'f-exe-4', type: 'date', signerId: 'sig-ceo', page: 1, x: 10, y: 88, width: 16, height: 5, value: '2026-11-12' },
      { id: 'f-exe-5', type: 'date', signerId: 'sig-exec', page: 1, x: 55, y: 88, width: 16, height: 5, value: '2026-11-12' }
    ]
  },

  // 3. Independent Contractor Consulting Agreement
  {
    id: 'tpl-consulting-03',
    title: 'Independent Contractor Consulting Agreement',
    category: 'Operations',
    description: 'Statement of work (SOW) contractor contract with deliverable acceptance criteria, tax indemnification, and IP work-made-for-hire.',
    prefilledFieldCount: 5,
    isSharedWithWorkspace: true,
    lastUsed: '3 days ago',
    documentType: 'Consulting Agreement',
    content: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #111111; line-height: 1.6; max-width: 700px; margin: 0 auto; padding: 20px 0;">
        <div style="border-bottom: 2px solid #111111; padding-bottom: 16px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-end;">
          <div>
            <h1 style="font-size: 20px; font-weight: 900; margin: 0; text-transform: uppercase;">Independent Consulting Agreement</h1>
            <p style="font-size: 11px; color: #555555; margin: 4px 0 0 0; font-family: monospace;">Milestone-Based Specialized Technical Retainer</p>
          </div>
          <div style="text-align: right; font-family: monospace; font-size: 11px; color: #666666;">
            <div>AGR-CON-2026-44</div>
          </div>
        </div>

        <p style="font-size: 12px; margin-bottom: 12px;">This Consulting Agreement (&ldquo;Agreement&rdquo;) is entered into between <strong style="color: #111111;">StealthRelay Ltd.</strong> (&ldquo;Client&rdquo;) and <strong style="color: #111111;">Contractor Specialist</strong> (&ldquo;Consultant&rdquo;).</p>

        <h3 style="font-size: 12px; font-weight: 700; margin: 14px 0 4px 0; text-transform: uppercase;">1. Scope of Engagement &amp; Deliverables</h3>
        <p style="font-size: 12px; color: #333333; margin-bottom: 10px;">Consultant shall furnish technical advisory services, including cryptographic protocol review, penetration test remediation, and formal compliance auditing as defined in Statement of Work #1.</p>

        <h3 style="font-size: 12px; font-weight: 700; margin: 14px 0 4px 0; text-transform: uppercase;">2. Fees &amp; Invoicing Terms</h3>
        <p style="font-size: 12px; color: #333333; margin-bottom: 10px;">Client shall pay Consultant a fixed fee of <strong>$12,500.00 USD per milestone</strong> upon formal written acceptance of deliverables. Invoices are settled Net-15 via electronic bank transfer.</p>

        <h3 style="font-size: 12px; font-weight: 700; margin: 14px 0 4px 0; text-transform: uppercase;">3. Independent Contractor Status &amp; Taxes</h3>
        <p style="font-size: 12px; color: #333333; margin-bottom: 10px;">Consultant is an independent contractor, not an employee. Consultant maintains sole responsibility for all tax withholdings, contributions, social insurances, and corporate registrations.</p>

        <h3 style="font-size: 12px; font-weight: 700; margin: 14px 0 4px 0; text-transform: uppercase;">4. Work Made for Hire &amp; IP</h3>
        <p style="font-size: 12px; color: #333333; margin-bottom: 16px;">All work products, source code, whitepapers, and architectures produced under this Agreement are deemed works-made-for-hire and belong exclusively to the Client.</p>

        <div style="margin-top: 32px; padding-top: 16px; border-top: 1px solid #CCCCCC; display: grid; grid-template-columns: 1fr 1fr; gap: 32px;">
          <div>
            <p style="font-size: 11px; font-weight: bold; text-transform: uppercase; margin-bottom: 24px;">For Client: StealthRelay Ltd.</p>
            <div style="border-bottom: 1px solid #111111; height: 32px; margin-bottom: 6px;"></div>
            <p style="font-size: 11px; margin: 0; font-weight: bold;">VP of Engineering</p>
          </div>
          <div>
            <p style="font-size: 11px; font-weight: bold; text-transform: uppercase; margin-bottom: 24px;">Consultant / Specialist</p>
            <div style="border-bottom: 1px solid #111111; height: 32px; margin-bottom: 6px;"></div>
            <p style="font-size: 11px; margin: 0; font-weight: bold;">Authorized Consultant Signature</p>
          </div>
        </div>
      </div>
    `,
    defaultSigners: [
      { id: 'sig-cli', name: 'VP of Engineering', email: 'eng@stealthrelay.com', role: 'Client', status: 'pending', authType: 'email_otp' },
      { id: 'sig-con', name: 'Contract Specialist', email: 'consultant@agency.io', role: 'Consultant', status: 'pending', authType: 'email_otp' }
    ],
    defaultFields: [
      { id: 'f-con-1', type: 'signature', signerId: 'sig-cli', page: 1, x: 10, y: 80, width: 24, height: 6, required: true },
      { id: 'f-con-2', type: 'signature', signerId: 'sig-con', page: 1, x: 55, y: 80, width: 24, height: 6, required: true },
      { id: 'f-con-3', type: 'date', signerId: 'sig-cli', page: 1, x: 10, y: 88, width: 16, height: 5, value: '2026-11-12' },
      { id: 'f-con-4', type: 'date', signerId: 'sig-con', page: 1, x: 55, y: 88, width: 16, height: 5, value: '2026-11-12' }
    ]
  },

  // 4. Mutual Non-Disclosure Agreement (NDA)
  {
    id: 'tpl-nda-04',
    title: 'Mutual Non-Disclosure Agreement (NDA)',
    category: 'Legal',
    description: 'Bilateral trade secret protection agreement covering proprietary source code, cryptographic designs, and business roadmaps.',
    prefilledFieldCount: 5,
    isSharedWithWorkspace: true,
    lastUsed: 'Today',
    documentType: 'NDA',
    content: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #111111; line-height: 1.6; max-width: 700px; margin: 0 auto; padding: 20px 0;">
        <div style="border-bottom: 2px solid #111111; padding-bottom: 16px; margin-bottom: 20px; text-align: center;">
          <h1 style="font-size: 20px; font-weight: 900; margin: 0; text-transform: uppercase;">Mutual Non-Disclosure Agreement</h1>
          <p style="font-size: 11px; color: #555555; margin: 4px 0 0 0; font-family: monospace;">Bilateral Confidentiality &amp; Trade Secret Safeguard</p>
        </div>

        <p style="font-size: 12px; margin-bottom: 12px;">This Mutual Non-Disclosure Agreement (&ldquo;Agreement&rdquo;) is entered into by and between <strong style="color: #111111;">StealthRelay</strong> (&ldquo;Disclosing Party&rdquo;) and the designated counterparty company (&ldquo;Receiving Party&rdquo;).</p>

        <h3 style="font-size: 12px; font-weight: 700; margin: 14px 0 4px 0; text-transform: uppercase;">1. Definition of Confidential Information</h3>
        <p style="font-size: 12px; color: #333333; margin-bottom: 10px;">&ldquo;Confidential Information&rdquo; encompasses all non-public technical, cryptographic, financial, business, and software materials disclosed by either party, including source code, algorithms, and architecture designs.</p>

        <h3 style="font-size: 12px; font-weight: 700; margin: 14px 0 4px 0; text-transform: uppercase;">2. Obligations of Non-Disclosure</h3>
        <p style="font-size: 12px; color: #333333; margin-bottom: 10px;">Each party agrees to safeguard Confidential Information using the same degree of care (and not less than reasonable care) as it employs for its own trade secrets, and agrees not to disclose such information to third parties without prior written consent.</p>

        <h3 style="font-size: 12px; font-weight: 700; margin: 14px 0 4px 0; text-transform: uppercase;">3. Duration of Safeguards</h3>
        <p style="font-size: 12px; color: #333333; margin-bottom: 10px;">These confidentiality obligations shall persist for a period of three (3) years from the date of disclosure; provided, however, that trade secrets shall be preserved indefinitely.</p>

        <h3 style="font-size: 12px; font-weight: 700; margin: 14px 0 4px 0; text-transform: uppercase;">4. Governing Law &amp; Injunction Relief</h3>
        <p style="font-size: 12px; color: #333333; margin-bottom: 16px;">This Agreement is governed by the laws of England and Wales. Parties acknowledge that money damages alone may be inadequate for breach, conferring the right to seek injunctive relief.</p>

        <div style="margin-top: 32px; padding-top: 16px; border-top: 1px solid #CCCCCC; display: grid; grid-template-columns: 1fr 1fr; gap: 32px;">
          <div>
            <p style="font-size: 11px; font-weight: bold; text-transform: uppercase; margin-bottom: 24px;">For Disclosing Party: StealthRelay</p>
            <div style="border-bottom: 1px solid #111111; height: 32px; margin-bottom: 6px;"></div>
            <p style="font-size: 11px; margin: 0; font-weight: bold;">Authorized Legal Counsel</p>
          </div>
          <div>
            <p style="font-size: 11px; font-weight: bold; text-transform: uppercase; margin-bottom: 24px;">For Receiving Party: Counterparty</p>
            <div style="border-bottom: 1px solid #111111; height: 32px; margin-bottom: 6px;"></div>
            <p style="font-size: 11px; margin: 0; font-weight: bold;">Authorized Executive Representative</p>
          </div>
        </div>
      </div>
    `,
    defaultSigners: [
      { id: 'sig-nda-1', name: 'Legal Counsel', email: 'legal@stealthrelay.com', role: 'Disclosing Party', status: 'pending', authType: 'email_otp' },
      { id: 'sig-nda-2', name: 'Authorized Counterparty', email: 'counsel@partnercorp.com', role: 'Receiving Party', status: 'pending', authType: 'email_otp' }
    ],
    defaultFields: [
      { id: 'f-nda-1', type: 'signature', signerId: 'sig-nda-1', page: 1, x: 10, y: 80, width: 24, height: 6, required: true },
      { id: 'f-nda-2', type: 'signature', signerId: 'sig-nda-2', page: 1, x: 55, y: 80, width: 24, height: 6, required: true },
      { id: 'f-nda-3', type: 'date', signerId: 'sig-nda-1', page: 1, x: 10, y: 88, width: 16, height: 5, value: '2026-11-12' },
      { id: 'f-nda-4', type: 'date', signerId: 'sig-nda-2', page: 1, x: 55, y: 88, width: 16, height: 5, value: '2026-11-12' }
    ]
  },

  // 5. Purchase order
  {
    id: 'tpl-po-05',
    title: 'Purchase Order.pdf',
    category: 'Accounting',
    description: 'Commercial procurement purchase order with itemized equipment delivery, shipping terms, and buyer/vendor acknowledgments.',
    prefilledFieldCount: 5,
    isSharedWithWorkspace: true,
    lastUsed: '4 days ago',
    documentType: 'Purchase Order',
    content: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #111111; line-height: 1.6; max-width: 700px; margin: 0 auto; padding: 20px 0;">
        <div style="border-bottom: 2px solid #111111; padding-bottom: 16px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-start;">
          <div>
            <h1 style="font-size: 22px; font-weight: 900; margin: 0; text-transform: uppercase;">COMMERCIAL PURCHASE ORDER</h1>
            <p style="font-size: 11px; color: #555555; margin: 4px 0 0 0; font-family: monospace;">StealthRelay Sovereign Procurement Division</p>
          </div>
          <div style="text-align: right; font-family: monospace; font-size: 11px;">
            <div style="font-weight: bold; font-size: 13px; color: #111111;">PO NUMBER: PO-2026-8891</div>
            <div style="color: #666666;">DATE: ${new Date().toISOString().split('T')[0]}</div>
            <div style="color: #666666;">TERMS: Net 30</div>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px; font-size: 12px;">
          <div style="background-color: #F8F9FA; border: 1px solid #E9ECEF; padding: 12px; border-radius: 8px;">
            <div style="font-weight: bold; font-size: 10px; text-transform: uppercase; color: #666666; margin-bottom: 4px;">Buyer Information</div>
            <div><strong>StealthRelay Technologies Ltd.</strong></div>
            <div>128 City Road, London, EC1V 2NX</div>
            <div>procurement@stealthrelay.com</div>
          </div>
          <div style="background-color: #F8F9FA; border: 1px solid #E9ECEF; padding: 12px; border-radius: 8px;">
            <div style="font-weight: bold; font-size: 10px; text-transform: uppercase; color: #666666; margin-bottom: 4px;">Vendor Details</div>
            <div><strong>Hardware Enclave Security Corp.</strong></div>
            <div>Silicon Alley Tech Center, Zurich, Switzerland</div>
            <div>sales@hardwarevendor.com</div>
          </div>
        </div>

        <table style="width: 100%; font-size: 12px; border-collapse: collapse; margin-bottom: 20px;">
          <thead>
            <tr style="background-color: #111111; color: #FFFFFF;">
              <th style="padding: 8px; text-align: left; width: 50%;">Item &amp; Description</th>
              <th style="padding: 8px; text-align: center; width: 15%;">Qty</th>
              <th style="padding: 8px; text-align: right; width: 15%;">Unit Price</th>
              <th style="padding: 8px; text-align: right; width: 20%;">Total</th>
            </tr>
          </thead>
          <tbody>
            <tr style="border-bottom: 1px solid #E9ECEF;">
              <td style="padding: 8px;">HSM Enterprise Hardware Enclave Module (FIPS 140-3 Level 4)</td>
              <td style="padding: 8px; text-align: center;">4</td>
              <td style="padding: 8px; text-align: right; font-family: monospace;">$4,500.00</td>
              <td style="padding: 8px; text-align: right; font-family: monospace; font-weight: bold;">$18,000.00</td>
            </tr>
            <tr style="border-bottom: 1px solid #E9ECEF;">
              <td style="padding: 8px;">Encrypted Key Injection Rackmount Server Enclosure</td>
              <td style="padding: 8px; text-align: center;">2</td>
              <td style="padding: 8px; text-align: right; font-family: monospace;">$3,200.00</td>
              <td style="padding: 8px; text-align: right; font-family: monospace; font-weight: bold;">$6,400.00</td>
            </tr>
            <tr style="border-bottom: 1px solid #E9ECEF;">
              <td style="padding: 8px;">Zero-Knowledge Cryptographic Microcode Firmware License</td>
              <td style="padding: 8px; text-align: center;">1</td>
              <td style="padding: 8px; text-align: right; font-family: monospace;">$5,600.00</td>
              <td style="padding: 8px; text-align: right; font-family: monospace; font-weight: bold;">$5,600.00</td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td colspan="3" style="padding: 10px 8px; text-align: right; font-weight: bold;">TOTAL PURCHASE ORDER:</td>
              <td style="padding: 10px 8px; text-align: right; font-family: monospace; font-weight: 900; font-size: 14px; color: #111111;">$30,000.00 USD</td>
            </tr>
          </tfoot>
        </table>

        <div style="margin-top: 32px; padding-top: 16px; border-top: 1px solid #CCCCCC; display: grid; grid-template-columns: 1fr 1fr; gap: 32px;">
          <div>
            <p style="font-size: 11px; font-weight: bold; text-transform: uppercase; margin-bottom: 24px;">Buyer Authorization (StealthRelay):</p>
            <div style="border-bottom: 1px solid #111111; height: 32px; margin-bottom: 6px;"></div>
            <p style="font-size: 11px; margin: 0; font-weight: bold;">Procurement Manager</p>
          </div>
          <div>
            <p style="font-size: 11px; font-weight: bold; text-transform: uppercase; margin-bottom: 24px;">Vendor Order Acceptance:</p>
            <div style="border-bottom: 1px solid #111111; height: 32px; margin-bottom: 6px;"></div>
            <p style="font-size: 11px; margin: 0; font-weight: bold;">Authorized Sales Representative</p>
          </div>
        </div>
      </div>
    `,
    defaultSigners: [
      { id: 'sig-po-buy', name: 'Procurement Officer', email: 'procurement@stealthrelay.com', role: 'Buyer', status: 'pending', authType: 'email_otp' },
      { id: 'sig-po-ven', name: 'Vendor Representative', email: 'sales@hardwarevendor.com', role: 'Vendor', status: 'pending', authType: 'email_otp' }
    ],
    defaultFields: [
      { id: 'f-po-1', type: 'signature', signerId: 'sig-po-buy', page: 1, x: 10, y: 80, width: 24, height: 6, required: true },
      { id: 'f-po-2', type: 'signature', signerId: 'sig-po-ven', page: 1, x: 55, y: 80, width: 24, height: 6, required: true },
      { id: 'f-po-3', type: 'date', signerId: 'sig-po-buy', page: 1, x: 10, y: 88, width: 16, height: 5, value: '2026-11-12' },
      { id: 'f-po-4', type: 'date', signerId: 'sig-po-ven', page: 1, x: 55, y: 88, width: 16, height: 5, value: '2026-11-12' }
    ]
  },

  // 6. Partnership agreement
  {
    id: 'tpl-partnership-06',
    title: 'Partnership Agreement',
    category: 'Legal',
    description: 'Commercial strategic alliance and revenue-sharing agreement outlining intellectual property rights, marketing, and cross-platform integrations.',
    prefilledFieldCount: 5,
    isSharedWithWorkspace: true,
    lastUsed: '5 days ago',
    documentType: 'Partnership Agreement',
    content: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #111111; line-height: 1.6; max-width: 700px; margin: 0 auto; padding: 20px 0;">
        <div style="border-bottom: 2px solid #111111; padding-bottom: 16px; margin-bottom: 20px; text-align: center;">
          <h1 style="font-size: 20px; font-weight: 900; margin: 0; text-transform: uppercase;">Strategic Alliance &amp; Partnership Agreement</h1>
          <p style="font-size: 11px; color: #555555; margin: 4px 0 0 0; font-family: monospace;">Global Cryptographic Co-Development &amp; Commercialization</p>
        </div>

        <p style="font-size: 12px; margin-bottom: 12px;">This Strategic Partnership Agreement (&ldquo;Agreement&rdquo;) is entered into by and between <strong style="color: #111111;">StealthRelay Technologies Ltd.</strong> (&ldquo;Partner A&rdquo;) and <strong style="color: #111111;">Strategic Alliance Group Corp.</strong> (&ldquo;Partner B&rdquo;).</p>

        <h3 style="font-size: 12px; font-weight: 700; margin: 14px 0 4px 0; text-transform: uppercase;">1. Purpose &amp; Scope of Alliance</h3>
        <p style="font-size: 12px; color: #333333; margin-bottom: 10px;">The Parties intend to collaboratively develop, integrate, and commercially distribute privacy-preserving electronic signature and verifiable credentials solutions across enterprise sectors.</p>

        <h3 style="font-size: 12px; font-weight: 700; margin: 14px 0 4px 0; text-transform: uppercase;">2. Commercial Revenue Sharing</h3>
        <p style="font-size: 12px; color: #333333; margin-bottom: 10px;">Net revenues derived from jointly originated enterprise subscriptions shall be apportioned <strong>70% to Partner A</strong> and <strong>30% to Partner B</strong>, calculated and distributed quarterly accompanied by certified audit logs.</p>

        <h3 style="font-size: 12px; font-weight: 700; margin: 14px 0 4px 0; text-transform: uppercase;">3. Background &amp; Foreground Intellectual Property</h3>
        <p style="font-size: 12px; color: #333333; margin-bottom: 10px;">Each Party retains exclusive ownership of its pre-existing intellectual property. Newly developed joint IP shall be co-owned, with perpetual cross-licensing granted to each Party without royalty obligations.</p>

        <h3 style="font-size: 12px; font-weight: 700; margin: 14px 0 4px 0; text-transform: uppercase;">4. Term &amp; Dispute Resolution</h3>
        <p style="font-size: 12px; color: #333333; margin-bottom: 16px;">This Agreement remains in effect for two (2) years and renews automatically unless terminated with 60 days written notice. Any controversies shall be submitted to confidential arbitration under LCIA rules.</p>

        <div style="margin-top: 32px; padding-top: 16px; border-top: 1px solid #CCCCCC; display: grid; grid-template-columns: 1fr 1fr; gap: 32px;">
          <div>
            <p style="font-size: 11px; font-weight: bold; text-transform: uppercase; margin-bottom: 24px;">For Partner A: StealthRelay Technologies</p>
            <div style="border-bottom: 1px solid #111111; height: 32px; margin-bottom: 6px;"></div>
            <p style="font-size: 11px; margin: 0; font-weight: bold;">Managing Director</p>
          </div>
          <div>
            <p style="font-size: 11px; font-weight: bold; text-transform: uppercase; margin-bottom: 24px;">For Partner B: Strategic Alliance Group</p>
            <div style="border-bottom: 1px solid #111111; height: 32px; margin-bottom: 6px;"></div>
            <p style="font-size: 11px; margin: 0; font-weight: bold;">Chief Executive Officer</p>
          </div>
        </div>
      </div>
    `,
    defaultSigners: [
      { id: 'sig-pa', name: 'Managing Director', email: 'director@stealthrelay.com', role: 'Partner A', status: 'pending', authType: 'email_otp' },
      { id: 'sig-pb', name: 'Alliance Partner CEO', email: 'founder@alliancegroup.com', role: 'Partner B', status: 'pending', authType: 'email_otp' }
    ],
    defaultFields: [
      { id: 'f-prt-1', type: 'signature', signerId: 'sig-pa', page: 1, x: 10, y: 80, width: 24, height: 6, required: true },
      { id: 'f-prt-2', type: 'signature', signerId: 'sig-pb', page: 1, x: 55, y: 80, width: 24, height: 6, required: true },
      { id: 'f-prt-3', type: 'date', signerId: 'sig-pa', page: 1, x: 10, y: 88, width: 16, height: 5, value: '2026-11-12' },
      { id: 'f-prt-4', type: 'date', signerId: 'sig-pb', page: 1, x: 55, y: 88, width: 16, height: 5, value: '2026-11-12' }
    ]
  },

  // 7. One professional invoice and payment receipt
  {
    id: 'tpl-invoice-07',
    title: 'One professional invoice and payment receipt',
    category: 'Accounting',
    description: 'Itemized commercial tax invoice and verified cryptographic settlement receipt with VAT calculations and officer signature.',
    prefilledFieldCount: 5,
    isSharedWithWorkspace: true,
    lastUsed: 'Today',
    documentType: 'Invoice',
    content: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #111111; line-height: 1.6; max-width: 700px; margin: 0 auto; padding: 20px 0;">
        <div style="border-bottom: 2px solid #111111; padding-bottom: 16px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-start;">
          <div>
            <h1 style="font-size: 22px; font-weight: 900; margin: 0; text-transform: uppercase;">TAX INVOICE &amp; PAYMENT RECEIPT</h1>
            <p style="font-size: 11px; color: #555555; margin: 4px 0 0 0; font-family: monospace;">eIDAS &amp; HMRC Compliant Tax Instrument</p>
          </div>
          <div style="text-align: right; font-family: monospace; font-size: 11px;">
            <div style="font-weight: bold; font-size: 13px; color: #111111;">INVOICE: INV-2026-9041</div>
            <div style="color: #666666;">DATE: ${new Date().toISOString().split('T')[0]}</div>
            <div style="color: #059669; font-weight: bold;">STATUS: PAID IN FULL</div>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px; font-size: 12px;">
          <div style="background-color: #F8F9FA; border: 1px solid #E9ECEF; padding: 12px; border-radius: 8px;">
            <div style="font-weight: bold; font-size: 10px; text-transform: uppercase; color: #666666; margin-bottom: 4px;">Issued By</div>
            <div><strong>StealthRelay Sovereign Enclave</strong></div>
            <div>Zero-Knowledge Cryptographic Node</div>
            <div>Verified Corporate Enclave</div>
          </div>
          <div style="background-color: #F8F9FA; border: 1px solid #E9ECEF; padding: 12px; border-radius: 8px;">
            <div style="font-weight: bold; font-size: 10px; text-transform: uppercase; color: #666666; margin-bottom: 4px;">Billed &amp; Paid By</div>
            <div><strong>Enterprise Client Holdings</strong></div>
            <div>finance@enterpriseholdings.org</div>
            <div>240 Financial Square, London</div>
          </div>
        </div>

        <table style="width: 100%; font-size: 12px; border-collapse: collapse; margin-bottom: 20px;">
          <thead>
            <tr style="background-color: #111111; color: #FFFFFF;">
              <th style="padding: 8px; text-align: left; width: 55%;">Service Item</th>
              <th style="padding: 8px; text-align: center; width: 15%;">Period</th>
              <th style="padding: 8px; text-align: right; width: 15%;">Net Amount</th>
              <th style="padding: 8px; text-align: right; width: 15%;">Tax (20%)</th>
            </tr>
          </thead>
          <tbody>
            <tr style="border-bottom: 1px solid #E9ECEF;">
              <td style="padding: 8px;">StealthRelay Dedicated Hardware Enclave Cluster (QES &amp; PQC)</td>
              <td style="padding: 8px; text-align: center;">Monthly</td>
              <td style="padding: 8px; text-align: right; font-family: monospace;">$4,500.00</td>
              <td style="padding: 8px; text-align: right; font-family: monospace;">$900.00</td>
            </tr>
            <tr style="border-bottom: 1px solid #E9ECEF;">
              <td style="padding: 8px;">Immutable OpenTimestamps Blockchain Anchoring Volume</td>
              <td style="padding: 8px; text-align: center;">Monthly</td>
              <td style="padding: 8px; text-align: right; font-family: monospace;">$1,500.00</td>
              <td style="padding: 8px; text-align: right; font-family: monospace;">$300.00</td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td colspan="3" style="padding: 8px; text-align: right; font-weight: bold;">Subtotal:</td>
              <td style="padding: 8px; text-align: right; font-family: monospace;">$6,000.00</td>
            </tr>
            <tr>
              <td colspan="3" style="padding: 4px 8px; text-align: right; font-weight: bold;">VAT Total (20%):</td>
              <td style="padding: 4px 8px; text-align: right; font-family: monospace;">$1,200.00</td>
            </tr>
            <tr>
              <td colspan="3" style="padding: 8px; text-align: right; font-weight: bold; border-top: 2px solid #111111;">TOTAL PAID:</td>
              <td style="padding: 8px; text-align: right; font-family: monospace; font-weight: 900; font-size: 14px; color: #059669; border-top: 2px solid #111111;">$7,200.00 USD</td>
            </tr>
          </tfoot>
        </table>

        <div style="margin-top: 32px; padding-top: 16px; border-top: 1px solid #CCCCCC; display: grid; grid-template-columns: 1fr 1fr; gap: 32px;">
          <div>
            <p style="font-size: 11px; font-weight: bold; text-transform: uppercase; margin-bottom: 24px;">Certified By Finance Officer:</p>
            <div style="border-bottom: 1px solid #111111; height: 32px; margin-bottom: 6px;"></div>
            <p style="font-size: 11px; margin: 0; font-weight: bold;">Finance &amp; Treasury Controller</p>
          </div>
          <div>
            <p style="font-size: 11px; font-weight: bold; text-transform: uppercase; margin-bottom: 24px;">Client Acknowledgment:</p>
            <div style="border-bottom: 1px solid #111111; height: 32px; margin-bottom: 6px;"></div>
            <p style="font-size: 11px; margin: 0; font-weight: bold;">Accounts Payable Officer</p>
          </div>
        </div>
      </div>
    `,
    defaultSigners: [
      { id: 'sig-inv-fin', name: 'Finance Controller', email: 'finance@stealthrelay.com', role: 'Issuer', status: 'pending', authType: 'email_otp' },
      { id: 'sig-inv-pay', name: 'Accounts Payable', email: 'ap@enterpriseholdings.org', role: 'Payer', status: 'pending', authType: 'email_otp' }
    ],
    defaultFields: [
      { id: 'f-inv-1', type: 'signature', signerId: 'sig-inv-fin', page: 1, x: 10, y: 80, width: 24, height: 6, required: true },
      { id: 'f-inv-2', type: 'signature', signerId: 'sig-inv-pay', page: 1, x: 55, y: 80, width: 24, height: 6, required: true },
      { id: 'f-inv-3', type: 'date', signerId: 'sig-inv-fin', page: 1, x: 10, y: 88, width: 16, height: 5, value: '2026-11-12' },
      { id: 'f-inv-4', type: 'date', signerId: 'sig-inv-pay', page: 1, x: 55, y: 88, width: 16, height: 5, value: '2026-11-12' }
    ]
  },

  // 8. Master Services Agreement (MSA)
  {
    id: 'tpl-msa-08',
    title: 'Master Services Agreement (MSA)',
    category: 'Legal',
    description: 'Enterprise commercial contract governing scopes of work, Service Level Agreements (SLA), indemnification, and statutory liability limits.',
    prefilledFieldCount: 4,
    isSharedWithWorkspace: true,
    lastUsed: 'Yesterday',
    documentType: 'Master Services Agreement',
    content: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #111111; line-height: 1.6; max-width: 700px; margin: 0 auto; padding: 20px 0;">
        <div style="border-bottom: 2px solid #111111; padding-bottom: 16px; margin-bottom: 20px; text-align: center;">
          <h1 style="font-size: 20px; font-weight: 900; margin: 0; text-transform: uppercase;">Master Services Agreement (MSA)</h1>
          <p style="font-size: 11px; color: #555555; margin: 4px 0 0 0; font-family: monospace;">Enterprise Cryptographic Infrastructure &amp; Technical Services</p>
        </div>

        <p style="font-size: 12px; margin-bottom: 12px;">This Master Services Agreement (&ldquo;MSA&rdquo;) is entered into by and between <strong style="color: #111111;">StealthRelay Technologies Ltd.</strong> (&ldquo;Provider&rdquo;) and <strong style="color: #111111;">Enterprise Client Corp.</strong> (&ldquo;Client&rdquo;).</p>

        <h3 style="font-size: 12px; font-weight: 700; margin: 14px 0 4px 0; text-transform: uppercase;">1. Structure &amp; Statements of Work</h3>
        <p style="font-size: 12px; color: #333333; margin-bottom: 10px;">This MSA sets forth the general terms under which Provider will furnish zero-knowledge enclaves, signing APIs, and consulting services as specified in sequentially numbered Statements of Work (&ldquo;SOW&rdquo;).</p>

        <h3 style="font-size: 12px; font-weight: 700; margin: 14px 0 4px 0; text-transform: uppercase;">2. Service Level Commitments (SLA)</h3>
        <p style="font-size: 12px; color: #333333; margin-bottom: 10px;">Provider guarantees a 99.99% monthly system uptime across all cryptographic verification endpoints. Unplanned service degradation exceeding 0.01% triggers service credit rebates as set forth in the SLA Schedule.</p>

        <h3 style="font-size: 12px; font-weight: 700; margin: 14px 0 4px 0; text-transform: uppercase;">3. Mutual Indemnification &amp; Liability Caps</h3>
        <p style="font-size: 12px; color: #333333; margin-bottom: 10px;">Each Party shall indemnify, defend, and hold harmless the other against third-party claims arising from gross negligence or intellectual property infringement. Aggregate liability under this Agreement shall not exceed $1,000,000.00 USD.</p>

        <h3 style="font-size: 12px; font-weight: 700; margin: 14px 0 4px 0; text-transform: uppercase;">4. Confidentiality &amp; Post-Quantum Security</h3>
        <p style="font-size: 12px; color: #333333; margin-bottom: 16px;">All communications and transmitted contracts are protected using NIST FIPS 203 ML-KEM-768 post-quantum encryption. Neither party shall decrypt or intercept keys in violation of zero-knowledge architecture.</p>

        <div style="margin-top: 32px; padding-top: 16px; border-top: 1px solid #CCCCCC; display: grid; grid-template-columns: 1fr 1fr; gap: 32px;">
          <div>
            <p style="font-size: 11px; font-weight: bold; text-transform: uppercase; margin-bottom: 24px;">For Provider: StealthRelay Technologies Ltd.</p>
            <div style="border-bottom: 1px solid #111111; height: 32px; margin-bottom: 6px;"></div>
            <p style="font-size: 11px; margin: 0; font-weight: bold;">Executive Vice President</p>
          </div>
          <div>
            <p style="font-size: 11px; font-weight: bold; text-transform: uppercase; margin-bottom: 24px;">For Client: Enterprise Client Corp.</p>
            <div style="border-bottom: 1px solid #111111; height: 32px; margin-bottom: 6px;"></div>
            <p style="font-size: 11px; margin: 0; font-weight: bold;">General Counsel &amp; VP Procurement</p>
          </div>
        </div>
      </div>
    `,
    defaultSigners: [
      { id: 'sig-msa-1', name: 'Executive Vice President', email: 'business@stealthrelay.com', role: 'Provider', status: 'pending', authType: 'email_otp' },
      { id: 'sig-msa-2', name: 'General Counsel', email: 'procurement@clientglobal.com', role: 'Client', status: 'pending', authType: 'email_otp' }
    ],
    defaultFields: [
      { id: 'f-msa-1', type: 'signature', signerId: 'sig-msa-1', page: 1, x: 10, y: 80, width: 24, height: 6, required: true },
      { id: 'f-msa-2', type: 'signature', signerId: 'sig-msa-2', page: 1, x: 55, y: 80, width: 24, height: 6, required: true },
      { id: 'f-msa-3', type: 'date', signerId: 'sig-msa-1', page: 1, x: 10, y: 88, width: 16, height: 5, value: '2026-11-12' },
      { id: 'f-msa-4', type: 'date', signerId: 'sig-msa-2', page: 1, x: 55, y: 88, width: 16, height: 5, value: '2026-11-12' }
    ]
  }
];

export const REAL_VAULT_DOCUMENTS = [
  {
    id: 'vault-doc-1',
    title: 'Enterprise_Master_Service_Agreement_v3.pdf',
    description: 'Fully negotiated enterprise master services agreement with SLA commitments',
    templateId: 'tpl-msa-08'
  },
  {
    id: 'vault-doc-2',
    title: 'Mutual_Non_Disclosure_Agreement_2026.pdf',
    description: 'Bilateral confidentiality deed anchored to bitcoin blockchain',
    templateId: 'tpl-nda-04'
  },
  {
    id: 'vault-doc-3',
    title: 'Executive_Employment_Offer_CTO.pdf',
    description: 'Executive appointment and IP assignment agreement',
    templateId: 'tpl-exec-offer-02'
  }
];
