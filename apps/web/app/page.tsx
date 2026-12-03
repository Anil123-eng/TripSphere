'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Plane, Cloud, MapPin, Calendar, Users, Building, Shield, Headset, ArrowRight } from 'lucide-react';
import { getJson, ENDPOINTS } from '@/lib/client';

export default function HomePage() {
  const [destination, setDestination] = useState('');
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [guests, setGuests] = useState('2');
  const [rooms, setRooms] = useState('1');

  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  const { data, isLoading, error } = useQuery({
    queryKey: ['search', destination, checkIn, checkOut, guests, rooms],
    queryFn: async () => {
      const res = await getJson(
        `${ENDPOINTS.search}?${new URLSearchParams({ destination, check_in: checkIn, check_out: checkOut, guests }).toString()}`
      );
      return res;
    },
    enabled: Boolean(destination),
  });

  const properties = (data as any)?.properties ?? [];
  const source = (data as any)?.source ?? 'api';

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!destination) return;
  };

  const isValid = Boolean(destination && checkIn && checkOut && guests && rooms);

  return (
    <div className="min-h-screen bg-slate-50">
      <section className="relative bg-gradient-to-b from-blue-50 via-white to-slate-50 overflow-hidden">
        <div className="absolute inset-0 opacity-20 pointer-events-none">
          <svg
            className="w-full h-full"
            viewBox="0 0 1440 320"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M0,192L48,202.7C96,213,192,235,288,229.3C384,224,480,192,576,192C672,192,768,224,864,229.3C960,235,1056,213,1152,224C1248,235,1344,277,1392,298.7L1440,320L1440,320L1440,320L1440,320L1440,320L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z"
              fill="currentColor"
            />
          </svg>
        </div>
        <div className="max-w-7xl mx-auto px-4 py-12 sm:px-6 lg:px-12 relative z-10">
          <div className="lg:grid lg:grid-cols-2 lg:items-center gap-10">
            <div className="text-center lg:text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-100 text-blue-700 text-xs font-semibold mb-6 uppercase tracking-wider">
                <Plane className="w-3 h-3" />
                Explore the world
              </div>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-slate-900 leading-tight mb-6">
                Explore the World with TripSphere
              </h1>
              <p className="text-lg text-slate-600 mb-8 max-w-lg mx-auto lg:mx-auto">
                Find great hotels. Plan your trip. Travel happy.
              </p>
              <form onSubmit={handleSearch} className="max-w-xl mx-auto lg:mx-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-lg">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1 uppercase tracking-wider">
                      Destination
                    </label>
                    <input
                      className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      value={destination}
                      onChange={(e) => setDestination(e.target.value)}
                      placeholder="Where to?"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1 uppercase tracking-wider">
                      Check-in
                    </label>
                    <input
                      type="date"
                      className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      value={checkIn}
                      onChange={(e) => setCheckIn(e.target.value)}
                      min={today}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1 uppercase tracking-wider">
                      Check-out
                    </label>
                    <input
                      type="date"
                      className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      value={checkOut}
                      onChange={(e) => setCheckOut(e.target.value)}
                      min={tomorrow}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1 uppercase tracking-wider">
                      Guests
                    </label>
                    <input
                      type="number"
                      min="1"
                      className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      value={guests}
                      onChange={(e) => setGuests(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1 uppercase tracking-wider">
                      Rooms
                    </label>
                    <input
                      type="number"
                      min="1"
                      className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      value={rooms}
                      onChange={(e) => setRooms(e.target.value)}
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      disabled={!isValid}
                      className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-200 text-white text-sm font-semibold py-3 px-4 rounded-lg transition"
                    >
                      Search
                    </button>
                  </div>
                </div>
              </form>
            </div>

            <div className="hidden lg:block flex items-center justify-center">
              <div className="relative">
                <div className="absolute inset-0 bg-blue-200 rounded-full opacity-50 animate-pulse" />
                <div className="relative w-48 h-48 bg-white rounded-full flex items-center justify-center shadow-xl border border-slate-200">
                  <div className="flex flex-col items-center gap-1">
                    <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mb-2">
                      <Plane className="w-8 h-8 text-blue-600" />
                    </div>
                    <div className="w-3 h-3 rounded-full bg-blue-400 animate-pulse" />
                    <div className="w-2 h-2 rounded-full bg-blue-300 animate-pulse" style={{ animationDelay: '200ms' }} />
                    <div className="w-2 h-2 rounded-full bg-blue-300 animate-pulse" style={{ animationDelay: '400ms' }} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-2xl font-bold text-slate-900 mb-3">Why choose TripSphere?</h2>
            <p className="text-slate-600 max-w-2xl mx-auto">
              Simple, reliable, and built for travelers. Everything you need to plan your next trip.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            <FeatureCard
              icon={<MapPin className="w-6 h-6 text-blue-600" />}
              title="Best Hotels"
              description={
                <>
                  Discover and compare quality hotels across destinations. Browse detailed listings, view
                  photos, check amenities, and choose the perfect place to stay for your trip.
                </>
              }
              href="/hotels"
            />
            <FeatureCard
              icon={<Shield className="w-6 h-6 text-blue-600" />}
              title="Secure Booking"
              description={
                <>
                  Confirm your reservation with clear booking details, transparent cancellation rules, and a
                  guided checkout flow. Your booking summary is shown before you confirm.
                </>
              }
              href="/about"
            />
            <FeatureCard
              icon={<Headset className="w-6 h-6 text-blue-600" />}
              title="24/7 Support"
              description={
                <>
                  Get help anytime. View FAQs, submit a support request, or contact our team. We’re here to
                  assist you before, during, and after your trip.
                </>
              }
              href="/contact"
            />
          </div>
        </div>
      </section>

      {error && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-lg bg-red-50 p-4 text-sm text-red-800 mb-8">
            Search failed: {(error as any).message ?? String(error)}
          </div>
        </div>
      )}

      {destination && !isLoading && !error && (
        <section className="py-16 bg-slate-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Results for "{destination}"
                </h2>
                <p className="text-sm text-slate-500">
                  {properties.length} result{properties.length !== 1 ? 's' : ''} ·
                  {source === 'search_service' ? 'Ranked by search service' : 'Fallback: database listing'}
                </p>
              </div>
            </div>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {properties.length === 0 ? (
                <div className="col-span-3 text-center py-20">
                  <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-3 text-slate-400">
                    <Cloud className="w-6 h-6" />
                  </div>
                  <h3 className="font-semibold text-slate-900 mb-2">No hotels found</h3>
                  <p className="text-slate-500 max-w-xs mx-auto">
                    Try adjusting your destination or dates.
                  </p>
                </div>
              ) : (
                properties.map((p: any) => (
                  <PropertyCard key={p.id} property={p} />
                ))
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

function FeatureCard({
  icon,
  title,
  description,
  href,
}: {
  icon: React.ReactNode;
  title: string;
  description: React.ReactNode;
  href: string;
}) {
  return (
    <Link href={href} className="group block rounded-2xl border border-slate-200 bg-white p-6 hover:border-blue-300 hover:shadow-md transition">
      <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600 mb-4 group-hover:bg-blue-100 transition">
        {icon}
      </div>
      <h3 className="font-semibold text-slate-900 mb-2">{title}</h3>
      <p className="text-sm text-slate-600 leading-relaxed">{description}</p>
    </Link>
  );
}

function PropertyCard({ property }: { property: any }) {
  return (
    <Link
      href={`/properties/${property.id}`}
      className="block rounded-xl border border-slate-200 bg-white overflow-hidden hover:shadow-md transition"
    >
      <div className="h-40 bg-slate-200 flex items-center justify-center text-sm text-slate-500 font-medium">
        {property.name}
      </div>
      <div className="p-4">
        <h3 className="font-semibold text-slate-900">{property.name}</h3>
        <p className="text-sm text-slate-500">{property.city}, {property.country}</p>
        {property.price_per_night != null && (
          <p className="mt-2 font-semibold text-blue-600">
            From ${Number(property.price_per_night).toLocaleString()}/night
          </p>
        )}
      </div>
    </Link>
  );
}
