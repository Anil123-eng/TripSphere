'use client';

import { useEffect, useState } from 'react';
import { getJson, ENDPOINTS } from '@/lib/client';
import { AuthGuard } from '@/components/AuthGuard';

export default function BookingsPage() {
  return (
    <AuthGuard>
      <BookingsContent />
    </AuthGuard>
  );
}

function BookingsContent() {
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getJson(ENDPOINTS.reservations)
      .then((data: any) => setBookings(data?.reservations ?? []))
      .catch(() => setBookings([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">My Bookings</h1>
      <p className="text-slate-600 text-sm">
        View and manage your upcoming and past hotel reservations.
      </p>

      {loading ? (
        <p className="text-slate-500">Loading bookings…</p>
      ) : bookings.length === 0 ? (
        <div className="rounded-xl border bg-slate-50 p-10 text-center">
          <p className="text-slate-600 text-sm">No bookings yet.</p>
          <p className="text-slate-400 text-xs mt-1">Start planning your next trip.</p>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-100 bg-white overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase">Booking</th>
                <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase">Check-in</th>
                <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase">Check-out</th>
                <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase">Amount</th>
                <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bookings.map((r: any) => (
                <tr key={r.id} className="hover:bg-blue-50 transition-colors">
                  <td className="px-4 py-3 text-sm text-slate-900 font-medium">
                    {r.booking_reference || r.id}
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-600">{r.check_in_date}</td>
                  <td className="px-4 py-3 text-sm text-slate-600">{r.check_out_date}</td>
                  <td className="px-4 py-3 text-sm text-slate-900">
                    ${Number(r.total_amount || 0).toLocaleString()} {r.currency || 'USD'}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${
                        r.status === 'confirmed'
                          ? 'bg-green-100 text-green-700'
                          : r.status === 'cancelled'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {r.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
