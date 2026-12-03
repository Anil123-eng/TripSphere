'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Mail, Phone, MapPin, Clock, Send } from 'lucide-react';

export default function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<'idle' | 'success' | 'error' | null>(null);
  const [statusMessage, setStatusMessage] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    setStatusMessage('');

    if (!name.trim()) { setStatus('error'); setStatusMessage('Name is required'); return; }
    if (!email.trim()) { setStatus('error'); setStatusMessage('Email is required'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setStatus('error'); setStatusMessage('Invalid email'); return; }
    if (!subject.trim()) { setStatus('error'); setStatusMessage('Subject is required'); return; }
    if (!message.trim()) { setStatus('error'); setStatusMessage('Message is required'); return; }

    setSubmitting(true);
    // Simulated submission — no real backend
    setTimeout(() => {
      setSubmitting(false);
      setStatus('success');
      setStatusMessage('Thank you! Your message has been received (demo).');
      setName(''); setEmail(''); setSubject(''); setMessage('');
    }, 1000);
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <ol className="flex items-center gap-1 text-xs text-slate-500">
          <li><Link href="/" className="hover:text-blue-600 underline">Home</Link></li>
          <li><span className="text-slate-300">/</span></li>
          <li className="text-slate-900 font-medium">Contact</li>
        </ol>
      </nav>

      <section className="py-12 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="lg:grid lg:grid-cols-12 gap-12">
            <div className="lg:col-span-7">
              <h1 className="text-2xl font-bold text-slate-900 mb-4">Contact us</h1>
              <p className="text-slate-600 mb-8">Have a question or need help with your booking? Reach out below.</p>

              <form onSubmit={handleSubmit} className="space-y-4 max-w-lg">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1 uppercase tracking-wider">Full name</label>
                  <input
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Jane Doe"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1 uppercase tracking-wider">Email address</label>
                  <input
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1 uppercase tracking-wider">Subject</label>
                  <input
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Booking question"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1 uppercase tracking-wider">Message</label>
                  <textarea
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    rows={5}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="How can we help you?"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full px-4 py-3 text-sm font-semibold text-white bg-blue-600 rounded hover:bg-blue-700 disabled:bg-blue-200 transition"
                >
                  {submitting ? <Send className="w-4 h-4 mr-2" /> : <Send className="w-4 h-4 mr-2" />} Sending message
                </button>
              </form>

              {status === 'success' && (
                <div className="mt-6 rounded bg-green-50 p-4 text-sm text-green-800">{statusMessage}</div>
              )}
              {status === 'error' && (
                <div className="mt-6 rounded bg-red-50 p-4 text-sm text-red-800">{statusMessage}</div>
              )}
            </div>

            <div className="lg:col-span-5 space-y-8">
              <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="font-bold text-slate-900 mb-4">Contact details</h2>
                <p className="text-sm text-slate-500 mb-4">The details below are demo information.</p>
                <ContactItem icon={<Mail className="w-4 h-4" />} label="Email" value="support@tripsphere.example" />
                <ContactItem icon={<Phone className="w-4 h-4" />} label="Phone" value="+1 (555) 010-2020" />
                <ContactItem icon={<MapPin className="w-4 h-4" />} label="Address" value="123 Travel Lane, TripCity, TC 12345" />
                <ContactItem icon={<Clock className="w-4 h-4" />} label="Support hours" value="Mon–Fri, 9:00 AM – 6:00 PM ET" />
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="font-bold text-slate-900 mb-4">Frequently asked questions</h2>
                <FaqItem q="How do I search for hotels?" a="Enter your destination, dates, and guests on the homepage, then click Search." />
                <FaqItem q="How do I book a room?" a="Select a hotel, choose your room and dates, then complete the booking flow." />
                <FaqItem q="Can I cancel a booking?" a="Yes. Go to your Account page and cancel any confirmed reservation (subject to cancellation policy)." />
                <FaqItem q="Is this a real payment system?" a="No. Payments are simulated for demonstration purposes only." />
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function ContactItem({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3 mb-4">
      <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600 mt-0.5">
        {icon}
      </div>
      <div>
        <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">{label}</p>
        <p className="text-sm text-slate-900">{value}</p>
      </div>
    </div>
  );
}

function FaqItem({ q, a }: { q: string; a: string }) {
  return (
    <div className="border-b border-slate-100 pb-3 last:border-0">
      <p className="text-sm font-medium text-slate-900">{q}</p>
      <p className="text-sm text-slate-500 mt-1">{a}</p>
    </div>
  );
}
