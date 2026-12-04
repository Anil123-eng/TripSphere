'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { MapPin, Plane, Calendar, Search, Bed, Shield, Headset } from 'lucide-react';

export default function HomePage() {
  const router = useRouter();
  const [destination, setDestination] = useState('');
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [guests, setGuests] = useState('2');
  const [rooms, setRooms] = useState('1');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!destination.trim()) return;
    if (checkIn && checkOut && checkOut <= checkIn) return;
    const params = new URLSearchParams();
    params.set('city', destination.trim());
    if (checkIn) params.set('checkIn', checkIn);
    if (checkOut) params.set('checkOut', checkOut);
    params.set('guests', guests);
    params.set('rooms', rooms);
    router.push(`/hotels?${params.toString()}`);
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <section className="relative overflow-hidden">
        {/* Sky-blue gradient background */}
        <div className="absolute inset-0 bg-gradient-to-r from-slate-50 via-blue-50 to-indigo-50" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
          <div className="lg:flex lg:items-center gap-6 lg:gap-10">
            {/* Hero Content */}
            <div className="text-center lg:text-left lg:pr-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-100 text-blue-600 text-xs font-semibold uppercase tracking-wider mb-4">
                <Plane className="w-3 h-3" />
                Explore the world
              </div>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-slate-900 leading-tight mb-4">
                Explore the World <br />
                <span className="text-blue-600">with TripSphere</span>
              </h1>
              <p className="text-base sm:text-lg text-slate-600 mb-6 max-w-lg mx-auto lg:mx-none lg:mb-0 lg:text-left">
                Find great hotels. Plan your trip. Travel happy.
              </p>
            </div>

            {/* Hero Image: prominent airplane illustration on right */}
            <div className="hidden lg:block flex justify-center">
              <div className="relative w-[320px] h-[320px] animate-float">
                <svg
                  className="absolute top-0 left-0 w-full h-full"
                  viewBox="0 0 320 320"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M80 140 Q 160 70 240 140 Q 300 190 280 240"
                    stroke="white"
                    strokeWidth="10"
                    strokeLinecap="round"
                    opacity="0.95"
                  />
                </svg>
                <div className="absolute bottom-1/4 right-1/4 bg-white rounded-full shadow-xl flex items-center justify-center border border-blue-100 rotate-[-12deg] animate-bounce-slow p-1">
                  <Plane className="w-32 h-32 text-blue-600" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Search bar - floating compact panel */}
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-10">
          <div className="flex justify-center">
            <form className="w-full max-w-4xl bg-white rounded-2xl shadow-xl border border-slate-100 p-1" onSubmit={handleSearch}>
              <div className="grid grid-cols-1 sm:grid-cols-6 gap-2">
                {/* Destination */}
                <div className="relative flex items-center pl-2">
                  <MapPin className="w-5 h-5 text-slate-400 absolute left-2" />
                  <input
                    type="text"
                    placeholder="Destination"
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 text-sm text-slate-900 placeholder-slate-400 outline-none border-none bg-transparent sm:pl-9 md:py-2"
                  />
                </div>
                {/* Check In */}
                <div className="relative flex items-center pl-2">
                  <Calendar className="w-5 h-5 text-slate-400 absolute left-2" />
                  <input
                    type="date"
                    placeholder="Check In"
                    value={checkIn}
                    onChange={(e) => setCheckIn(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 text-sm text-slate-900 placeholder-slate-400 outline-none border-none bg-transparent sm:pl-9 md:py-2 min-w-[150px]"
                  />
                </div>
                {/* Check Out */}
                <div className="relative flex items-center pl-2">
                  <Calendar className="w-5 h-5 text-slate-400 absolute left-2" />
                  <input
                    type="date"
                    placeholder="Check Out"
                    value={checkOut}
                    onChange={(e) => setCheckOut(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 text-sm text-slate-900 placeholder-slate-400 outline-none border-none bg-transparent sm:pl-9 md:py-2 min-w-[150px]"
                  />
                </div>
                {/* Guests */}
                <div className="relative flex items-center pl-2 hidden sm:flex">
                  <span className="absolute left-2 w-5 h-5 text-slate-400 flex items-center justify-center">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                  </span>
                  <input
                    type="number"
                    min="1"
                    placeholder="Guests"
                    value={guests}
                    onChange={(e) => setGuests(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 text-sm text-slate-900 placeholder-slate-400 outline-none border-none bg-transparent sm:pl-9 md:py-2"
                  />
                </div>
                {/* Rooms */}
                <div className="relative flex items-center pl-2 hidden sm:flex">
                  <span className="absolute left-2 w-5 h-5 text-slate-400 flex items-center justify-center">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><path d="M2 8h18a2 2 0 0 1 2 2v10"/><path d="M2 17h20"/></svg>
                  </span>
                  <input
                    type="number"
                    min="1"
                    placeholder="Rooms"
                    value={rooms}
                    onChange={(e) => setRooms(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 text-sm text-slate-900 placeholder-slate-400 outline-none border-none bg-transparent sm:pl-9 md:py-2"
                  />
                </div>
                {/* Search button */}
                <div className="flex items-end">
                  <button
                    type="submit"
                    className="w-full bg-blue-600 text-white px-5 py-2 rounded-xl font-semibold text-sm hover:bg-blue-700 transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-500/20 active:scale-95"
                  >
                    <Search className="w-4 h-4" /> Search
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="bg-white py-10 border-y border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-8">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mb-2">Why choose TripSphere?</h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-2xl mx-auto">
              Simple, reliable, and built for travelers. Everything you need to plan your next trip.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <FeatureCard
              icon={<Bed className="w-5 h-5 text-blue-600" />}
              title="Best Hotels"
              subtitle="Comfort stays worldwide"
            />
            <FeatureCard
              icon={<Shield className="w-5 h-5 text-blue-600" />}
              title="Secure Booking"
              subtitle="Book with confidence"
            />
            <FeatureCard
              icon={<Headset className="w-5 h-5 text-blue-600" />}
              title="24/7 Support"
              subtitle="We're here to help"
            />
          </div>
        </div>
      </section>
    </div>
  );
}

function FeatureCard({
  icon,
  title,
  subtitle,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="group p-4 rounded-2xl border border-slate-100 bg-white hover:border-blue-200 hover:shadow-lg hover:shadow-blue-50/10 transition-all duration-300">
      <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600 mb-3 group-hover:bg-blue-600 group-hover:text-white transition-colors duration-300">
        {icon}
      </div>
      <h3 className="text-base font-bold text-slate-900 mb-1 group-hover:text-blue-600 transition-colors">
        {title}
      </h3>
      <p className="text-xs text-slate-500 leading-relaxed">{subtitle}</p>
    </div>
  );
}
