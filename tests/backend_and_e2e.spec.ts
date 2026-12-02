import { test, expect } from '@playwright/test';

test.describe('StealthRelay Backend & Automated E2E Test Suite', () => {

  test.beforeEach(async ({ page, context }) => {
    // Inject development bypass and admin session cookies directly
    await context.addCookies([
      { name: 'stealth_dev_bypass', value: '1', domain: 'localhost', path: '/' },
      { name: 'stealth_admin_session', value: 'admin@stealthrelay.com:SUPER_ADMIN:9999999999999:mock_sig', domain: 'localhost', path: '/' }
    ]);
  });

  // =========================================================================
  // 1. DEV ADMIN BYPASS ENDPOINT TEST
  // =========================================================================
  test('Backend: /api/dev/bypass generates root admin session and grants instant ingress', async ({ request }) => {
    const res = await request.get('/api/dev/bypass?to=/relay', {
      headers: { 'Accept': 'application/json' }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.user).toBe('admin@stealthrelay.com');
  });

  // =========================================================================
  // 2. RELAY BACKEND API TESTS
  // =========================================================================
  test('Backend: /api/relay lists aliases, creates a new masked alias, and performs AI search', async ({ request }) => {
    // A. List aliases
    const listRes = await request.get('/api/relay', {
      headers: { 'Cookie': 'stealth_dev_bypass=1' }
    });
    expect(listRes.status()).toBe(200);
    const listData = await listRes.json();
    expect(Array.isArray(listData.aliases)).toBe(true);

    // B. Get domain list
    const domainsRes = await request.get('/api/relay/domains');
    expect(domainsRes.status()).toBe(200);
    const domainsData = await domainsRes.json();
    expect(Array.isArray(domainsData.domains)).toBe(true);
    expect(domainsData.domains.length).toBeGreaterThan(0);

    // C. Create a masked alias
    const createRes = await request.post('/api/relay', {
      headers: { 
        'Content-Type': 'application/json',
        'Cookie': 'stealth_dev_bypass=1'
      },
      data: {
        destination_email: 'admin@stealthrelay.com',
        label: 'Playwright Automated Mask',
        prefix: 'automated'
      }
    });
    expect(createRes.status()).toBe(200);
    const createdAlias = await createRes.json();
    expect(createdAlias.alias_address).toBeDefined();
    expect(createdAlias.alias_address).toContain('@');

    // D. Cloudflare AI Search ranking query
    const searchRes = await request.get('/api/relay?q=automated', {
      headers: { 'Cookie': 'stealth_dev_bypass=1' }
    });
    expect(searchRes.status()).toBe(200);
    const searchData = await searchRes.json();
    expect(searchData.isAiSearch).toBe(true);
    expect(searchData.aliases.some((a: any) => a.alias_address.includes('automated') || a.label.includes('Automated'))).toBe(true);
  });

  // =========================================================================
  // 3. VAULT BACKEND API TESTS
  // =========================================================================
  test('Backend: /api/vault uploads 5MB AES-256-GCM chunk, lists manifests, and renames file', async ({ request }) => {
    const fileId = 'vf_test_' + Math.random().toString(36).substring(2, 8);
    const chunkBuffer = Buffer.from('Mock AES-256-GCM encrypted binary chunk payload');
    const encMeta = Buffer.from(JSON.stringify({
      fileName: 'playwright-contract.pdf',
      fileSize: chunkBuffer.length,
      fileType: 'application/pdf',
      uploadedAt: new Date().toISOString()
    })).toString('base64');

    // A. Upload / register chunk
    const uploadRes = await request.post('/api/vault/upload', {
      multipart: {
        file: {
          name: 'chunk_0.bin',
          mimeType: 'application/octet-stream',
          buffer: chunkBuffer
        },
        fileId: fileId,
        wrappedKey: 'wrapped_dek_test_key',
        fileIv: '123456789012',
        encryptedMetadata: encMeta,
        metaIv: '123456789012',
        fileSize: chunkBuffer.length.toString(),
        totalChunks: '1',
        chunkHashes: JSON.stringify(['hash_0_test'])
      }
    });
    expect(uploadRes.status()).toBe(200);

    // B. List encrypted files
    const filesRes = await request.get('/api/vault/files');
    expect(filesRes.status()).toBe(200);
    const filesData = await filesRes.json();
    expect(Array.isArray(filesData.files)).toBe(true);
    const uploadedFile = filesData.files.find((f: any) => f.id === fileId);
    expect(uploadedFile).toBeDefined();

    // C. Rename / update metadata
    const updatedMeta = Buffer.from(JSON.stringify({
      fileName: 'playwright-contract-v2.pdf',
      fileSize: chunkBuffer.length,
      fileType: 'application/pdf'
    })).toString('base64');

    const patchRes = await request.patch('/api/vault/files', {
      headers: { 'Content-Type': 'application/json' },
      data: {
        id: fileId,
        encryptedMeta: updatedMeta,
        metaIv: 'new_meta_iv_1234'
      }
    });
    expect(patchRes.status()).toBe(200);

    // D. Purge file from storage
    const deleteRes = await request.delete(`/api/vault/files?id=${fileId}`);
    expect(deleteRes.status()).toBe(200);
  });

  // =========================================================================
  // 4. BROWSER E2E: RELAY GRID WITH ZERO-LOGIN FRICTION
  // =========================================================================
  test('Browser E2E: Navigate /relay directly with dev bypass, open alias modal, and interact', async ({ page }) => {
    await page.goto('/relay');
    await page.waitForLoadState('domcontentloaded');

    // Verify Relay Grid loaded without login bounce
    await expect(page.locator('h1:has-text("Relay Grid")')).toBeVisible();

    // Verify AI Search input is present
    const searchInput = page.locator('input[placeholder*="Cloudflare AI Search"]');
    await expect(searchInput).toBeVisible();

    // Click "Create new alias"
    await page.click('button:has-text("Create new alias")');
    await expect(page.locator('h3:has-text("Create New Masked Alias")')).toBeVisible();

    // Fill in a label
    await page.fill('input[placeholder*="Netflix"]', 'E2E Streaming');

    // Close modal
    await page.click('button:has-text("Cancel")');
    await expect(page.locator('h3:has-text("Create New Masked Alias")')).not.toBeVisible();
  });

  // =========================================================================
  // 5. BROWSER E2E: VAULT INTERACTION & INSTANT UNLOCK
  // =========================================================================
  test('Browser E2E: Navigate /vault directly with session key, open Upload modal, and inspect dropzone', async ({ page }) => {
    // Set mock vault key in sessionStorage before load
    await page.addInitScript(() => {
      sessionStorage.setItem('stealth_vault_key', 'mock_vault_key_e2e_123');
    });

    await page.goto('/vault');
    await page.waitForLoadState('domcontentloaded');

    // Verify Vault loaded
    await expect(page.locator('text=Encrypted Files')).toBeVisible();

    // Click "Upload file"
    await page.click('button:has-text("Upload file")');
    await expect(page.locator('h3:has-text("Upload Encrypted File")')).toBeVisible();

    // Verify "Browse file..." button is visible and active
    const browseBtn = page.locator('button:has-text("Browse file...")');
    await expect(browseBtn).toBeVisible();
    await expect(browseBtn).toBeEnabled();
  });

});
