'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { postJson, ENDPOINTS } from '@/lib/client';

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const register = searchParams.get('register') === '1';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [error, setError] = useState('');

  const mutation = useMutation({
    mutationFn: async () => {
      if (register) {
        return postJson(ENDPOINTS.register, { email, password, first_name: firstName, last_name: lastName, role: 'traveler' });
      }
      return postJson(ENDPOINTS.login, { email, password });
    },
    onSuccess: () => router.push('/'),
    onError: (e: any) => setError(e?.body?.error?.message ?? 'Authentication failed'),
  });

  return (
    <div className="max-w-md mx-auto py-10 px-4">
      <div className="rounded-xl border bg-white p-6">
        <h1 className="text-xl font-bold mb-4">{register ? 'Create account' : 'Sign in'}</h1>
        {error && (
          <div className="mb-4 rounded bg-red-50 p-3 text-sm text-red-800">{error}</div>
        )}
        <div className="space-y-3">
          <input
            className="w-full border rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
          />
          <input
            className="w-full border rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
          />
          {register && (
            <>
              <input
                className="w-full border rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="First name"
              />
              <input
                className="w-full border rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Last name"
              />
            </>
          )}
          <button
            disabled={mutation.isPending}
            onClick={() => mutation.mutate()}
            className="w-full px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded disabled:bg-slate-400 hover:!bg-slate-800"
          >
            {mutation.isPending ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
          </button>
        </div>
        <p className="mt-4 text-sm text-slate-600">
          {register ? 'Already have an account?' : 'Need an account?'}
          {' '}
          <a
            href={register ? '/login' : '/login?register=1'}
            className="text-blue-600 hover:text-blue-500 underline"
          >
            {register ? 'Sign in' : 'Create account'}
          </a>
        </p>
      </div>
    </div>
  );
}
