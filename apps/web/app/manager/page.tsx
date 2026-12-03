'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getJson } from '@/lib/client';

export default function ManagerPage() {
  const [properties, setProperties] = useState<any[]>([]);

  const { data } = useQuery({
    queryKey: ['manager-properties'],
    queryFn: async () => getJson('/api/v1/properties'),
  });

  useEffect(() => {
    if (data) setProperties((data as any).data ?? []);
  }, [data]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Property manager portal</h1>
      <p className="text-slate-600">Manage your listings, room types, and inventory.</p>

      <div className="rounded-xl border bg-white p-5">
        <h2 className="font-bold mb-4">Your properties</h2>
        {properties.length === 0 ? (
          <p className="text-slate-500">No properties found.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {properties.map((p: any) => (
              <li key={p.id} className="py-3 flex justify-between items-start">
                <div>
                  <p className="font-medium">{p.name}</p>
                  <p className="text-sm text-slate-500">{p.city}, {p.country}</p>
                </div>
                <span className="text-xs bg-slate-100 px-2 py-0.5 rounded text-slate-600 capitalize">{p.status}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
