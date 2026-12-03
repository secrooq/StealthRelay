'use client';

import React, { useState } from 'react';
import { Mail, Plus, Trash2, CheckCircle2, ShieldCheck, Sparkles, Clock, Edit2, X } from 'lucide-react';
import { BookingNotificationRulePayload, BookingEventTypePayload, NotificationTriggerType } from '@/lib/bookingsCrypto';

interface NotificationsManagerProps {
  rules: BookingNotificationRulePayload[];
  eventTypes?: BookingEventTypePayload[];
  onChange: (rules: BookingNotificationRulePayload[]) => void;
  onSendTest?: (toEmail: string, type: NotificationTriggerType) => Promise<void>;
}

export default function NotificationsManager({
  rules,
  eventTypes = [],
  onChange,
  onSendTest
}: NotificationsManagerProps) {
  const [showModal, setShowModal] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);

  // Form states
  const [triggerType, setTriggerType] = useState<NotificationTriggerType>('thank_you');
  const [offsetValue, setOffsetValue] = useState<number>(1);
  const [offsetUnit, setOffsetUnit] = useState<'minutes' | 'hours' | 'days'>('hours');
  const [targetEventTypeId, setTargetEventTypeId] = useState<string>('all');
  const [subject, setSubject] = useState('Thank you for meeting with us!');
  const [template, setTemplate] = useState(
    'Hi {customer_name},\n\nThank you for your time today discussing {event_title}. We look forward to our next collaboration.\n\nBest regards,\nStealth Relay Team'
  );

  const openNewRuleModal = () => {
    setEditingRuleId(null);
    setTriggerType('thank_you');
    setOffsetValue(1);
    setOffsetUnit('hours');
    setTargetEventTypeId('all');
    setSubject('Thank you for meeting with us!');
    setTemplate(
      'Hi {customer_name},\n\nThank you for your time today discussing {event_title}. We look forward to our next collaboration.\n\nBest regards,\nStealth Relay Team'
    );
    setShowModal(true);
  };

  const openEditRuleModal = (rule: BookingNotificationRulePayload) => {
    setEditingRuleId(rule.id);
    setTriggerType(rule.trigger);
    
    // Normalize hours into unit
    const totalHours = Math.abs(rule.offsetHours);
    if (totalHours < 1) {
      setOffsetValue(Math.round(totalHours * 60));
      setOffsetUnit('minutes');
    } else if (totalHours % 24 === 0 && totalHours >= 24) {
      setOffsetValue(totalHours / 24);
      setOffsetUnit('days');
    } else {
      setOffsetValue(totalHours);
      setOffsetUnit('hours');
    }

    setTargetEventTypeId(rule.eventTypeId || 'all');
    setSubject(rule.subject);
    setTemplate(rule.messageTemplate);
    setShowModal(true);
  };

  const handleSaveRule = (e: React.FormEvent) => {
    e.preventDefault();

    // Compute numeric hours
    let hours = offsetValue;
    if (offsetUnit === 'minutes') {
      hours = offsetValue / 60;
    } else if (offsetUnit === 'days') {
      hours = offsetValue * 24;
    }

    if (triggerType === 'appointment_reminder') {
      hours = -Math.abs(hours); // Before appointment
    }

    const ruleName = triggerType === 'thank_you'
      ? `Thank You Email (${offsetValue} ${offsetUnit} after)`
      : triggerType === 'feedback_request'
      ? `Customer Feedback (${offsetValue} ${offsetUnit} after)`
      : triggerType === 'appointment_reminder'
      ? `Pre-Session Reminder (${offsetValue} ${offsetUnit} before)`
      : triggerType === 'booking_confirmation'
      ? 'Instant Confirmation'
      : `Follow-Up (${offsetValue} ${offsetUnit} after)`;

    if (editingRuleId) {
      // Update
      onChange(
        rules.map((r) =>
          r.id === editingRuleId
            ? {
                ...r,
                name: ruleName,
                trigger: triggerType,
                offsetHours: hours,
                eventTypeId: targetEventTypeId,
                subject: subject.trim(),
                messageTemplate: template.trim()
              }
            : r
        )
      );
    } else {
      // Add
      const newRule: BookingNotificationRulePayload = {
        id: `rule_${Date.now()}`,
        name: ruleName,
        eventTypeId: targetEventTypeId,
        trigger: triggerType,
        offsetHours: hours,
        channel: 'email',
        subject: subject.trim(),
        messageTemplate: template.trim(),
        isEnabled: true
      };
      onChange([newRule, ...rules]);
    }

    setShowModal(false);
  };

  const handleToggleRule = (id: string) => {
    onChange(
      rules.map((r) => (r.id === id ? { ...r, isEnabled: !r.isEnabled } : r))
    );
  };

  const handleDeleteRule = (id: string) => {
    if (!confirm('Delete this automated notification rule?')) return;
    onChange(rules.filter((r) => r.id !== id));
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-neutral-200 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-neutral-900 tracking-tight">Automated Notification Rules</h2>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-800 border border-neutral-200">
              Cloudflare Outbound Active
            </span>
          </div>
          <p className="text-xs text-neutral-500 mt-1">
            Configure automated thank you emails, reminders, and feedback surveys dispatched with SPF/DKIM validation.
          </p>
        </div>

        <button
          onClick={openNewRuleModal}
          className="flex items-center gap-1.5 px-4 py-2 bg-[#111111] hover:bg-black text-white text-xs font-bold rounded-xl transition shadow-xs cursor-pointer self-start md:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Notification Rule</span>
        </button>
      </div>

      {/* Cloudflare Anti-Spam Security Card */}
      <div className="bg-neutral-50 border border-neutral-200 rounded-2xl p-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-white border border-neutral-200 flex items-center justify-center text-neutral-900 shadow-xs">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <span className="text-xs font-bold text-neutral-900 block">Spam-Proof Delivery Engine</span>
            <span className="text-[11px] text-neutral-500">
              All emails are cryptographically signed via DKIM, pass SPF verification, and follow DMARC reject policies.
            </span>
          </div>
        </div>
        <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-mono text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>100% Inbound Whitelisted</span>
        </div>
      </div>

      {/* Rules List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {rules.map((rule) => {
          const targetEvt = eventTypes.find((e) => e.id === rule.eventTypeId);
          const targetLabel = rule.eventTypeId === 'all' ? 'All Event Types' : targetEvt?.title || 'Specific Event';

          return (
            <div
              key={rule.id}
              className="bg-white border border-neutral-200 rounded-2xl p-5 flex flex-col justify-between space-y-4 shadow-2xs hover:border-neutral-300 transition"
            >
              <div>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-neutral-100 text-neutral-800 flex items-center justify-center">
                      <Mail className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-neutral-900">{rule.name}</h3>
                      <span className="text-[10px] font-mono text-neutral-500">
                        {rule.trigger === 'thank_you'
                          ? `Dispatched after meeting`
                          : rule.trigger === 'feedback_request'
                          ? `Dispatched for review`
                          : rule.trigger === 'appointment_reminder'
                          ? `Dispatched before meeting`
                          : 'Immediate'}
                        {' • '}
                        <strong className="text-neutral-700">{targetLabel}</strong>
                      </span>
                    </div>
                  </div>

                  {/* Active switch */}
                  <button
                    type="button"
                    onClick={() => handleToggleRule(rule.id)}
                    className={`w-10 h-6 flex items-center rounded-full p-1 cursor-pointer transition ${
                      rule.isEnabled ? 'bg-[#111111]' : 'bg-neutral-200'
                    }`}
                  >
                    <div
                      className={`bg-white w-4 h-4 rounded-full shadow-md transform transition ${
                        rule.isEnabled ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="mt-3 p-3 bg-neutral-50 rounded-xl border border-neutral-100 text-[11px] font-mono text-neutral-700 space-y-1">
                  <p className="font-semibold text-neutral-900 truncate">Subject: {rule.subject}</p>
                  <p className="text-[10px] text-neutral-500 line-clamp-2">{rule.messageTemplate}</p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-neutral-100">
                <span className="text-[10px] text-neutral-400">
                  Channel: {rule.channel.toUpperCase()}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditRuleModal(rule)}
                    className="flex items-center gap-1 text-[11px] font-semibold text-neutral-700 hover:text-black p-1 transition cursor-pointer"
                  >
                    <Edit2 className="w-3 h-3" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteRule(rule.id)}
                    className="text-neutral-400 hover:text-red-600 transition p-1 cursor-pointer"
                    title="Delete rule"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add / Edit Rule Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl border border-neutral-200 w-full max-w-lg overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100 bg-neutral-50/50">
              <h3 className="text-sm font-bold text-neutral-900">
                {editingRuleId ? 'Edit Notification Trigger' : 'Create Notification Trigger'}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-xs text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <form onSubmit={handleSaveRule} className="p-6 space-y-4">
              <div>
                <label className="text-[11px] font-bold text-neutral-700 uppercase tracking-wider block mb-1">
                  Trigger Event Type
                </label>
                <select
                  value={triggerType}
                  onChange={(e) => {
                    const val = e.target.value as NotificationTriggerType;
                    setTriggerType(val);
                    if (val === 'thank_you') {
                      setSubject('Thank you for meeting with us!');
                      setOffsetValue(1);
                      setOffsetUnit('hours');
                    } else if (val === 'feedback_request') {
                      setSubject('How was your session? Quick feedback');
                      setOffsetValue(2);
                      setOffsetUnit('hours');
                    } else if (val === 'appointment_reminder') {
                      setSubject('Reminder: Upcoming appointment tomorrow');
                      setOffsetValue(24);
                      setOffsetUnit('hours');
                    } else if (val === 'booking_confirmation') {
                      setSubject('Appointment Confirmed: Stealth Relay');
                      setOffsetValue(0);
                      setOffsetUnit('minutes');
                    }
                  }}
                  className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-hidden cursor-pointer"
                >
                  <option value="thank_you">Thank You Email (After Appointment)</option>
                  <option value="feedback_request">Feedback Survey (After Appointment)</option>
                  <option value="appointment_reminder">Session Reminder (Before Appointment)</option>
                  <option value="booking_confirmation">Immediate Confirmation (On Booking)</option>
                  <option value="followup">Follow-Up Email</option>
                </select>
              </div>

              {/* Target Appointment / Event Type */}
              <div>
                <label className="text-[11px] font-bold text-neutral-700 uppercase tracking-wider block mb-1">
                  Apply To Event / Appointment
                </label>
                <select
                  value={targetEventTypeId}
                  onChange={(e) => setTargetEventTypeId(e.target.value)}
                  className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-hidden cursor-pointer"
                >
                  <option value="all">All Event Types & Appointments</option>
                  {eventTypes.map((evt) => (
                    <option key={evt.id} value={evt.id}>
                      {evt.title} ({evt.duration}m)
                    </option>
                  ))}
                </select>
              </div>

              {/* Timing Offset with Unit Selector */}
              <div>
                <label className="text-[11px] font-bold text-neutral-700 uppercase tracking-wider block mb-1">
                  When To Send
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-neutral-500 whitespace-nowrap">
                    {triggerType === 'appointment_reminder' ? 'Send' : 'Send'}
                  </span>
                  <input
                    type="number"
                    min="0"
                    max="365"
                    value={offsetValue}
                    onChange={(e) => setOffsetValue(parseInt(e.target.value, 10) || 0)}
                    className="w-24 bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-hidden"
                  />
                  <select
                    value={offsetUnit}
                    onChange={(e) => setOffsetUnit(e.target.value as any)}
                    className="bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-hidden cursor-pointer"
                  >
                    <option value="minutes">Minutes</option>
                    <option value="hours">Hours</option>
                    <option value="days">Days</option>
                  </select>
                  <span className="text-xs text-neutral-500 whitespace-nowrap">
                    {triggerType === 'appointment_reminder' ? 'before session' : 'after session'}
                  </span>
                </div>
                <span className="text-[10px] text-neutral-400 mt-1 block">
                  Example: 15 minutes after completion, or 1 day before appointment starts.
                </span>
              </div>

              <div>
                <label className="text-[11px] font-bold text-neutral-700 uppercase tracking-wider block mb-1">
                  Email Subject
                </label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-neutral-700 uppercase tracking-wider block mb-1">
                  Message Body
                </label>
                <textarea
                  rows={4}
                  required
                  value={template}
                  onChange={(e) => setTemplate(e.target.value)}
                  className="w-full bg-white border border-neutral-200 rounded-xl p-3 text-xs text-neutral-800 focus:outline-hidden resize-none font-mono"
                />
                <span className="text-[10px] text-neutral-400 mt-0.5 block">
                  Available tags: &#123;customer_name&#125;, &#123;event_title&#125;, &#123;meeting_link&#125;
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#111111] hover:bg-black text-white text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  {editingRuleId ? 'Update Notification Rule' : 'Save Notification Rule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
