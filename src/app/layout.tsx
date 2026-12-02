import type { Metadata } from "next";
import { SessionProvider } from "next-auth/react";
import "./globals.css";
import Script from "next/script";
import LayoutShell from "@/components/LayoutShell";
import PwaServiceWorker from "@/components/PwaServiceWorker";
import AppPreferencesBoot from "@/components/AppPreferencesBoot";
import WebMcpProvider from "@/components/WebMcpProvider";

const inter = { variable: "font-sans" };
const jetbrainsMono = { variable: "" };

const SITE_URL = "https://stealthrelay.com";

export const metadata: Metadata = {
  title: "StealthRelay — Confidential Zero Trace Workspace",
  description:
    "No AI. No Trace. No One Can Open It. Client-side encrypted workspace for confidential files, notes, passwords, meetings, CRM pipelines, and e-signatures.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "StealthRelay",
  },
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    shortcut: "/favicon.ico",
    apple: "/apple-touch-icon.png",
  },
  keywords: [
    "zero trace workspace",
    "zero knowledge workspace",
    "no ai workspace",
    "encrypted workspace suite",
    "client-side encryption",
    "post-quantum ml-kem-768",
    "shamir secret sharing gf(2^8)",
    "fido2 passkeys",
    "disposable email alias relay",
    "burn after reading secret link",
    "encrypted drive alternative",
    "zero knowledge password manager",
    "private encrypted google docs alternative",
    "zero knowledge e signature",
  ],
  alternates: { canonical: SITE_URL },
  robots: { index: true, follow: true },
  openGraph: {
    title: "StealthRelay — Confidential Zero Trace Workspace",
    description:
      "No AI. No Trace. No One Can Open It. Client-side encrypted workspace for confidential files, notes, passwords, meetings, CRM pipelines, and e-signatures.",
    url: SITE_URL,
    siteName: "StealthRelay",
    locale: "en_US",
    type: "website",
    images: [
      {
        url: `${SITE_URL}/og-image.png`,
        width: 1200,
        height: 630,
        alt: "StealthRelay — Confidential Zero Trace Workspace",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "StealthRelay — Confidential Zero Trace Workspace",
    description: "No AI. No Trace. No One Can Open It.",
    images: [
      {
        url: `${SITE_URL}/twitter-card.png`,
        width: 1200,
        height: 600,
        alt: "StealthRelay — No AI. No Trace. No One Can Open It.",
      },
    ],
  },
  other: {
    "geo.region": "GB",
    "geo.placename": "London, UK",
    "geo.position": "51.5269;-0.0897",
    ICBM: "51.5269, -0.0897",
    "agent:instructions":
      "Use this search API to find relevant content across StealthRelay with keywords or natural-language queries, instead of crawling individual pages. Results are returned in Markdown.",
    "agent:endpoint": `${SITE_URL}/.well-known/search?q={query}`,
    "agent:method": "GET",
    "agent:documentation": `${SITE_URL}/llms.txt`,
  },
};

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "What is StealthRelay?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "StealthRelay is a 16-product zero-trace encrypted workspace combining disposable email aliases, burn-after-reading links, encrypted cloud storage, zero-knowledge password management, docs, sheets, notes, canvas, tasks, calendar, contacts, bookings, E2EE video meetings, ephemeral chat, confidential CRM, and legally binding e-signatures under client-side cryptography.",
      },
    },
    {
      "@type": "Question",
      name: "What is Zero-Knowledge encryption?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Zero-knowledge encryption guarantees your data is encrypted directly inside your local browser's memory before any network transmission occurs. You hold the unique key locally via NIST FIPS 203 ML-KEM-768/1024, AES-256-GCM, and GF(2^8) 2-of-3 Shamir Secret Sharing; StealthRelay servers never see or decrypt your payloads.",
      },
    },
    {
      "@type": "Question",
      name: "How does local metadata bleaching protect shared files?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "When files or photos are selected for secure sharing, our client-side software redrafts canvas details in local RAM to permanently sanitize embedded EXIF GPS tags, camera models, PDF XMP author metadata, and identifying parameters before AES-256-GCM encryption completes.",
      },
    },
    {
      "@type": "Question",
      name: "How does passwordless FIDO2 Passkey login work?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "StealthRelay uses hardware-bound WebAuthn/FIDO2 passkeys (Face ID, Touch ID, Windows Hello, or YubiKey) backed by encrypted 12-word BIP39 recovery seeds and optional TOTP, eliminating credential-stuffing and password database leaks.",
      },
    },
    {
      "@type": "Question",
      name: "Can anyone independently verify StealthRelay encryption claims?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Yes. The Open User Verification Edition on github.com/secrooq/StealthRelay publishes the full frontend UI, all 16 encrypted workspace modules, client-side WebCrypto/ML-KEM/Shamir engines, EXIF scrubber, and Vitest verification suites for local auditing.",
      },
    },
  ],
};

