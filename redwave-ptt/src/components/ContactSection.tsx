import React, { useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, MessageCircle, Send } from 'lucide-react';
import { submitContactMessageToFirestore } from '../lib/firebase';
import { queueContactMessageOffline } from '../lib/offlineDb';

interface ContactSectionProps {
  isOnline: boolean;
}

export const ContactSection: React.FC<ContactSectionProps> = ({ isOnline }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmittedNotice(null);

    if (name.trim().length < 2 || !email.includes('@') || message.trim().length < 5) {
      setError('Please enter your name, a valid email, and a short message.');
      return;
    }

    setSubmitting(true);
    const id = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    try {
      if (isOnline) {
        await submitContactMessageToFirestore({
          id,
          name: name.trim(),
          email: email.trim(),
          message: message.trim(),
        });
        setSubmittedNotice('Message received. We will get back to you shortly.');
      } else {
        await queueContactMessageOffline({
          id,
          name: name.trim(),
          email: email.trim(),
          message: message.trim(),
          createdAt: Date.now(),
        });
        setSubmittedNotice('You are offline — your message is saved and will send once connected.');
      }
      setName('');
      setEmail('');
      setMessage('');
    } catch {
      await queueContactMessageOffline({
        id,
        name: name.trim(),
        email: email.trim(),
        message: message.trim(),
        createdAt: Date.now(),
      });
      setSubmittedNotice('Message saved locally for delivery.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="contact" className="py-12 md:py-16 border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Direct Support & WhatsApp */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.35 }}
            className="lg:col-span-5 space-y-5"
          >
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
              Direct Support &amp; Feedback
            </h2>
            <p className="text-base text-neutral-300 leading-relaxed">
              Need custom private channels for an event, squad, or field crew? Reach out through the form or message directly on WhatsApp.
            </p>

            <div className="rounded-2xl bg-[#141414] border border-white/10 p-5 space-y-4">
              <div>
                <p className="text-xs text-neutral-400">WhatsApp Support Line</p>
                <p className="mt-1 font-mono text-lg font-semibold text-white tabular-nums">
                  +91 8595326853
                </p>
              </div>
              <a
                href="https://wa.me/918595326853"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[48px] w-full px-5 py-3 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors shadow-[0_0_24px_rgba(229,9,20,0.28)]"
              >
                <MessageCircle className="w-5 h-5" />
                <span>Chat on WhatsApp</span>
              </a>
            </div>
          </motion.div>

          {/* Contact Form */}
          <motion.form
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.35, delay: 0.08 }}
            onSubmit={handleSubmit}
            className="lg:col-span-7 rounded-2xl bg-[#141414] border border-white/10 p-5 sm:p-7 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="contact-name" className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Your Name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  required
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Mercer"
                  className="w-full min-h-[44px] rounded-xl bg-[#0A0A0A] border border-white/10 px-4 text-sm text-white focus:outline-none focus:border-[#E50914]"
                />
              </div>
              <div>
                <label htmlFor="contact-email" className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Email Address
                </label>
                <input
                  id="contact-email"
                  type="email"
                  required
                  maxLength={120}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@example.com"
                  className="w-full min-h-[44px] rounded-xl bg-[#0A0A0A] border border-white/10 px-4 text-sm text-white focus:outline-none focus:border-[#E50914]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="contact-message" className="block text-xs font-medium text-neutral-300 mb-1.5">
                Message
              </label>
              <textarea
                id="contact-message"
                required
                rows={4}
                maxLength={1000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tell us about your team or question..."
                className="w-full rounded-xl bg-[#0A0A0A] border border-white/10 p-4 text-sm text-white focus:outline-none focus:border-[#E50914]"
              />
            </div>

            {error && <p className="text-xs text-[#E50914]">{error}</p>}

            {submittedNotice && (
              <div className="rounded-xl bg-[#0A0A0A] border border-white/15 px-4 py-3 text-sm text-white flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#E50914] shrink-0" />
                <span>{submittedNotice}</span>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="btn-magnetic-red min-h-[48px] px-6 py-3 rounded-xl border border-white/15 bg-[#0A0A0A] text-white text-sm font-semibold flex items-center gap-2 transition-colors disabled:opacity-60"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? 'Sending...' : 'Send Message'}</span>
              </button>
            </div>
          </motion.form>
        </div>
      </div>
    </section>
  );
};
