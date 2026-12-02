import { NextResponse } from "next/server";
import { getEnv } from "@/lib/db";


export async function GET() {
  try {
    const rawSiteKey = getEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY");
    const isDev = process.env.NODE_ENV === "development";
    const siteKey = isDev
      ? (rawSiteKey || "1x00000000000000000000AA")
      : (!rawSiteKey || rawSiteKey.startsWith("1x"))
        ? "0x4AAAAAADOfEkQcnejCX1Cd"
        : rawSiteKey;

    return NextResponse.json({ siteKey });
  } catch (error) {
    // Fallback to Always Pass key on any exception
    return NextResponse.json({ siteKey: "0x4AAAAAADOfEkQcnejCX1Cd" });
  }
}
