'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Headset, MessageCircle, CheckCircle, AlertTriangle } from 'lucide-react';

const FAQS = [
  {
    q: 'How do I search for hotels?',
    a: 'Go to the homepage, enter your destination, check-in/check-out dates, and number of guests, then click Search.',
  },
  {
    q: 'How do I book a room?',
    a: 'Select a hotel from the search results, choose a room type and dates, then complete the booking flow. Your reservation will appear in your Account page.',
  },
  {
    q: 'How do I view my bookings?',
    a: 'Sign in and visit your Account page to see your upcoming and past reservations with their status.',
  },
  {
    q: 'How do I cancel a booking?',
    a: 'From your Account page, click Cancel on a confirmed reservation (subject to the hotel’s cancellation policy).',
  },
  {
    q: 'Is payment real?',
    a: 'No. Payments are simulated for demonstration purposes only. No real money is processed.',
  },
  {
    q: 'How do I register an account?',
    a: 'Click Create account on the Sign in page, fill in your details, and you’ll be redirected to sign in.',
  },
  {
    q: 'What are the password requirements?',
    a: 'Your password must be at least 8 characters long.',
  },
];

export default function SupportPage() {
  return (
    <div className="min-h-screen bg-slate-50">
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <ol className="flex items-center gap-1 text-xs text-slate-500">
          <li><Link href="/" className="hover:text-blue-600 underline">Home</Link></li>
          <li><span className="text-slate-300">/</span></li>
          <li className="text-slate-900 font-medium">Support</li>
        </ol>
      </nav>

      <section className="py-12 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-100 text-blue-700 text-xs font-semibold mb-6 uppercase tracking-wider">
              <Headset className="w-3 h-3" />
              Support
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-4">Help &amp; FAQs</h1>
            <p className="text-slate-600 max-w-2xl mx-auto">Find answers to common questions about TripSphere.</p>
          </div>

          <div className="grid lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2">
              <div className="space-y-3">
                {FAQS.map((faq, i) => (
                  <details key={i} className="border border-slate-200 rounded-xl overflow-hidden">
                    <summary className="flex items-center justify-between px-4 py-3 cursor-pointer list-none hover:bg-slate-50">
                      <span className="text-sm font-medium text-slate-900">{faq.q}</span>
                      <span className="text-slate-400">⌄</span>
                    </summary>
                    <div className="px-4 pb-3 text-sm text-slate-600 leading-relaxed">{faq.a}</div>
                  </details>
                ))}
              </div>
            </div>

            <div className="lg:col-span-1">
              <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm sticky top-24">
                <h2 className="font-bold text-slate-900 mb-4">Still need help?</h2>
                <p className="text-sm text-slate-600 mb-6">Submit a support request and we’ll get back to you.</p>
                <form className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1 uppercase tracking-wider">Your email</label>
                    <input
                      className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      type="email"
                      placeholder="you@example.com"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1 uppercase tracking-wider">Subject</label>
                    <input
                      className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="What can we help with?"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1 uppercase tracking-wider">Message</label>
                    <textarea
                      className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      rows={4}
                      placeholder="Describe your issue"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full px-4 py-3 text-sm font-semibold text-white bg-blue-600 rounded hover:bg-blue-700 transition"
                  >
                    Submit request
                  </button>
                </form>
              </div>

              <div className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <h3 className="font-bold text-slate-900 mb-3">Contact us directly</h3>
                <div className="space-y-3">
                  <ContactRow icon={<MessageCircle className="w-4 h-4" />} label="Email" value="support@tripsphere.example" />
                  <ContactRow icon={<AlertTriangle className="w-4 h-4" />} label="Demo note" value="All contact details shown are for demonstration purposes." />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 text-center">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-green-50 text-green-800 text-sm font-medium border border-green-100">
          <CheckCircle className="w-4 h-4" />
          <span>TripSphere support is here to help you travel with confidence.</span>
        </div>
      </div>
    </div>
  );
}

function ContactRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2">
      <div className="mt-0.5 text-slate-400">{icon}</div>
      <div>
        <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">{label}</p>
        <p className="text-sm text-slate-900">{value}</p>
      </div>
    </div>
  );
}
