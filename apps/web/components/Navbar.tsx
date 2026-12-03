'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Plane, Menu, X } from 'lucide-react';
import { getJson } from '@/lib/client';
import { ENDPOINTS } from '@/lib/client';

export function Navbar() {
  const [user, setUser] = useState<{ id?: string; email?: string; role?: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    getJson(ENDPOINTS.me)
      .then((data: any) => setUser(data?.user ?? null))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const navLinks = [
    { name: 'Home', href: '/' },
    { name: 'Hotels', href: '/hotels' },
    { name: 'About', href: '/about' },
    { name: 'Contact', href: '/contact' },
  ];

  return (
    <nav className="sticky top-0 z-40 border-b bg-white/90 backdrop-blur">
      <div className="max-w-7xl mx-auto px-4 flex items-center justify-between h-16">
        <Link
          href="/"
          className="flex items-center gap-2 font-bold text-xl tracking-tight text-blue-700"
        >
          <Plane className="w-5 h-5" />
          TripSphere
        </Link>

        <div className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          {navLinks.map((link) => (
            <Link key={link.name} href={link.href} className="hover:text-blue-600 transition">
              {link.name}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-3">
          {loading ? (
            <span className="text-xs text-slate-500">…</span>
          ) : user ? (
            <>
              <span className="text-sm text-slate-600">{user.email}</span>
              <Link href="/account" className="text-sm text-slate-700 hover:text-blue-600 underline">
                Account
              </Link>
              <button
                onClick={() =>
                  fetch(ENDPOINTS.logout, { method: 'POST', credentials: 'include' }).then(() => window.location.reload())
                }
                className="text-sm text-slate-700 hover:text-red-600 underline"
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="text-sm text-slate-700 hover:text-blue-600 underline">
                Sign in
              </Link>
              <Link href="/login?register=1" className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded hover:bg-blue-700 transition">
                Create account
              </Link>
            </>
          )}

          <button
            className="md:hidden p-2 text-slate-600 hover:bg-slate-100 rounded"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t bg-white p-4 space-y-2">
          {navLinks.map((link) => (
            <Link
              key={link.name}
              href={link.href}
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-sm text-slate-600 rounded hover:bg-slate-50 hover:text-blue-600"
            >
              {link.name}
            </Link>
          ))}
          {loading ? (
            <div className="px-3 py-2 text-xs text-slate-500">Loading…</div>
          ) : user ? (
            <>
              <div className="px-3 py-2 text-sm text-slate-600">{user.email}</div>
              <Link
                href="/account"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 hover:text-blue-600"
              >
                Account
              </Link>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  fetch(ENDPOINTS.logout, { method: 'POST', credentials: 'include' }).then(() => window.location.reload());
                }}
                className="block px-3 py-2 text-sm text-slate-700 hover:text-red-600 underline"
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 hover:text-blue-600"
              >
                Sign in
              </Link>
              <Link
                href="/login?register=1"
                className="block px-3 py-2 text-sm font-semibold text-white bg-blue-600 rounded hover:bg-blue-700 transition"
              >
                Create account
              </Link>
            </>
          )}
        </div>
      )}
    </nav>
  );
}
