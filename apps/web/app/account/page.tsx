'use client';

import { useEffect, useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { getJson, postJson, delJson, ENDPOINTS } from '@/lib/client';
import { AuthGuard } from '@/components/AuthGuard';

export default function AccountPage() {
  return (
    <AuthGuard>
      <AccountContent />
    </AuthGuard>
  );
}

function AccountContent() {
  const [reservations, setReservations] = useState<any[]>([]);
  const [holds, setHolds] = useState<any[]>([]);

  const { data } = useQuery({
    queryKey: ['account'],
    queryFn: async () => {
      const [res, h] = await Promise.all([getJson(ENDPOINTS.reservations), getJson(ENDPOINTS.holds)]);
      return { reservations: (res as any).reservations ?? [], holds: (h as any).holds ?? [] };
    },
  });

  useEffect(() => {
    if (data) {
      setReservations(data.reservations);
      setHolds(data.holds);
    }
  }, [data]);

  const cancelReservation = useMutation({
    mutationFn: async (id: string) => {
      return postJson(ENDPOINTS.cancellations, { reservation_id: id });
    },
  });

  const releaseHold = useMutation({
    mutationFn: async (id: string) => {
      return delJson(`${ENDPOINTS.holds}/${id}`);
    },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Traveler account</h1>

      <section className="rounded-xl border bg-white p-5">
        <h2 className="font-bold mb-4">Your holds</h2>
        {holds.length === 0 ? (
          <p className="text-slate-500">No active holds.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {holds.map((h: any) => (
              <li key={h.id} className="py-3 flex justify-between items-start">
                <div>
                  <p className="font-medium">Hold {h.hold_reference}</p>
                  <p className="text-sm text-slate-500">{h.check_in_date} → {h.check_out_date}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded ${h.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-600'}`}>
                    {h.status}
                  </span>
                  {h.status === 'active' && (
                    <button
                      onClick={() => releaseHold.mutateAsync(h.id).then(() => setHolds(holds.filter((x) => x.id !== h.id)))}
                      className="text-xs text-slate-600 underline hover:text-red-700"
                    >
                      Release
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-xl border bg-white p-5">
        <h2 className="font-bold mb-4">Your reservations</h2>
        {reservations.length === 0 ? (
          <p className="text-slate-500">No reservations yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {reservations.map((r: any) => (
              <li key={r.id} className="py-3 flex justify-between items-start">
                <div>
                  <p className="font-medium">Booking {r.booking_reference}</p>
                  <p className="text-sm text-slate-500">{r.check_in_date} → {r.check_out_date}</p>
                  <p className="text-sm text-slate-500">${Number(r.total_amount).toLocaleString()} {r.currency}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded ${r.status === 'confirmed' ? 'bg-green-100 text-green-700' : r.status === 'cancelled' ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-600'}`}>
                    {r.status}
                  </span>
                  {r.status === 'confirmed' && (
                    <button
                      onClick={() =>
                        cancelReservation.mutateAsync(r.id).then(() => setReservations(reservations.map((x) => (x.id === r.id ? { ...x, status: 'cancelled' } : x))))
                      }
                      className="text-xs text-slate-600 underline hover:text-red-700"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
