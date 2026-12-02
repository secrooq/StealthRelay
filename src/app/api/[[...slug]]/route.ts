import { NextRequest, NextResponse } from "next/server";
import * as r14 from "@/server/api/calendar/booking/[slug]/book/route";
import * as r15 from "@/server/api/calendar/booking/[slug]/slots/route";
import * as r48 from "@/server/api/meeting/recording/upload/route";
import * as r20 from "@/server/api/canvas/docs/[id]/route";
import * as r30 from "@/server/api/cms/media/[filename]/route";
import * as r50 from "@/server/api/notes/items/[id]/route";
import * as r53 from "@/server/api/notes/share/[id]/route";
import * as r66 from "@/server/api/relay/domains/[id]/route";
import * as r72 from "@/server/api/share/[id]/download/route";
import * as r76 from "@/server/api/sheet/docs/[id]/route";
import * as r78 from "@/server/api/sign/envelopes/[id]/route";
import * as r100 from "@/server/api/writer/docs/[id]/route";
import * as r6 from "@/server/api/ai/scan/route";
import * as r7 from "@/server/api/analytics/track-growth/route";
import * as r8 from "@/server/api/billing/manage/route";
import * as r9 from "@/server/api/bleach/limit/route";
import * as r12 from "@/server/api/bookings/notification/route";
import * as r16 from "@/server/api/calendar/booking/route";
import * as r17 from "@/server/api/calendar/calendars/route";
import * as r18 from "@/server/api/calendar/events/route";
import * as r19 from "@/server/api/calendar/share/route";
import * as r21 from "@/server/api/canvas/invite/route";
import * as r24 from "@/server/api/chat/burn/route";
import * as r25 from "@/server/api/chat/knock/route";
import * as r26 from "@/server/api/chat/messages/route";
import * as r28 from "@/server/api/chat/session/route";
import * as r29 from "@/server/api/chat/shard/route";
import * as r31 from "@/server/api/cms/public/route";
import * as r34 from "@/server/api/crm/audit/route";
import * as r35 from "@/server/api/crm/company/route";
import * as r36 from "@/server/api/crm/deal/route";
import * as r37 from "@/server/api/crm/pipeline/route";
import * as r38 from "@/server/api/dev/bypass/route";
import * as r39 from "@/server/api/helpdesk/inbound/route";
import * as r42 from "@/server/api/mailboxes/verify/route";
import * as r43 from "@/server/api/meeting/availability/route";
import * as r44 from "@/server/api/meeting/create/route";
import * as r45 from "@/server/api/meeting/invite/route";
import * as r46 from "@/server/api/meeting/join/route";
import * as r47 from "@/server/api/meeting/peers/route";
import * as r49 from "@/server/api/newsletter/subscribe/route";
import * as r51 from "@/server/api/notes/items/route";
import * as r52 from "@/server/api/notes/notebooks/route";
import * as r54 from "@/server/api/notes/share/route";
import * as r55 from "@/server/api/notes/tags/route";
import * as r56 from "@/server/api/notes/versions/route";
import * as r58 from "@/server/api/pass/audit/route";
import * as r59 from "@/server/api/pass/categories/route";
import * as r60 from "@/server/api/pass/folders/route";
import * as r61 from "@/server/api/pass/items/route";
import * as r62 from "@/server/api/pass/settings/route";
import * as r63 from "@/server/api/pass/share/route";
import * as r64 from "@/server/api/pass/tags/route";
import * as r67 from "@/server/api/relay/domains/route";
import * as r70 from "@/server/api/secret/guest/route";
import * as r74 from "@/server/api/share/prune/route";
import * as r77 from "@/server/api/sheet/invite/route";
import * as r79 from "@/server/api/sign/envelopes/route";
import * as r80 from "@/server/api/sign/send/route";
import * as r86 from "@/server/api/support/ticket/route";
import * as r88 from "@/server/api/user/api-keys/route";
import * as r89 from "@/server/api/user/change-password/route";
import * as r90 from "@/server/api/user/device/route";
import * as r91 from "@/server/api/user/preferences/route";
import * as r92 from "@/server/api/user/profile/route";
import * as r93 from "@/server/api/user/security/route";
import * as r94 from "@/server/api/user/subscription/route";
import * as r96 from "@/server/api/vault/kv/route";
import * as r101 from "@/server/api/writer/invite/route";
import * as r10 from "@/server/api/blog/[slug]/route";
import * as r40 from "@/server/api/mailboxes/[id]/route";
import * as r65 from "@/server/api/relay/[id]/route";
import * as r69 from "@/server/api/secret/[id]/route";
import * as r73 from "@/server/api/share/[id]/route";
import * as r97 from "@/server/api/verify/[token]/route";
import * as r98 from "@/server/api/view/[id]/route";
import * as r22 from "@/server/api/carddav/[...path]/route";
import * as r95 from "@/server/api/vault/[[...slug]]/route";
import * as r4 from "@/server/api/agent-markdown/route";
import * as r5 from "@/server/api/ai-search/route";
import * as r11 from "@/server/api/blog/route";
import * as r13 from "@/server/api/bookings/route";
import * as r23 from "@/server/api/carddav/route";
import * as r27 from "@/server/api/chat/route";
import * as r32 from "@/server/api/contacts/route";
import * as r33 from "@/server/api/create/route";
import * as r41 from "@/server/api/mailboxes/route";
import * as r57 from "@/server/api/notifications/route";
import * as r68 from "@/server/api/relay/route";
import * as r71 from "@/server/api/secret/route";
import * as r75 from "@/server/api/share/route";
import * as r81 from "@/server/api/status/route";
import * as r87 from "@/server/api/test-sync/route";
import * as r99 from "@/server/api/workspaces/route";

