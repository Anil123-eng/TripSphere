'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import { useQuery, useMutation } from '@tanstack/react-query';
import { getJson, postJson, ENDPOINTS } from '@/lib/client';
import {
  MapPin, Star, DollarSign, Clock, Bed, Wifi, Building2, ArrowRight,
  Shield, Calendar, Users, Check, Circle, Info,
} from 'lucide-react';

export default function PropertyDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = (params as any).id;

  const { data: property, isLoading, error } = useQuery({
    queryKey: ['property', id],
    queryFn: async () => getJson(ENDPOINTS.property(id)),
  });

  const [dates, setDates] = useState({ check_in: '', check_out: '' });
  const [guests, setGuests] = useState('2');
  const [selectedRoomType, setSelectedRoomType] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  const createHold = useMutation({
    mutationFn: async () => {
      if (!selectedRoomType || !dates.check_in || !dates.check_out) throw new Error('Please select room and dates');
      return postJson(ENDPOINTS.holds, {
        room_type_id: selectedRoomType,
        check_in_date: dates.check_in,
        check_out_date: dates.check_out,
      });
    },
  });

  const body = property as any;
  const p = body?.data?.property ?? body?.property ?? body;
  const roomTypes = body?.data?.room_types ?? body?.room_types ?? [];
  const images = body?.data?.images ?? body?.images ?? [];
  const cover = images.find((i: any) => i.is_cover)?.image_url ?? images[0]?.image_url;

  if (isLoading) return <div className="text-center py-20 text-slate-500">Loading property…</div>;
  if (error) return <div className="text-center py-20 text-slate-500">Property not found.</div>;
  if (!p) return <div className="text-center py-20 text-slate-500">Property not found.</div>;

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Link href="/hotels" className="inline-flex items-center gap-1 text-sm text-blue-600 hover:text-blue-500 mb-6">
          <ArrowRight className="w-4 h-4" /> Back to hotels
        </Link>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Left column: image gallery */}
          <div className="lg:col-span-2 space-y-4">
            <div className="relative h-56 bg-slate-200 rounded-xl overflow-hidden shadow-sm">
              {cover ? <img src={cover} alt={p.name} className="w-full h-full object-cover" /> : <div className="absolute inset-0 flex items-center justify-center text-slate-400 text-sm font-medium">{p.name}</div>}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {images.filter((i:any)=>!i.is_cover).map((img:any, idx:number) => (
                <div key={idx} className="h-24 rounded-xl overflow-hidden shadow-sm">
                  <img src={img.image_url} alt={img.alt_text || p.name} className="w-full h-full object-cover" />
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900 mb-3">Amenities</h2>
              <div className="grid grid-cols-4 gap-2">
                {[
                  { name: 'Wi-Fi', icon: <Wifi className="w-4 h-4" /> },
                  { name: 'Pool', icon: <Circle className="w-4 h-4" /> },
                  { name: 'Spa', icon: <Shield className="w-4 h-4" /> },
                  { name: 'Gym', icon: <Circle className="w-4 h-4" /> },
                  { name: 'Restaurant', icon: <Building2 className="w-4 h-4" /> },
                  { name: 'Parking', icon: <Circle className="w-4 h-4" /> },
                  { name: 'AC', icon: <Snowflake className="w-4 h-4" /> },
                  { name: 'Bar', icon: <Circle className="w-4 h-4" /> },
                ].map((a, i) => (
                  <div key={i} className="flex items-center gap-2 p-2 rounded-lg bg-slate-50">
                    <div className="w-6 h-6 rounded bg-blue-100 flex items-center justify-center text-blue-600">{a.icon}</div>
                    <span className="text-xs font-medium text-slate-700">{a.name}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900 mb-3">Policies</h2>
              <div className="grid grid-cols-3 gap-2 text-sm text-slate-600">
                <div className="flex items-start gap-2">
                  <Clock className="w-4 h-4 text-slate-400 mt-0.5" />
                  <div>
                    <span className="font-medium text-slate-900">Check-in</span>
                    <p className="text-xs text-slate-500">From 3:00 PM</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Clock className="w-4 h-4 text-slate-400 mt-0.5" />
                  <div>
                    <span className="font-medium text-slate-900">Check-out</span>
                    <p className="text-xs text-slate-500">By 11:00 AM</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Shield className="w-4 h-4 text-slate-400 mt-0.5" />
                  <div>
                    <span className="font-medium text-slate-900">Cancellation</span>
                    <p className="text-xs text-slate-500">Free cancellation up to 24 hours before check-in</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right column: details */}
          <div className="lg:col-span-1 space-y-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-slate-400" />
                <h1 className="text-2xl font-bold text-slate-900">{p.name}</h1>
              </div>
              <p className="text-sm text-slate-500 flex items-center gap-1">
                <MapPin className="w-3 h-3" />
                {p.city}, {p.country}
              </p>
              {p.description && <p className="text-sm text-slate-600 leading-relaxed">{p.description}</p>}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="font-bold text-slate-900 mb-3">Room types</h3>
              <div className="space-y-3">
                {roomTypes.length === 0 ? (
                  <p className="text-sm text-slate-500">No room types available.</p>
                ) : (
                  roomTypes.map((rt: any) => (
                    <div
                      key={rt.id}
                      onClick={() => setSelectedRoomType(rt.id)}
                      className={`rounded-lg border p-3 cursor-pointer transition ${selectedRoomType === rt.id ? 'border-blue-500 bg-blue-50' : 'border-slate-200 hover:border-blue-200'}`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold text-slate-900">{rt.name}</span>
                        <span className="text-xs font-semibold text-blue-600">
                          ${Math.round((rt as any).base_price ?? 150)}/night
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        {rt.capacity} guests · {rt.total_units} unit{rt.total_units !== 1 ? 's' : ''}
                      </p>
                      {selectedRoomType === rt.id && (
                        <div className="mt-2 flex items-center gap-1 text-xs text-blue-600">
                          <Check className="w-3 h-3" />
                          Selected
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="font-bold text-slate-900 mb-3">Book your stay</h3>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1 uppercase tracking-wider">Check-in date</label>
                  <input
                    type="date"
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    value={dates.check_in}
                    onChange={(e) => setDates({ ...dates, check_in: e.target.value })}
                    min={today}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1 uppercase tracking-wider">Check-out date</label>
                  <input
                    type="date"
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    value={dates.check_out}
                    onChange={(e) => setDates({ ...dates, check_out: e.target.value })}
                    min={tomorrow}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1 uppercase tracking-wider">Guests</label>
                  <input
                    type="number"
                    min="1"
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    value={guests}
                    onChange={(e) => setGuests(e.target.value)}
                  />
                </div>
                <button
                  onClick={() => {
                    if (!selectedRoomType) {
                      alert('Please select a room type');
                      return;
                    }
                    if (!dates.check_in || !dates.check_out) {
                      alert('Please select both dates');
                      return;
                    }
                    router.push(
                      `/book?propertyId=${p.id}&roomType=${selectedRoomType}&checkIn=${dates.check_in}&checkOut=${dates.check_out}&guests=${guests}`
                    );
                  }}
                  disabled={createHold.isPending || !selectedRoomType || !dates.check_in || !dates.check_out}
                  className="w-full px-4 py-3 text-sm font-semibold text-white bg-blue-600 rounded hover:bg-blue-700 disabled:bg-blue-200 transition"
                >
                  {createHold.isPending ? 'Checking availability…' : 'Continue to booking'}
                </button>
              </div>
            </div>

          </div>
        </div>

      </div>
    </div>
  );
}

function Snowflake({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="2" x2="12" y2="22" />
      <line x1="5" y1="12" x2="19" y2="12" />
      <path d="M5.5 5.5 18.5 18.5" />
      <path d="M18.5 5.5 5.5 18.5" />
    </svg>
  );
}
