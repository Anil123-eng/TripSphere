'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useQuery, useMutation } from '@tanstack/react-query';
import { getJson, postJson, ENDPOINTS } from '@/lib/client';

export default function PropertyDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = (params as any).id;

  const { data: property, isLoading } = useQuery({
    queryKey: ['property', id],
    queryFn: async () => getJson(ENDPOINTS.property(id)),
  });

  const [dates, setDates] = useState({ check_in: '', check_out: '' });
  const [guests, setGuests] = useState('2');

  const createHold = useMutation({
    mutationFn: async () => {
      return postJson(ENDPOINTS.holds, {
        room_type_id: (property as any)?.room_types?.[0]?.id,
        check_in_date: dates.check_in,
        check_out_date: dates.check_out,
      });
    },
  });

  const roomTypes = (property as any)?.room_types ?? [];

  if (isLoading) return <p className="text-slate-500">Loading property…</p>;
  if (!property) return <p className="text-slate-500">Property not found.</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <div className="flex-1">
          <h1 className="text-2xl font-bold">{property.name}</h1>
          <p className="text-slate-600">{property.city}, {property.country}</p>
          {property.description && <p className="mt-2">{property.description}</p>}
        </div>
        <div className="w-full lg:w-72 rounded-xl border bg-slate-100 p-4">
          <h3 className="font-semibold mb-3">Select dates</h3>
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
            className="w-full border rounded px-2 py-1 mb-4 text-sm"
            value={guests}
            onChange={(e) => setGuests(e.target.value)}
          />
          <button
            disabled={createHold.isPending || !dates.check_in || !dates.check_out}
            onClick={() => router.push(`/book?propertyId=${id}&roomType=${roomTypes[0]?.id}&checkIn=${dates.check_in}&checkOut=${dates.check_out}&guests=${guests}`)}
            className="w-full px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded disabled:bg-slate-400 hover:!bg-slate-800"
          >
            {createHold.isPending ? 'Checking availability…' : 'Check availability'}
          </button>
        </div>
      </div>

      <h2 className="text-xl font-bold">Room types</h2>
      <div className="grid gap-4 md:grid-cols-3">
        {roomTypes.map((rt: any) => (
          <div key={rt.id} className="rounded-xl border bg-white p-4">
            <h3 className="font-semibold">{rt.name}</h3>
            <p className="text-sm text-slate-500">{rt.capacity} guests · {rt.total_units} unit{rt.total_units !== 1 ? 's' : ''}</p>
            <p className="text-sm font-mono">Units available depend on dates</p>
          </div>
        ))}
      )}
    </div>
  );
}
