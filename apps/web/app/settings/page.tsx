'use client';

import { useState } from 'react';
import { AuthGuard } from '@/components/AuthGuard';

export default function SettingsPage() {
  return (
    <AuthGuard>
      <SettingsContent />
    </AuthGuard>
  );
}

function SettingsContent() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Account Settings</h1>
      <p className="text-slate-600 text-sm">
        Manage your TripSphere account preferences.
      </p>

      <div className="rounded-xl border border-slate-100 bg-white p-6">
        <h2 className="font-semibold text-lg text-slate-900 mb-4">Profile</h2>
        <p className="text-slate-500 text-sm mb-6">
          Personal details and preferences are managed through your account.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="text-xs font-medium text-slate-500 uppercase tracking-wider">Email notifications</label>
            <p className="text-sm text-slate-600">Receive booking confirmations and updates.</p>
          </div>
          <div className="space-y-2">
            <label className="text-xs font-medium text-slate-500 uppercase tracking-wider">Marketing emails</label>
            <p className="text-sm text-slate-600">Get travel deals and recommendations.</p>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-100 bg-white p-6">
        <h2 className="font-semibold text-lg text-slate-900 mb-4">Security</h2>
        <p className="text-slate-500 text-sm mb-6">
          Update your password and security settings.
        </p>

        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-xs font-medium text-slate-500 uppercase tracking-wider">Change password</label>
            <p className="text-sm text-slate-600">Update your account password.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