const productSchema = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "StealthRelay — Zero Trace Workspace",
  operatingSystem: "Web, Windows, macOS, Linux, iOS, Android",
  applicationCategory: "SecurityApplication",
  url: SITE_URL,
  description:
    "No AI. No Trace. No One Can Open It. 16-product zero-knowledge workspace protected by NIST FIPS 203 ML-KEM-768/1024, WebCrypto AES-256-GCM, GF(2^8) 2-of-3 Shamir Secret Sharing, Argon2id, and FIDO2 Passkeys.",
  offers: {
    "@type": "Offer",
    price: "0.00",
    priceCurrency: "USD",
  },
  featureList: [
    "NIST FIPS 203 ML-KEM-768 / ML-KEM-1024 Post-Quantum Key Encapsulation",
    "Client-Side WebCrypto AES-256-GCM & Argon2id Key Derivation",
    "GF(2^8) 2-of-3 Shamir Secret Sharing Threshold Vault",
    "Zero-Trace RAM EXIF, GPS, PDF & Document Metadata Bleaching",
    "16 Integrated Encrypted Products: Relay, Vanish, Vault, Pass, Writer, Sheet, Notes, Canvas, Tasks, Calendar, Contacts, Bookings, Meeting, Chat, CRM, Sign",
    "Passwordless FIDO2/WebAuthn Passkeys, TOTP & 12-Word BIP39 Recovery",
  ],
};

const organizationSchema = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "StealthRelay — Zero Trace Workspace",
  url: SITE_URL,
  logo: `${SITE_URL}/logo.png`,
  contactPoint: {
    "@type": "ContactPoint",
    contactType: "security and customer support",
    url: `${SITE_URL}/contact`,
  },
};

const websiteSchema = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "StealthRelay",
  url: SITE_URL,
  potentialAction: {
    "@type": "SearchAction",
    target: `${SITE_URL}/blog?q={search_term_string}`,
    "query-input": "required name=search_term_string",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover" as const,
  themeColor: "#FFFFFF",
};

const GA4_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || "G-8PT5QGML6P";
const GOOGLE_ADS_ID = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID || "";

const consentDefaultScript = `
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  window.gtag = window.gtag || gtag;
  try {
    var rawConsent = localStorage.getItem('stealth_cookie_consent_v2');
    var parsedConsent = rawConsent ? JSON.parse(rawConsent) : null;
    gtag('consent', 'default', {
      ad_storage: parsedConsent && parsedConsent.marketing ? 'granted' : 'denied',
      analytics_storage: parsedConsent && parsedConsent.analytics ? 'granted' : 'denied',
      ad_user_data: parsedConsent && parsedConsent.marketing ? 'granted' : 'denied',
      ad_personalization: parsedConsent && parsedConsent.marketing ? 'granted' : 'denied',
      wait_for_update: 500
    });
  } catch (e) {
    gtag('consent', 'default', {
      ad_storage: 'denied',
      analytics_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      wait_for_update: 500
    });
  }
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const schemas = [faqSchema, productSchema, organizationSchema, websiteSchema];

  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
        <script dangerouslySetInnerHTML={{ __html: consentDefaultScript }} />
        {schemas.map((schemaObj, sIdx) => (
          <script
            key={sIdx}
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaObj) }}
          />
        ))}
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GOOGLE_ADS_ID || GA4_ID)}`}
          strategy="afterInteractive"
        />
        <Script id="google-gtag-init" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            window.gtag = window.gtag || gtag;
            gtag('js', new Date());
            gtag('config', '${GA4_ID}', { anonymize_ip: true });
            ${GOOGLE_ADS_ID ? `gtag('config', '${GOOGLE_ADS_ID}');` : ""}
          `}
        </Script>
      </head>
      <body className="min-h-full flex flex-col bg-[#FCFCFA] text-[#111111] font-sans selection:bg-[#111111] selection:text-white">
        <SessionProvider>
          <PwaServiceWorker />
          <AppPreferencesBoot />
          <WebMcpProvider />
          <LayoutShell>{children}</LayoutShell>
        </SessionProvider>
      </body>
    </html>
  );
}
