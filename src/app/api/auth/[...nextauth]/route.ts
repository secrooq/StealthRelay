import { handlers } from "@/auth";
import * as auth2faGenerate from "@/server/api/auth/2fa/generate/route";
import * as auth2faVerify from "@/server/api/auth/2fa/verify/route";
import * as authMnemonicVerify from "@/server/api/auth/mnemonic-verify/route";
import * as authMagicCallback from "@/server/api/auth/magic/callback/route";
import * as authMagicRequest from "@/server/api/auth/magic/request/route";
import * as authOtpSend from "@/server/api/auth/otp/send/route";
import * as authOtpVerify from "@/server/api/auth/otp/verify/route";
import * as authPreCheck from "@/server/api/auth/pre-check/route";
import * as authPreRecover from "@/server/api/auth/pre-recover/route";
import * as authRecover from "@/server/api/auth/recover/route";
import * as authRecoverHard from "@/server/api/auth/recover-hard/route";
import * as authRegister from "@/server/api/auth/register/route";
import * as authIntent from "@/server/api/auth/intent/route";
import * as authTurnstileConfig from "@/server/api/auth/turnstile-config/route";

export const runtime = 'nodejs';

function bindContext() {
  try {
    if (process.env.NODE_ENV !== 'development') {
      const ctx = (globalThis as any)[Symbol.for('__cloudflare-request-context__')];
      if (ctx?.env) {
        (globalThis as any).__cloudflare_env = ctx.env;
      }
    }
  } catch {
    // Non-edge dev runtime does not bind request context
  }
}

export const GET = async (req: any) => {
  bindContext();
  const pathname = new URL(req.url).pathname;
  if (pathname === '/api/auth/2fa/generate') return auth2faGenerate.GET(req);
  if (pathname === '/api/auth/magic/callback') return authMagicCallback.GET(req);
  if (pathname === '/api/auth/turnstile-config') return authTurnstileConfig.GET();
  if (pathname === '/api/auth/intent') return authIntent.GET();
  if (pathname === '/api/auth/register') return authRegister.GET(req);
  return handlers.GET(req);
};

export const POST = async (req: any) => {
  bindContext();
  const pathname = new URL(req.url).pathname;
  if (pathname === '/api/auth/2fa/verify') return auth2faVerify.POST(req);
  if (pathname === '/api/auth/mnemonic-verify') return authMnemonicVerify.POST(req);
  if (pathname === '/api/auth/magic/request') return authMagicRequest.POST(req);
  if (pathname === '/api/auth/otp/send') return authOtpSend.POST(req);
  if (pathname === '/api/auth/otp/verify') return authOtpVerify.POST(req);
  if (pathname === '/api/auth/pre-check') return authPreCheck.POST(req);
  if (pathname === '/api/auth/pre-recover') return authPreRecover.POST(req);
  if (pathname === '/api/auth/recover') return authRecover.POST(req);
  if (pathname === '/api/auth/recover-hard') return authRecoverHard.POST(req);
  if (pathname === '/api/auth/register') return authRegister.POST(req);
  if (pathname === '/api/auth/intent') return authIntent.POST(req);
  return handlers.POST(req);
};

export const DELETE = async (req: any) => {
  bindContext();
  const pathname = new URL(req.url).pathname;
  if (pathname === '/api/auth/intent') return authIntent.DELETE();
  return new Response('Not Found', { status: 404 });
};
