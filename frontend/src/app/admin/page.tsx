'use client';

import { useState, useEffect } from 'react';
import Sidebar from '@/components/Sidebar';
import { ShieldCheck, Terminal, Users, List, RefreshCw } from 'lucide-react';

interface AuditLog {
  id: number;
  user_id?: number;
  username?: string;
  action: string;
  target?: string;
  ip_address?: string;
  timestamp: string;
}

export default function AdminConsole() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchLogs = async () => {
    try {
      const token = localStorage.getItem('sih_rag_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
      const res = await fetch(`${apiUrl}/api/v1/admin/audit-logs`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setLogs(data);
      }
    } catch (err) {
      console.error('Failed to load audit logs:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchLogs();
  };

  return (
    <div className="flex h-screen w-screen bg-background overflow-hidden">
      <Sidebar />

      <main className="flex-1 flex flex-col overflow-y-auto p-8 font-mono">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border pb-6 mb-8">
          <div>
            <h1 className="text-2xl font-bold tracking-wider text-gray-100 font-sans">ADMIN SECURITY CONSOLE</h1>
            <p className="text-xs text-muted uppercase mt-1">Audit logs, system events, and role management dashboard</p>
          </div>
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-2 rounded border border-border bg-card px-4 py-2 text-xs text-primary transition hover:bg-border/30 active:scale-[0.98] disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            <span>REFRESH AUDIT TRAILS</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-8">
          {/* Audit Logs Table */}
          <div className="border border-border bg-card rounded p-6">
            <h2 className="text-sm font-semibold tracking-wider text-gray-200 mb-6 uppercase flex items-center gap-2">
              <Terminal className="h-4 w-4 text-primary" />
              Security Audit Logs ({logs.length})
            </h2>
            
            {loading ? (
              <div className="flex justify-center items-center py-12">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent"></div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border/80 text-[10px] text-muted uppercase tracking-wider">
                      <th className="pb-3 font-semibold">Log Timestamp</th>
                      <th className="pb-3 font-semibold">User Operator</th>
                      <th className="pb-3 font-semibold">Access Event</th>
                      <th className="pb-3 font-semibold">Target Entity</th>
                      <th className="pb-3 font-semibold">IP Origin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40 text-xs text-gray-300">
                    {logs.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-muted uppercase">
                          No audit event records available in database.
                        </td>
                      </tr>
                    ) : (
                      logs.map((log) => (
                        <tr key={log.id} className="hover:bg-border/10">
                          <td className="py-3 font-mono text-[11px] text-muted">
                            {new Date(log.timestamp).toLocaleString()}
                          </td>
                          <td className="py-3 font-semibold text-gray-200">
                            {log.username}
                          </td>
                          <td className="py-3 font-semibold">
                            <span className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              log.action.includes('failure') || log.action.includes('delete')
                                ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                                : 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20'
                            }`}>
                              {log.action.toUpperCase()}
                            </span>
                          </td>
                          <td className="py-3 truncate max-w-sm" title={log.target}>
                            {log.target || 'System Context'}
                          </td>
                          <td className="py-3 font-mono text-muted">
                            {log.ip_address || '127.0.0.1'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
