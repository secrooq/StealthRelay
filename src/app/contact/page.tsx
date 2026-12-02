'use client';

import React, { useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Shield,
  CheckCircle2,
  ArrowLeft,
  AlertCircle,
} from 'lucide-react';
import Link from 'next/link';
import TurnstileWidget from '@/components/TurnstileWidget';

function ContactForm() {
  const searchParams = useSearchParams();
  const requestedPlan = searchParams.get('plan');

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    company: '',
    workspaces: requestedPlan === 'elite' || requestedPlan === 'enterprise' ? '10' : '1',
    planInterest:
      requestedPlan === 'elite' || requestedPlan === 'enterprise'
        ? 'Enterprise Plan ($79/ws/mo)'
        : requestedPlan === 'pro'
        ? 'Pro Plan ($41/ws/mo)'
        : requestedPlan === 'starter'
        ? 'Starter Plan ($15/ws/mo)'
        : 'General Support / Product Inquiry',
    priority: 'MEDIUM',
    subject: '',
    message: '',
  });

  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [ticketNumber, setTicketNumber] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!formData.name.trim()) {
      setErrorMsg('Error: Please enter your full name.');
      return;
    }
    if (!formData.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      setErrorMsg('Error: Please enter a valid work email address.');
      return;
    }
    if (!formData.subject.trim()) {
      setErrorMsg('Error: Please provide a subject for your ticket.');
      return;
    }
    if (!formData.message.trim()) {
      setErrorMsg('Error: Please describe your question or issue.');
      return;
    }

    if (!turnstileToken) {
      setErrorMsg('Error: Cloudflare Turnstile anti-spam verification has not completed. Please wait a moment and try again.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/support/ticket', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name.trim(),
          email: formData.email.trim(),
          company: formData.company.trim(),
          workspaces: formData.workspaces,
          priority: formData.priority,
          topic: `${formData.planInterest}${formData.subject ? ` — ${formData.subject}` : ''}`,
          message: formData.message.trim(),
          turnstileToken,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || `Server returned HTTP ${res.status}${res.statusText ? ` (${res.statusText})` : ''}.`);
      }
      setTicketNumber(data.ticketNumber || null);
      setSubmitted(true);
    } catch (err: any) {
      setErrorMsg(`Error: ${err?.message || 'Unable to submit your request due to a network or server failure.'}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="text-center mb-10">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neutral-100 border border-neutral-200 text-neutral-700 text-xs font-mono font-bold mb-4">
          <Shield className="w-3.5 h-3.5 text-emerald-600" />
          <span>SUPPORT &amp; HELPDESK</span>
        </div>
        <h1 className="text-3xl md:text-5xl font-black text-[#111111] tracking-tight mb-4">
          Contact StealthRelay Support &amp; Sales
        </h1>
        <p className="text-sm md:text-base text-[#555552] max-w-xl mx-auto leading-relaxed">
          Submit your inquiry below to open a tracked Helpdesk ticket and receive a response directly by email.
        </p>
      </div>

      <div className="p-8 rounded-2xl bg-white border border-[#E5E5E2] shadow-xs">
        {submitted ? (
          <div className="py-12 text-center space-y-4" data-testid="contact-success-box">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-black text-[#111111]">
              A ticket has been created{ticketNumber ? ` (${ticketNumber})` : ''}
            </h3>
            <p className="text-xs md:text-sm text-[#666664] max-w-md mx-auto leading-relaxed">
              Your ticket has been created and you will get your reply via email.
            </p>
            <div className="pt-4 flex items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setTicketNumber(null);
                  setErrorMsg(null);
                  setFormData((prev) => ({ ...prev, subject: '', message: '' }));
                }}
                className="text-xs font-bold text-neutral-700 hover:text-black underline cursor-pointer"
              >
                Send another message
              </button>
              <Link
                href="/pricing"
                className="px-4 py-2 rounded-xl bg-neutral-900 text-white text-xs font-bold hover:bg-black transition"
              >
                View Pricing
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {errorMsg && (
              <div
                data-testid="contact-error-box"
                role="alert"
                className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider font-mono text-neutral-600 mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Jane Doe"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E5E2] bg-neutral-50/50 text-xs text-[#111111] focus:outline-none focus:border-neutral-900 focus:bg-white transition"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider font-mono text-neutral-600 mb-1.5">
                  Work Email *
                </label>
                <input
                  type="email"
                  required
                  placeholder="Enter your work email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E5E2] bg-neutral-50/50 text-xs text-[#111111] focus:outline-none focus:border-neutral-900 focus:bg-white transition"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider font-mono text-neutral-600 mb-1.5">
                  Company / Organization
                </label>
                <input
                  type="text"
                  placeholder="Acme Partners"
                  value={formData.company}
                  onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E5E2] bg-neutral-50/50 text-xs text-[#111111] focus:outline-none focus:border-neutral-900 focus:bg-white transition"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider font-mono text-neutral-600 mb-1.5">
                  Workspaces Needed
                </label>
                <select
                  value={formData.workspaces}
                  onChange={(e) => setFormData({ ...formData, workspaces: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E5E2] bg-neutral-50/50 text-xs text-[#111111] focus:outline-none focus:border-neutral-900 focus:bg-white transition cursor-pointer"
                >
                  <option value="1">1 Workspace</option>
                  <option value="2-5">2 - 5 Workspaces</option>
                  <option value="6-15">6 - 15 Workspaces</option>
                  <option value="16-50">16 - 50 Workspaces</option>
                  <option value="50+">50+ Workspaces</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider font-mono text-neutral-600 mb-1.5">
                  Urgency / Priority
                </label>
                <select
                  value={formData.priority}
                  onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E5E2] bg-neutral-50/50 text-xs text-[#111111] focus:outline-none focus:border-neutral-900 focus:bg-white transition cursor-pointer"
                >
                  <option value="LOW">Low — General question</option>
                  <option value="MEDIUM">Medium — Standard inquiry</option>
                  <option value="HIGH">High — Business impact</option>
                  <option value="URGENT">Urgent — Security / Outage</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider font-mono text-neutral-600 mb-1.5">
                  Topic / Plan Interest
                </label>
                <select
                  value={formData.planInterest}
                  onChange={(e) => setFormData({ ...formData, planInterest: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E5E2] bg-neutral-50/50 text-xs text-[#111111] focus:outline-none focus:border-neutral-900 focus:bg-white transition cursor-pointer"
                >
                  <option value="General Support / Product Inquiry">General Support / Product Inquiry</option>
                  <option value="Starter Plan ($15/ws/mo)">Starter Plan ($15/ws/mo)</option>
                  <option value="Pro Plan ($41/ws/mo)">Pro Plan ($41/ws/mo)</option>
                  <option value="Enterprise Plan ($79/ws/mo)">Enterprise Plan ($79/ws/mo)</option>
                  <option value="Billing & Invoices">Billing &amp; Invoices</option>
                  <option value="Security & Compliance Audit">Security &amp; Compliance Audit</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider font-mono text-neutral-600 mb-1.5">
                  Subject *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Brief summary of your question or issue"
                  value={formData.subject}
                  onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E5E2] bg-neutral-50/50 text-xs text-[#111111] focus:outline-none focus:border-neutral-900 focus:bg-white transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider font-mono text-neutral-600 mb-1.5">
                Message *
              </label>
              <textarea
                rows={4}
                required
                placeholder="Describe your question, technical issue, or workspace requirements..."
                value={formData.message}
                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E5E2] bg-neutral-50/50 text-xs text-[#111111] focus:outline-none focus:border-neutral-900 focus:bg-white transition resize-none"
              />
            </div>

            {/* Cloudflare Turnstile Anti-Spam */}
            <div className="pt-1">
              <TurnstileWidget onVerify={setTurnstileToken} />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                data-testid="contact-submit-btn"
                disabled={submitting}
                className="w-full py-3.5 rounded-xl bg-neutral-900 hover:bg-black text-white text-xs font-bold tracking-tight transition flex items-center justify-center gap-2 cursor-pointer shadow-sm disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Submit'}
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="text-center mt-10">
        <Link
          href="/pricing"
          className="inline-flex items-center gap-2 text-xs font-bold text-neutral-600 hover:text-black transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return to Pricing Overview</span>
        </Link>
      </div>
    </div>
  );
}

export default function ContactPage() {
  return (
    <div className="w-full min-h-screen bg-[#FCFCFA] text-[#111111] py-16 px-4 md:px-8 font-sans">
      <Suspense fallback={<div className="max-w-3xl mx-auto py-20 text-center text-xs text-neutral-400">Loading form...</div>}>
        <ContactForm />
      </Suspense>
    </div>
  );
}