export const runtime = 'nodejs';
export const dynamic = "force-dynamic";

type RouteModule = Record<string, ((req: NextRequest, context?: any) => Promise<Response> | Response) | undefined>;

const ROUTES: Array<{ segs: string[]; mod: RouteModule }> = [
  { segs: ["calendar","booking","[slug]","book"], mod: r14 },
  { segs: ["calendar","booking","[slug]","slots"], mod: r15 },
  { segs: ["meeting","recording","upload"], mod: r48 },
  { segs: ["canvas","docs","[id]"], mod: r20 },
  { segs: ["cms","media","[filename]"], mod: r30 },
  { segs: ["notes","items","[id]"], mod: r50 },
  { segs: ["notes","share","[id]"], mod: r53 },
  { segs: ["relay","domains","[id]"], mod: r66 },
  { segs: ["share","[id]","download"], mod: r72 },
  { segs: ["sheet","docs","[id]"], mod: r76 },
  { segs: ["sign","envelopes","[id]"], mod: r78 },
  { segs: ["writer","docs","[id]"], mod: r100 },
  { segs: ["ai","scan"], mod: r6 },
  { segs: ["analytics","track-growth"], mod: r7 },
  { segs: ["billing","manage"], mod: r8 },
  { segs: ["bleach","limit"], mod: r9 },
  { segs: ["bookings","notification"], mod: r12 },
  { segs: ["calendar","booking"], mod: r16 },
  { segs: ["calendar","calendars"], mod: r17 },
  { segs: ["calendar","events"], mod: r18 },
  { segs: ["calendar","share"], mod: r19 },
  { segs: ["canvas","invite"], mod: r21 },
  { segs: ["chat","burn"], mod: r24 },
  { segs: ["chat","knock"], mod: r25 },
  { segs: ["chat","messages"], mod: r26 },
  { segs: ["chat","session"], mod: r28 },
  { segs: ["chat","shard"], mod: r29 },
  { segs: ["cms","public"], mod: r31 },
  { segs: ["crm","audit"], mod: r34 },
  { segs: ["crm","company"], mod: r35 },
  { segs: ["crm","deal"], mod: r36 },
  { segs: ["crm","pipeline"], mod: r37 },
  { segs: ["dev","bypass"], mod: r38 },
  { segs: ["helpdesk","inbound"], mod: r39 },
  { segs: ["mailboxes","verify"], mod: r42 },
  { segs: ["meeting","availability"], mod: r43 },
  { segs: ["meeting","create"], mod: r44 },
  { segs: ["meeting","invite"], mod: r45 },
  { segs: ["meeting","join"], mod: r46 },
  { segs: ["meeting","peers"], mod: r47 },
  { segs: ["newsletter","subscribe"], mod: r49 },
  { segs: ["notes","items"], mod: r51 },
  { segs: ["notes","notebooks"], mod: r52 },
  { segs: ["notes","share"], mod: r54 },
  { segs: ["notes","tags"], mod: r55 },
  { segs: ["notes","versions"], mod: r56 },
  { segs: ["pass","audit"], mod: r58 },
  { segs: ["pass","categories"], mod: r59 },
  { segs: ["pass","folders"], mod: r60 },
  { segs: ["pass","items"], mod: r61 },
  { segs: ["pass","settings"], mod: r62 },
  { segs: ["pass","share"], mod: r63 },
  { segs: ["pass","tags"], mod: r64 },
  { segs: ["relay","domains"], mod: r67 },
  { segs: ["secret","guest"], mod: r70 },
  { segs: ["share","prune"], mod: r74 },
  { segs: ["sheet","invite"], mod: r77 },
  { segs: ["sign","envelopes"], mod: r79 },
  { segs: ["sign","send"], mod: r80 },
  { segs: ["support","ticket"], mod: r86 },
  { segs: ["user","api-keys"], mod: r88 },
  { segs: ["user","change-password"], mod: r89 },
  { segs: ["user","device"], mod: r90 },
  { segs: ["user","preferences"], mod: r91 },
  { segs: ["user","profile"], mod: r92 },
  { segs: ["user","security"], mod: r93 },
  { segs: ["user","subscription"], mod: r94 },
  { segs: ["vault","kv"], mod: r96 },
  { segs: ["writer","invite"], mod: r101 },
  { segs: ["blog","[slug]"], mod: r10 },
  { segs: ["mailboxes","[id]"], mod: r40 },
  { segs: ["relay","[id]"], mod: r65 },
  { segs: ["secret","[id]"], mod: r69 },
  { segs: ["share","[id]"], mod: r73 },
  { segs: ["verify","[token]"], mod: r97 },
  { segs: ["view","[id]"], mod: r98 },
  { segs: ["carddav","[...path]"], mod: r22 },
  { segs: ["vault","[[...slug]]"], mod: r95 },
  { segs: ["agent-markdown"], mod: r4 },
  { segs: ["ai-search"], mod: r5 },
  { segs: ["blog"], mod: r11 },
  { segs: ["bookings"], mod: r13 },
  { segs: ["carddav"], mod: r23 },
  { segs: ["chat"], mod: r27 },
  { segs: ["contacts"], mod: r32 },
  { segs: ["create"], mod: r33 },
  { segs: ["mailboxes"], mod: r41 },
  { segs: ["notifications"], mod: r57 },
  { segs: ["relay"], mod: r68 },
  { segs: ["secret"], mod: r71 },
  { segs: ["share"], mod: r75 },
  { segs: ["status"], mod: r81 },
  { segs: ["test-sync"], mod: r87 },
  { segs: ["workspaces"], mod: r99 }
];

