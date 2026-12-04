'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import { getJson, postJson, ENDPOINTS } from '@/lib/client';

export default function BookingPage() {
  return (
    <Suspense fallback={<div className="text-center py-20 text-slate-500">Loading…</div>}>
      <BookingPageContent />
    </Suspense>
  );
}

function BookingPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const propertyId = searchParams.get('propertyId');
  const roomTypeId = searchParams.get('roomType');
  const defaultCheckIn = searchParams.get('checkIn');
  const defaultCheckOut = searchParams.get('checkOut');

  const [dates, setDates] = useState({ check_in: defaultCheckIn ?? '', check_out: defaultCheckOut ?? '' });
  const [guests, setGuests] = useState('2');

  const { data: availability } = useQuery({
    queryKey: ['availability', roomTypeId, dates.check_in, dates.check_out],
    queryFn: async () => {
      if (!roomTypeId || !dates.check_in || !dates.check_out) return null;
      return getJson(`${ENDPOINTS.availability}?${new URLSearchParams({ room_type_id: roomTypeId!, check_in_date: dates.check_in, check_out_date: dates.check_out }).toString()}`);
    },
    enabled: Boolean(roomTypeId && dates.check_in && dates.check_out),
  });

  const createReservation = useMutation({
    mutationFn: async () => {
      const hold = await postJson(ENDPOINTS.holds, {
        room_type_id: roomTypeId!,
        check_in_date: dates.check_in,
        check_out_date: dates.check_out,
      });
      return postJson(ENDPOINTS.reservations, { hold_id: (hold as any).hold.id });
    },
  });

  const availabilityData = (availability as any)?.data;
  const available = Boolean(availabilityData?.available);
  const maxUnits = Number(availabilityData?.max_units ?? 0);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold">Complete your booking</h1>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border bg-white p-5">
          <h3 className="font-semibold mb-3">Stay details</h3>
          <label className="block text-xs text-slate-500 mb-1">Check-in</label>
          <input
            type="date"
            className="w-full border rounded px-2 py-1 mb-3 text-sm"
            value={dates.check_in}
            onChange={(e) => setDates({ ...dates, check_in: e.target.value })}
          />
          <label className="block text-xs text-slate-500 mb-1">Check-out</label>
          <input
            type="date"
            className="w-full border rounded px-2 py-1 mb-3 text-sm"
            value={dates.check_out}
            onChange={(e) => setDates({ ...dates, check_out: e.target.value })}
          />
          <label className="block text-xs text-slate-500 mb-1">Guests</label>
          <input
            type="number"
            min="1"
            className="w-full border rounded px-2 py-1 mb-3 text-sm"
            value={guests}
            onChange={(e) => setGuests(e.target.value)}
          />
          {availabilityData && (
            <div className="text-sm">
              {available ? (
                <p className="text-green-700">Available · up to {maxUnits} unit{maxUnits !== 1 ? 's' : ''}</p>
              ) : (
                <p className="text-red-700">Not available for selected dates</p>
              )}
            </div>
          )}
        </div>

        <div className="rounded-xl border bg-white p-5">
          <h3 className="font-semibold mb-3">Price summary</h3>
          <div className="space-y-2">
            <div className="flex justify-between text-sm"><span>Room (per night)</span><span>$250.00</span></div>
            <div className="flex justify-between text-sm"><span>Taxes &amp; fees</span><span className="font-medium">Included</span></div>
            <div className="flex justify-between text-sm border-t pt-2 font-semibold"><span>Total</span><span id="total">$0.00</span></div>
          </div>
        </div>

        <div className="lg:col-span-2 rounded-xl border bg-white p-5">
          <h3 className="font-semibold mb-4">Guests</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-slate-500 mb-1">First name</label>
              <input className="w-full border rounded px-2 py-1 text-sm" defaultValue="Alex" />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Last name</label>
              <input className="w-full border rounded px-2 py-1 text-sm" defaultValue="Traveler" />
            </div>
            <div className="col-span-2">
              <label className="block text-xs text-slate-500 mb-1">Email</label>
              <input className="w-full border rounded px-2 py-1 text-sm" defaultValue="traveler@example.com" />
            </div>
          </div>
        </div>
      </div>

      <button
        disabled={createReservation.isPending || !available || !dates.check_in || !dates.check_out}
        onClick={async () => {
          try {
            await createReservation.mutateAsync();
            router.push('/account');
          } catch (e: any) {
            alert(e?.body?.error?.message ?? 'Booking failed');
          }
        }}
        className="w-full px-5 py-3 text-sm font-semibold text-white bg-slate-900 rounded disabled:bg-slate-400 hover:!bg-slate-800"
      >
        {createReservation.isPending ? 'Processing…' : 'Create reservation'}
      </button>
      {createReservation.isError && (
        <div className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {(createReservation.error as any)?.body?.error?.message ?? 'Booking failed'}
        </div>
      )}
    </div>
  );
}
