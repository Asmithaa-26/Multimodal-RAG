'use client';

import { useState, useEffect } from 'react';
import Sidebar from '@/components/Sidebar';
import { Settings as SettingsIcon, Save, Database, Cpu, Sliders } from 'lucide-react';

export default function Settings() {
  const [modelName, setModelName] = useState('llama3.1:8b');
  const [chunkSize, setChunkSize] = useState('500');
  const [chunkOverlap, setChunkOverlap] = useState('100');
  const [similarityThreshold, setSimilarityThreshold] = useState('45');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    // Load config from localStorage
    const savedModel = localStorage.getItem('sih_settings_model') || 'llama3.1:8b';
    const savedSize = localStorage.getItem('sih_settings_chunk_size') || '500';
    const savedOverlap = localStorage.getItem('sih_settings_chunk_overlap') || '100';
    const savedThreshold = localStorage.getItem('sih_settings_threshold') || '45';

    setModelName(savedModel);
    setChunkSize(savedSize);
    setChunkOverlap(savedOverlap);
    setSimilarityThreshold(savedThreshold);
  }, []);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem('sih_settings_model', modelName);
    localStorage.setItem('sih_settings_chunk_size', chunkSize);
    localStorage.setItem('sih_settings_chunk_overlap', chunkOverlap);
    localStorage.setItem('sih_settings_threshold', similarityThreshold);
    
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="flex h-screen w-screen bg-background overflow-hidden">
      <Sidebar />

      <main className="flex-1 flex flex-col overflow-y-auto p-8 font-mono">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border pb-6 mb-8">
          <div>
            <h1 className="text-2xl font-bold tracking-wider text-gray-100 font-sans">SYSTEM PARAMETERS</h1>
            <p className="text-xs text-muted uppercase mt-1">Configure local pipelines and model thresholds</p>
          </div>
        </div>

        <div className="max-w-2xl border border-border bg-card rounded p-6">
          <form onSubmit={handleSave} className="space-y-8 text-xs">
            {/* LLM Inference Configuration */}
            <div>
              <h2 className="text-sm font-semibold text-gray-200 uppercase mb-4 flex items-center gap-2">
                <Cpu className="h-4 w-4 text-primary" />
                Reasoning Inference Node
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-[10px] text-muted uppercase tracking-wider mb-2 font-semibold">Active LLM Model</label>
                  <select
                    value={modelName}
                    onChange={(e) => setModelName(e.target.value)}
                    className="w-full rounded border border-border bg-background py-2 px-3 text-gray-200 outline-none transition focus:border-primary"
                  >
                    <option value="llama3.1:8b">Llama 3.1 8B Instruct (Offline Ollama Node)</option>
                    <option value="mistral:7b">Mistral 7B Instruct (Offline Ollama Node)</option>
                    <option value="gemma:7b">Gemma 7B (Offline Ollama Node)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Ingestion Chunk boundary adjustments */}
            <div>
              <h2 className="text-sm font-semibold text-gray-200 uppercase mb-4 flex items-center gap-2">
                <Database className="h-4 w-4 text-primary" />
                Document Parsing Chunk Boundaries
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] text-muted uppercase tracking-wider mb-2 font-semibold">Chunk Character Limit</label>
                  <input
                    type="number"
                    value={chunkSize}
                    onChange={(e) => setChunkSize(e.target.value)}
                    className="w-full rounded border border-border bg-background py-2 px-3 text-gray-200 outline-none transition focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-muted uppercase tracking-wider mb-2 font-semibold">Overlapping Character Count</label>
                  <input
                    type="number"
                    value={chunkOverlap}
                    onChange={(e) => setChunkOverlap(e.target.value)}
                    className="w-full rounded border border-border bg-background py-2 px-3 text-gray-200 outline-none transition focus:border-primary"
                  />
                </div>
              </div>
            </div>

            {/* RAG pipeline threshold bounds */}
            <div>
              <h2 className="text-sm font-semibold text-gray-200 uppercase mb-4 flex items-center gap-2">
                <Sliders className="h-4 w-4 text-primary" />
                Semantic Threshold Boundaries
              </h2>
              <div>
                <label className="block text-[10px] text-muted uppercase tracking-wider mb-2 font-semibold">
                  Minimum Matching Score threshold: {similarityThreshold}%
                </label>
                <input
                  type="range"
                  min="20"
                  max="80"
                  value={similarityThreshold}
                  onChange={(e) => setSimilarityThreshold(e.target.value)}
                  className="w-full h-1 bg-border rounded-lg appearance-none cursor-pointer accent-primary"
                />
                <div className="flex justify-between text-[10px] text-muted mt-1 font-bold">
                  <span>20% (AGGRESSIVE RECALL)</span>
                  <span>80% (STRICT PRECISION)</span>
                </div>
              </div>
            </div>

            {/* Save Actions */}
            <div className="flex items-center justify-between border-t border-border pt-6 mt-8">
              {saved ? (
                <div className="text-emerald-400 font-semibold uppercase text-[10px] tracking-wider animate-pulse">
                  SYSTEM PARAMETERS UPDATED SUCCESSFULLY
                </div>
              ) : (
                <div className="text-[10px] text-muted uppercase">NTRO Smart Automation Theme 2026</div>
              )}
              <button
                type="submit"
                className="rounded bg-primary px-6 py-2.5 text-xs font-semibold text-background transition hover:bg-primary-hover active:scale-[0.98] flex items-center gap-2"
              >
                <Save className="h-3.5 w-3.5" />
                <span>SAVE CONFIGURATIONS</span>
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
