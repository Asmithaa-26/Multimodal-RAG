'use client';

import { useEffect, useState } from 'react';
import Sidebar from '@/components/Sidebar';
import { Database, FileText, CheckCircle, Cpu, RefreshCw, Layers } from 'lucide-react';

export default function Dashboard() {
  const [stats, setStats] = useState<any>({
    total_users: 0,
    total_documents: 0,
    total_chunks: 0,
    total_entities: 0,
    total_relationships: 0,
    storage_size_bytes: 0,
    documents_by_type: {},
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchStats = async () => {
    try {
      const token = localStorage.getItem('sih_rag_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
      const res = await fetch(`${apiUrl}/api/v1/admin/stats`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.ok) {
        const data = await res.json();
        setStats(data);
      }
    } catch (err) {
      console.error('Failed to retrieve system metrics:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchStats();
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="flex h-screen w-screen bg-background overflow-hidden">
      {/* Navigation Sidebar */}
      <Sidebar />

      {/* Main Panel */}
      <main className="flex-1 flex flex-col overflow-y-auto p-8 font-mono">
        {/* Top Header */}
        <div className="flex items-center justify-between border-b border-border pb-6 mb-8">
          <div>
            <h1 className="text-2xl font-bold tracking-wider text-gray-100 font-sans">SYSTEM INTEGRITY DASHBOARD</h1>
            <p className="text-xs text-muted uppercase mt-1">Real-time status updates of local ingestion clusters</p>
          </div>
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-2 rounded border border-border bg-card px-4 py-2 text-xs text-primary transition hover:bg-border/30 active:scale-[0.98] disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            <span>FORCE RE-POLL</span>
          </button>
        </div>

        {loading ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="flex flex-col items-center gap-3">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent"></div>
              <div className="text-xs text-primary font-semibold">QUERYING AGENTS...</div>
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Status overview cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="border border-border bg-card rounded p-6 flex items-start justify-between">
                <div>
                  <div className="text-xs text-muted uppercase tracking-wider mb-2">Ingested Files</div>
                  <div className="text-2xl font-bold text-gray-100">{stats.total_documents}</div>
                  <div className="text-[10px] text-muted mt-2">PDF, DOCX, IMG, AUDIO</div>
                </div>
                <div className="h-10 w-10 rounded bg-primary-glow border border-primary/20 flex items-center justify-center text-primary">
                  <FileText className="h-5 w-5" />
                </div>
              </div>

              <div className="border border-border bg-card rounded p-6 flex items-start justify-between">
                <div>
                  <div className="text-xs text-muted uppercase tracking-wider mb-2">Semantic Blocks</div>
                  <div className="text-2xl font-bold text-gray-100">{stats.total_chunks}</div>
                  <div className="text-[10px] text-muted mt-2">Vectorized in ChromaDB</div>
                </div>
                <div className="h-10 w-10 rounded bg-primary-glow border border-primary/20 flex items-center justify-center text-primary">
                  <Layers className="h-5 w-5" />
                </div>
              </div>

              <div className="border border-border bg-card rounded p-6 flex items-start justify-between">
                <div>
                  <div className="text-xs text-muted uppercase tracking-wider mb-2">Knowledge Entities</div>
                  <div className="text-2xl font-bold text-gray-100">{stats.total_entities}</div>
                  <div className="text-[10px] text-muted mt-2">Mapped relations: {stats.total_relationships}</div>
                </div>
                <div className="h-10 w-10 rounded bg-primary-glow border border-primary/20 flex items-center justify-center text-primary">
                  <Database className="h-5 w-5" />
                </div>
              </div>

              <div className="border border-border bg-card rounded p-6 flex items-start justify-between">
                <div>
                  <div className="text-xs text-muted uppercase tracking-wider mb-2">Dataset Weight</div>
                  <div className="text-2xl font-bold text-gray-100">{formatSize(stats.storage_size_bytes)}</div>
                  <div className="text-[10px] text-muted mt-2">Disk space encrypted</div>
                </div>
                <div className="h-10 w-10 rounded bg-primary-glow border border-primary/20 flex items-center justify-center text-primary">
                  <CheckCircle className="h-5 w-5" />
                </div>
              </div>
            </div>

            {/* Offline Models Status */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 border border-border bg-card rounded p-6">
                <h2 className="text-sm font-semibold tracking-wider text-gray-200 mb-6 uppercase flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-primary" />
                  Offline Ingestion Cluster Status
                </h2>
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-border/50 pb-3">
                    <div className="text-xs text-gray-300 font-semibold">Embedding Cluster (BGE-large-en-v1.5)</div>
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">ACTIVE</span>
                  </div>
                  <div className="flex items-center justify-between border-b border-border/50 pb-3">
                    <div className="text-xs text-gray-300 font-semibold">Cross-Modal Alignment (CLIP ViT-B/32)</div>
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">ACTIVE</span>
                  </div>
                  <div className="flex items-center justify-between border-b border-border/50 pb-3">
                    <div className="text-xs text-gray-300 font-semibold">Acoustic Engine (OpenAI Whisper)</div>
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">ACTIVE</span>
                  </div>
                  <div className="flex items-center justify-between border-b border-border/50 pb-3">
                    <div className="text-xs text-gray-300 font-semibold">Optical Character Reader (EasyOCR)</div>
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">ACTIVE</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="text-xs text-gray-300 font-semibold">Local Reasoning Node (Llama 3.1 8B Instruct)</div>
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">READY</span>
                  </div>
                </div>
              </div>

              {/* Data Ingestion Charts */}
              <div className="border border-border bg-card rounded p-6 flex flex-col">
                <h2 className="text-sm font-semibold tracking-wider text-gray-200 mb-6 uppercase">
                  Dataset Proportions
                </h2>
                <div className="flex-1 flex items-center justify-center">
                  {/* Embedded SVG Pie chart mockup */}
                  <svg width="160" height="160" viewBox="0 0 160 160" className="transform -rotate-90">
                    <circle r="70" cx="80" cy="80" fill="transparent" stroke="#1e293b" strokeWidth="16" />
                    {/* SVG dashes matching breakdown */}
                    <circle r="70" cx="80" cy="80" fill="transparent" stroke="#06b6d4" strokeWidth="16" strokeDasharray="300 440" strokeDashoffset="0" />
                    <circle r="70" cx="80" cy="80" fill="transparent" stroke="#10b981" strokeWidth="16" strokeDasharray="90 440" strokeDashoffset="-300" />
                    <circle r="70" cx="80" cy="80" fill="transparent" stroke="#f43f5e" strokeWidth="16" strokeDasharray="50 440" strokeDashoffset="-390" />
                  </svg>
                </div>
                <div className="grid grid-cols-3 text-[10px] text-muted text-center mt-6">
                  <div className="flex items-center gap-1.5 justify-center">
                    <span className="h-2.5 w-2.5 rounded bg-primary" />
                    <span>DOCS</span>
                  </div>
                  <div className="flex items-center gap-1.5 justify-center">
                    <span className="h-2.5 w-2.5 rounded bg-emerald-500" />
                    <span>AUDIO</span>
                  </div>
                  <div className="flex items-center gap-1.5 justify-center">
                    <span className="h-2.5 w-2.5 rounded bg-alert" />
                    <span>IMAGE</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
