'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Shield, Lock, User as UserIcon, AlertTriangle } from 'lucide-react';

export default function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const formData = new URLSearchParams();
      formData.append('username', username);
      formData.append('password', password);

      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
      const res = await fetch(`${apiUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formData,
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.detail || 'Authentication failed');
      }

      const data = await res.json();
      
      // Store credentials
      localStorage.setItem('sih_rag_token', data.access_token);
      localStorage.setItem('sih_rag_role', data.role);
      localStorage.setItem('sih_rag_username', data.username);
      
      router.push('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Connection to authentication service failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4 font-mono">
      {/* Background visual element */}
      <div className="absolute inset-0 z-0 bg-[radial-gradient(ellipse_at_center,rgba(6,182,212,0.05),transparent_60%)] pointer-events-none" />

      <div className="relative z-10 w-full max-w-md rounded-lg border border-border bg-card p-8 shadow-2xl tactical-glow">
        {/* Header */}
        <div className="flex flex-col items-center mb-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full border border-primary bg-primary-glow text-primary mb-3">
            <Shield className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold tracking-wider text-gray-100 font-sans">
            INTELLIGENCE ARCHIVE PORTAL
          </h1>
          <p className="text-xs text-muted mt-1 uppercase tracking-widest font-mono">
            Secure Offline Multi-Modal RAG Platform
          </p>
        </div>

        {/* Access Warning */}
        <div className="mb-6 flex gap-3 rounded border border-yellow-500/20 bg-yellow-500/5 p-3 text-xs text-yellow-500/90 leading-relaxed">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <div>
            <strong>AUTHORIZED AUDIT CLASSIFIED:</strong> ACCESS MONITORED UNDER RBAC ENCRYPTION REGULATIONS. UNAUTHORIZED ATTEMPTS LOGGED.
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-gray-400 mb-1 tracking-wider">
              Operator Username
            </label>
            <div className="relative">
              <UserIcon className="absolute left-3 top-2.5 h-4.5 w-4.5 text-muted" />
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="operator_name"
                className="w-full rounded border border-border bg-background py-2 pl-10 pr-4 text-sm text-gray-200 outline-none transition focus:border-primary"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-gray-400 mb-1 tracking-wider">
              Security Credentials
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-2.5 h-4.5 w-4.5 text-muted" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full rounded border border-border bg-background py-2 pl-10 pr-4 text-sm text-gray-200 outline-none transition focus:border-primary"
              />
            </div>
          </div>

          {error && (
            <div className="rounded border border-alert/20 bg-alert/5 p-3 text-xs text-alert font-semibold">
              SECURE LINK ERROR: {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded bg-primary py-2.5 text-sm font-semibold text-background transition hover:bg-primary-hover active:scale-[0.98] disabled:opacity-50"
          >
            {loading ? 'VERIFYING SECURITY TOKENS...' : 'ESTABLISH CONNECT'}
          </button>
        </form>

        <div className="mt-6 text-center text-[10px] text-muted uppercase tracking-wider">
          NTRO Smart Automation Theme — SIH 2026
        </div>
      </div>
    </div>
  );
}