function matchRoute(patternSegs: string[], actualSegs: string[]): Record<string, string | string[]> | null {
  const params: Record<string, string | string[]> = {};
  let i = 0;
  for (; i < patternSegs.length; i++) {
    const pat = patternSegs[i];
    if (pat.startsWith("[[...") && pat.endsWith("]]")) {
      const name = pat.slice(5, -2);
      params[name] = actualSegs.slice(i);
      return params;
    }
    if (pat.startsWith("[...") && pat.endsWith("]")) {
      const name = pat.slice(4, -1);
      if (i >= actualSegs.length) return null;
      params[name] = actualSegs.slice(i);
      return params;
    }
    if (i >= actualSegs.length) return null;
    if (pat.startsWith("[") && pat.endsWith("]")) {
      params[pat.slice(1, -1)] = actualSegs[i];
    } else if (pat !== actualSegs[i]) {
      return null;
    }
  }
  return i === actualSegs.length ? params : null;
}

async function dispatch(
  req: NextRequest,
  context: { params: Promise<{ slug?: string[] }> },
  method: string
) {
  const { slug = [] } = await context.params;
  for (const entry of ROUTES) {
    const params = matchRoute(entry.segs, slug);
    if (!params) continue;
    const fn = entry.mod[method] || (method === "HEAD" ? entry.mod.GET : undefined);
    if (!fn) {
      return NextResponse.json({ error: "Method Not Allowed" }, { status: 405 });
    }
    return fn(req, { params: Promise.resolve(params) });
  }
  return NextResponse.json({ error: "Not Found" }, { status: 404 });
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ slug?: string[] }> }) {
  return dispatch(req, ctx, "GET");
}
export async function POST(req: NextRequest, ctx: { params: Promise<{ slug?: string[] }> }) {
  return dispatch(req, ctx, "POST");
}
export async function PUT(req: NextRequest, ctx: { params: Promise<{ slug?: string[] }> }) {
  return dispatch(req, ctx, "PUT");
}
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ slug?: string[] }> }) {
  return dispatch(req, ctx, "PATCH");
}
export async function DELETE(req: NextRequest, ctx: { params: Promise<{ slug?: string[] }> }) {
  return dispatch(req, ctx, "DELETE");
}
export async function OPTIONS(req: NextRequest, ctx: { params: Promise<{ slug?: string[] }> }) {
  return dispatch(req, ctx, "OPTIONS");
}
export async function HEAD(req: NextRequest, ctx: { params: Promise<{ slug?: string[] }> }) {
  return dispatch(req, ctx, "HEAD");
}
