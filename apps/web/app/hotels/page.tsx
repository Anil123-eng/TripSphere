'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { MapPin, DollarSign, Star, Filter, SortAsc, SortDesc, Building2 } from 'lucide-react';
import { getJson } from '@/lib/client';

import { Suspense } from 'react';

export default function HotelsPage() {
  return (
    <Suspense fallback={<div className="text-center py-20 text-slate-500">Loading hotels…</div>}>
      <HotelsPageContent />
    </Suspense>
  );
}

function HotelsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [city, setCity] = useState(searchParams.get('city') ?? '');
  const [rating, setRating] = useState(searchParams.get('rating') ?? '');
  const [priceMax, setPriceMax] = useState(searchParams.get('priceMax') ?? '');
  const [amenity, setAmenity] = useState(searchParams.get('amenity') ?? '');
  const [sort, setSort] = useState(searchParams.get('sort') ?? 'recommended');

  const { data, isLoading, error } = useQuery({
    queryKey: ['hotels', city, rating, priceMax, amenity, sort],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (city) params.set('city', city);
      const res = await getJson(`${process.env.NEXT_PUBLIC_API_BASE_URL || '/api'}/api/v1/properties?${params.toString()}`);
      return res;
    },
    enabled: true,
  });

  const properties = (data as any)?.data ?? [];
  const meta = (data as any)?.meta ?? {};

  const amenities = ['Wi-Fi', 'Pool', 'Spa', 'Gym', 'Restaurant', 'Parking', 'Air Conditioning', 'Bar'];

  const handleFilterChange = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value); else params.delete(key);
    router.push(`/hotels?${params.toString()}`);
  };

  if (isLoading) return <div className="text-center py-20 text-slate-500">Loading hotels…</div>;
  if (error) return (
    <div className="max-w-xl mx-auto text-center py-20">
      <div className="rounded-lg bg-red-50 p-4 text-sm text-red-800 mx-auto mb-6">
        Failed to load hotels: {(error as any).message ?? String(error)}
      </div>
      <button
        onClick={() => router.push('/')}
        className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded hover:bg-blue-700"
      >
        Back to home
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Hotels</h1>
            <p className="text-slate-600">Find your perfect stay</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleFilterChange('sort', 'recommended')}
              className={`px-3 py-2 text-xs font-medium rounded border ${sort === 'recommended' ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}
            >
              Recommended
            </button>
            <button
              onClick={() => handleFilterChange('sort', 'price_asc')}
              className={`px-3 py-2 text-xs font-medium rounded border ${sort === 'price_asc' ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}
            >
              <SortAsc className="w-3 h-3 mr-1" /> Price low to high
            </button>
            <button
              onClick={() => handleFilterChange('sort', 'price_desc')}
              className={`px-3 py-2 text-xs font-medium rounded border ${sort === 'price_desc' ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}
            >
              <SortDesc className="w-3 h-3 mr-1" /> Price high to low
            </button>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-8">
          <aside className="lg:w-64 flex-shrink-0 space-y-6">
            <div>
              <h3 className="font-bold text-slate-900 mb-3">Filters</h3>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1 uppercase tracking-wider">City</label>
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="City"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1 uppercase tracking-wider">Max price / night</label>
                  <input
                    type="number"
                    value={priceMax}
                    onChange={(e) => setPriceMax(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g. 300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1 uppercase tracking-wider">Min rating</label>
                  <select
                    value={rating}
                    onChange={(e) => setRating(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Any</option>
                    <option value="4">4★ and up</option>
                    <option value="3">3★ and up</option>
                    <option value="2">2★ and up</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1 uppercase tracking-wider">Amenity</label>
                  <select
                    value={amenity}
                    onChange={(e) => setAmenity(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Any amenity</option>
                    {amenities.map((a) => (
                      <option key={a} value={a}>{a}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </aside>

          <div className="flex-1">
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm text-slate-500">
                {properties.length} hotel{properties.length !== 1 ? 's' : ''} found
              </span>
            </div>

            {properties.length === 0 ? (
              <div className="text-center py-20">
                <Building2 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <h3 className="font-semibold text-slate-900 mb-2">No hotels found</h3>
                <p className="text-slate-500 max-w-xs mx-auto">
                  Try adjusting your filters or search for a different destination.
                </p>
              </div>
            ) : (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {properties.map((p: any) => (
                  <HotelCard key={p.id} hotel={p} />
                ))}
              </div>
            )}

            {meta.total_pages && meta.total_pages > 1 && (
              <div className="mt-8 flex items-center justify-center gap-2">
                {[...Array(meta.total_pages)].map((_, i) => {
                  const page = i + 1;
                  const params = new URLSearchParams(searchParams.toString());
                  params.set('page', String(page));
                  return (
                    <button
                      key={page}
                      onClick={() => router.push(`/hotels?${params.toString()}`)}
                      className={`w-8 h-8 rounded border flex items-center justify-center text-sm font-medium transition ${
                        page === Number(searchParams.get('page')) || (!searchParams.get('page') && page === 1)
                          ? 'bg-blue-600 border-blue-600 text-white'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {page}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function HotelCard({ hotel }: { hotel: any }) {
  const price = hotel.price_per_night ?? 150;
  const rating = hotel.rating ?? 4.5;
  const location = `${hotel.city ?? 'Unknown'}, ${hotel.country ?? 'Unknown'}`;

  return (
    <Link
      href={`/properties/${hotel.id}`}
      className="group block rounded-2xl border border-slate-200 bg-white overflow-hidden hover:shadow-lg transition"
    >
      <div className="relative h-48 bg-slate-200 overflow-hidden">
        {hotel.cover_image_url ? (
          <img src={hotel.cover_image_url} alt={hotel.name} className="w-full h-full object-cover" />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-slate-400 text-sm font-medium">
            {hotel.name}
          </div>
        )}
        <div className="absolute top-3 left-3 bg-white/90 backdrop-blur px-2 py-1 rounded text-xs font-semibold text-slate-700 shadow-sm">
          ${price}/night
        </div>
      </div>
      <div className="p-4">
        <div className="flex items-center justify-between mb-1">
          <h3 className="font-semibold text-slate-900 group-hover:text-blue-600 transition">{hotel.name}</h3>
          <div className="flex items-center gap-1 text-sm font-semibold text-amber-500">
            <Star className="w-3 h-3 fill-current" />
            {rating}
          </div>
        </div>
        <p className="text-sm text-slate-500 mb-3 flex items-center gap-1">
          <MapPin className="w-3 h-3" />
          {location}
        </p>
        <div className="flex items-center justify-between">
          <div className="text-sm font-medium text-slate-600">
            <DollarSign className="w-3 h-3 mr-1" />
            From ${price}/night
          </div>
        </div>
      </div>
    </Link>
  );
}
