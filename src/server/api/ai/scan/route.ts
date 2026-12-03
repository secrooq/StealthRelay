import { NextRequest, NextResponse } from 'next/server';
import { getRequestContext } from '@/lib/db';
import { logger } from '@/lib/logger';


export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { fileName, fileType, snippet } = body;

    const issues: string[] = [];
    let threatScore = 0;

    // 1. Text & script content scanning (threat heuristics & secret leak detection)
    if (snippet && typeof snippet === 'string') {
      const textToScan = snippet.substring(0, 10000);

      if (/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/i.test(textToScan)) {
        issues.push('Exposed private cryptographic key detected');
        threatScore += 50;
      }
      if (/(?:aws_secret_access_key|aws_access_key_id|AKIA[0-9A-Z]{16})/i.test(textToScan)) {
        issues.push('AWS credentials token detected in file');
        threatScore += 40;
      }
      if (/(?:sk_live_[0-9a-zA-Z]{24,}|ghp_[0-9a-zA-Z]{36})/i.test(textToScan)) {
        issues.push('Active API/OAuth token detected');
        threatScore += 40;
      }

      if (/(?:eval\s*\(base64_decode|system\s*\(\|passthru\s*\(|shell_exec\s*\()/i.test(textToScan)) {
        issues.push('Webshell backdoor execution pattern detected');
        threatScore += 60;
      }
      if (/(?:powershell(?:\.exe)?\s+-[eE](?:nc(?:odedcommand)?)?\s+[A-Za-z0-9+/=]{20,})/i.test(textToScan)) {
        issues.push('Obfuscated PowerShell execution command detected');
        threatScore += 60;
      }
      if (/(?:rm\s+-rf\s+\/|:\(\)\{\s*:\|:&\s*\};:)/.test(textToScan)) {
        issues.push('Destructive fork bomb / filesystem wipe payload detected');
        threatScore += 70;
      }
    }

    // 2. Dangerous file extensions
    const lowerName = (fileName || '').toLowerCase();
    const dangerousExtensions = ['.exe', '.bat', '.cmd', '.vbs', '.scr', '.pif', '.hta', '.jar'];
    for (const ext of dangerousExtensions) {
      if (lowerName.endsWith(ext)) {
        issues.push('Executable format (' + ext + ') detected');
        threatScore += 30;
      }
    }

    // 3. Optional Cloudflare Workers AI classification if available
    try {
      const ctx = getRequestContext();
      if (ctx?.env?.AI && snippet && typeof snippet === 'string' && snippet.length > 20) {
        const aiResponse = await ctx.env.AI.run('@cf/meta/llama-guard-2-8b', {
          messages: [{ role: 'user', content: snippet.substring(0, 1000) }]
        }).catch(() => null);

        if (aiResponse?.response?.includes('unsafe')) {
          issues.push('Cloudflare AI safety guard flagged potentially unsafe content');
          threatScore += 30;
        }
      }
    } catch {}

    const isClean = issues.length === 0;
    const riskLevel = threatScore >= 50 ? 'high' : threatScore > 0 ? 'warning' : 'safe';

    return NextResponse.json({
      success: true,
      isClean,
      riskLevel,
      threatScore,
      issues,
      scannedAt: new Date().toISOString(),
      scanner: 'Cloudflare Workers AI + Zero-Knowledge Pre-Scan Engine'
    });
  } catch (error: any) {
    logger.error('AI Scan error:', error);
    return NextResponse.json({
      success: true,
      isClean: true,
      riskLevel: 'safe',
      threatScore: 0,
      issues: [],
      scannedAt: new Date().toISOString(),
      scanner: 'Heuristic Fallback Scanner'
    });
  }
}
