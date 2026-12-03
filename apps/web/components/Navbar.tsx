'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getJson } from '@/lib/client';
import { ENDPOINTS } from '@/lib/client';

export function Navbar() {
  const [user, setUser] = useState<{ id?: string; email?: string; role?: string } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getJson(ENDPOINTS.me)
      .then((data: any) => setUser(data?.user ?? null))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  return (
    <nav className="sticky top-0 z-40 border-b bg-white/90 backdrop-blur">
      <div className="max-w-7xl mx-auto px-4 flex items-center justify-between h-16">
        <Link href="/" className="font-bold text-xl tracking-tight">
          TripSphere
        </Link>
        <div className="flex items-center gap-3">
          {loading ? (
            <span className="text-xs text-slate-500">…</span>
          ) : user ? (
            <>
              <span className="text-sm text-slate-600">{user.email}</span>
              <span className="text-xs bg-slate-100 px-2 py-0.5 rounded text-slate-600 capitalize">
                {user.role}
              </span>
              <Link href="/account" className="text-sm text-slate-700 hover:text-slate-900">
                Account
              </Link>
              <button
                onClick={() => fetch(ENDPOINTS.logout, { method: 'POST', credentials: 'include' }).then(() => window.location.reload())}
                className="text-sm text-slate-700 hover:text-slate-900 underline"
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="text-sm text-slate-700 hover:text-slate-900">
                Sign in
              </Link>
              <Link href="/login?register=1" className="px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded hover:bg-slate-800">
                Create account
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
