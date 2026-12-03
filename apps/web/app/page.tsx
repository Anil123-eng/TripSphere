'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { getJson, postJson, ENDPOINTS } from '@/lib/client';

export default function SearchPage() {
  const [destination, setDestination] = useState('');
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [guests, setGuests] = useState('2');

  const { data, isLoading, error } = useQuery({
    queryKey: ['properties', destination, checkIn, checkOut, guests],
    queryFn: async () => {
      const res = await getJson(
        `${ENDPOINTS.search}?${new URLSearchParams({ destination, check_in: checkIn, check_out: checkOut, guests: guests }).toString()}`
      );
      return res;
    },
    enabled: Boolean(destination),
  });

  const properties = (data as any)?.properties ?? [];
  const source = (data as any)?.source ?? 'api';

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row gap-4 items-end">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-sm font-medium text-slate-700 mb-1">Destination</label>
          <input
            className="w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="e.g. Malibu, New York"
          />
        </div>
        <div className="w-full lg:w-auto min-w-[150px]">
          <label className="block text-sm font-medium text-slate-700 mb-1">Check-in</label>
          <input type="date" className="w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
        </div>
        <div className="w-full lg:w-auto min-w-[150px]">
          <label className="block text-sm font-medium text-slate-700 mb-1">Check-out</label>
          <input type="date" className="w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} />
        </div>
        <div className="w-full lg:w-auto min-w-[120px]">
          <label className="block text-sm font-medium text-slate-700 mb-1">Guests</label>
          <input type="number" min="1" className="w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500" value={guests} onChange={(e) => setGuests(e.target.value)} />
        </div>
        <button
          onClick={() => {}}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded hover:bg-slate-800"
          disabled={!destination}
        >
          Search
        </button>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 p-4 text-sm text-red-800">
          Search failed: {(error as any).message ?? String(error)}
        </div>
      )}

      {isLoading && <p className="text-slate-500">Searching…</p>}

      {destination && !isLoading && !error ? (
        <>
          <div className="flex items-center gap-2 text-sm text-slate-500">
            {properties.length} result{properties.length !== 1 ? 's' : ''}
            <span className="opacity-60">·</span> {source === 'search_service' ? 'Ranked by search service' : 'Fallback: database listing'}
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {properties.map((p: any) => (
              <PropertyCard key={p.id} property={p} />
            ))}
          </div>
        </>
      ) : (
        <div className="text-slate-500">Enter a destination to search properties.</div>
      )}
    </div>
  );
}

function PropertyCard({ property }: { property: any }) {
  return (
    <Link href={`/properties/${property.id}`} className="block rounded-xl border bg-white p-4 hover:shadow-md transition">
      <div className="h-32 rounded-lg bg-slate-200 mb-3 flex items-center justify-center text-sm text-slate-500">
        {property.name}
      </div>
      <h3 className="font-semibold">{property.name}</h3>
      <p className="text-sm text-slate-500">{property.city}, {property.country}</p>
      {property.price_per_night != null && (
        <p className="mt-1 font-semibold">From ${Number(property.price_per_night).toLocaleString()}/night</p>
      )}
    </Link>
  );
}
