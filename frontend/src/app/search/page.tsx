'use client';

import { useState, useRef } from 'react';
import Sidebar from '@/components/Sidebar';
import { 
  Search as SearchIcon, 
  FileText, 
  Music, 
  Image as ImageIcon, 
  Upload, 
  Check, 
  HelpCircle,
  Clock,
  Sparkles,
  FileSearch,
  X
} from 'lucide-react';

interface Citation {
  chunk_id: number;
  document_id: number;
  document_name: string;
  file_type: string;
  page_num?: number;
  timestamp_start?: number;
  timestamp_end?: number;
  image_id?: string;
  confidence_score: number;
  score: number;
}

interface SearchResult {
  chunk_id: number;
  content: string;
  citation: Citation;
}

export default function SemanticSearch() {
  const [query, setQuery] = useState('');
  const [modality, setModality] = useState('text'); // text, image, audio
  const [filterType, setFilterType] = useState(''); // pdf, docx, image, audio
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // File query input
  const [queryFile, setQueryFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Preview Modal State
  const [selectedResult, setSelectedResult] = useState<SearchResult | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setQueryFile(e.target.files[0]);
      setError('');
    }
  };

  const clearFileQuery = () => {
    setQueryFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setResults([]);

    const formData = new FormData();
    formData.append('modality', modality);
    formData.append('top_k', '5');
    
    if (filterType) {
      formData.append('filter_type', filterType);
    }

    if (modality === 'text') {
      if (!query.trim()) {
        setError('Please enter a query string.');
        setLoading(false);
        return;
      }
      formData.append('query', query);
    } else {
      if (!queryFile) {
        setError('Please select a query media file (image/audio) to execute search.');
        setLoading(false);
        return;
      }
      formData.append('file', queryFile);
    }

    try {
      const token = localStorage.getItem('sih_rag_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
      const res = await fetch(`${apiUrl}/api/v1/search/query`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.detail || 'Failed to execute cross-modal search.');
      }

      const data = await res.json();
      setResults(data.results);
    } catch (err: any) {
      setError(err.message || 'Error executing search.');
    } finally {
      setLoading(false);
    }
  };

  const getSourceIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case 'pdf':
      case 'docx':
        return <FileText className="h-4 w-4 text-cyan-400" />;
      case 'image':
        return <ImageIcon className="h-4 w-4 text-rose-400" />;
      case 'audio':
        return <Music className="h-4 w-4 text-emerald-400" />;
      default:
        return <HelpCircle className="h-4 w-4 text-muted" />;
    }
  };

  return (
    <div className="flex h-screen w-screen bg-background overflow-hidden">
      <Sidebar />

      <main className="flex-1 flex flex-col overflow-y-auto p-8 font-mono">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border pb-6 mb-8">
          <div>
            <h1 className="text-2xl font-bold tracking-wider text-gray-100 font-sans">CROSS-MODAL RETRIEVAL</h1>
            <p className="text-xs text-muted uppercase mt-1">Unified semantic vector search across all content media</p>
          </div>
        </div>

        {/* Search Parameter Section */}
        <div className="border border-border bg-card rounded p-6 mb-8">
          <form onSubmit={handleSearch} className="space-y-6">
            <div className="flex flex-wrap gap-6 items-center">
              {/* Input Modality Select */}
              <div>
                <label className="block text-[10px] text-muted uppercase tracking-wider mb-2 font-semibold">Query Input Type</label>
                <div className="flex gap-2">
                  {['text', 'image', 'audio'].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setModality(m);
                        clearFileQuery();
                      }}
                      className={`px-3 py-1.5 rounded text-xs uppercase border transition ${
                        modality === m 
                          ? 'border-primary bg-primary-glow text-primary font-bold' 
                          : 'border-border bg-background text-gray-400 hover:text-gray-200'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              {/* Target File Type Filter */}
              <div>
                <label className="block text-[10px] text-muted uppercase tracking-wider mb-2 font-semibold">Target Filter</label>
                <div className="flex gap-2">
                  {[
                    { label: 'ALL', value: '' },
                    { label: 'PDF/DOCX', value: 'pdf' },
                    { label: 'IMAGES', value: 'image' },
                    { label: 'AUDIO', value: 'audio' },
                  ].map((f) => (
                    <button
                      key={f.label}
                      type="button"
                      onClick={() => setFilterType(f.value)}
                      className={`px-3 py-1.5 rounded text-xs uppercase border transition ${
                        filterType === f.value 
                          ? 'border-secondary bg-secondary/10 text-secondary font-bold' 
                          : 'border-border bg-background text-gray-400 hover:text-gray-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Input Row */}
            <div className="flex items-center gap-4">
              {modality === 'text' ? (
                <div className="relative flex-1">
                  <SearchIcon className="absolute left-3 top-2.5 h-4.5 w-4.5 text-muted" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Enter semantic query parameter (e.g. 'international development report 2024' or 'cyber attack')"
                    className="w-full rounded border border-border bg-background py-2 pl-10 pr-4 text-sm text-gray-200 outline-none transition focus:border-primary"
                  />
                </div>
              ) : (
                <div className="flex-1 flex items-center gap-4 border border-border bg-background rounded px-4 py-1.5">
                  <Upload className="h-5 w-5 text-muted" />
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    className="hidden"
                    accept={modality === 'image' ? 'image/*' : 'audio/*'}
                    id="search-file-upload"
                  />
                  <label htmlFor="search-file-upload" className="cursor-pointer text-xs font-semibold uppercase text-primary hover:text-primary-hover">
                    {queryFile ? 'Change Query File' : `Choose Query ${modality === 'image' ? 'Image' : 'Audio'}`}
                  </label>
                  {queryFile && (
                    <div className="flex items-center gap-2 text-xs text-gray-300">
                      <span className="truncate max-w-xs bg-border/40 px-2 py-0.5 rounded font-mono text-[11px]">{queryFile.name}</span>
                      <button type="button" onClick={clearFileQuery} className="text-alert hover:bg-alert/10 p-0.5 rounded">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="rounded bg-primary px-6 py-2 text-xs font-semibold text-background transition hover:bg-primary-hover active:scale-[0.98] disabled:opacity-50 flex items-center gap-2"
              >
                {loading ? 'RETRIEVING...' : 'RUN SEARCH'}
              </button>
            </div>

            {error && (
              <div className="rounded border border-alert/20 bg-alert/5 p-3 text-xs text-alert font-semibold font-mono">
                SEARCH FAILURE: {error}
              </div>
            )}
          </form>
        </div>

        {/* Results Listings */}
        <div className="space-y-4 flex-1">
          <h2 className="text-xs font-semibold tracking-wider text-gray-400 uppercase flex items-center gap-2 mb-4">
            <FileSearch className="h-4 w-4" />
            Matching Intelligence Blocks ({results.length})
          </h2>

          {results.length === 0 && !loading && (
            <div className="border border-border bg-card/40 rounded p-12 text-center text-muted uppercase text-xs">
              No matching records found. Enter query constraints above.
            </div>
          )}

          <div className="space-y-4">
            {results.map((item) => {
              const cite = item.citation;
              return (
                <div 
                  key={item.chunk_id}
                  onClick={() => setSelectedResult(item)}
                  className="border border-border bg-card rounded p-5 hover:border-primary/50 cursor-pointer transition duration-200 flex flex-col md:flex-row md:items-start gap-4"
                >
                  {/* Modality Icon Indicator */}
                  <div className="h-10 w-10 shrink-0 rounded bg-border flex items-center justify-center">
                    {getSourceIcon(cite.file_type)}
                  </div>

                  {/* Core Content Snippet */}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-3 mb-2.5">
                      <span className="text-xs text-gray-200 font-semibold truncate max-w-xs">{cite.document_name}</span>
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono bg-border text-gray-400 font-semibold border border-border">
                        {cite.file_type.toUpperCase()}
                      </span>
                      
                      {cite.page_num && (
                        <span className="text-[10px] text-muted">PAGE {cite.page_num}</span>
                      )}
                      {cite.timestamp_start !== undefined && (
                        <span className="text-[10px] text-emerald-400 flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          <span>{cite.timestamp_start.toFixed(1)}s - {cite.timestamp_end?.toFixed(1)}s</span>
                        </span>
                      )}
                      {cite.image_id && (
                        <span className="text-[10px] text-rose-400">IMAGE REF: {cite.image_id}</span>
                      )}
                    </div>
                    <p className="text-xs text-gray-400 line-clamp-2 leading-relaxed">{item.content}</p>
                  </div>

                  {/* Score Badges */}
                  <div className="flex md:flex-col items-end gap-2 text-right shrink-0">
                    <div className="text-[10px] text-muted font-semibold uppercase">MATCH PROBABILITY</div>
                    <div className="text-sm font-bold text-primary">{(cite.score * 100).toFixed(1)}%</div>
                    <div className="text-[9px] text-muted">Confidence: {(cite.confidence_score * 100).toFixed(0)}%</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Clickable Source Preview Overlay Modal */}
        {selectedResult && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4 font-mono">
            <div className="w-full max-w-2xl rounded-lg border border-border bg-card p-6 shadow-2xl relative">
              <button 
                onClick={() => setSelectedResult(null)}
                className="absolute right-4 top-4 text-muted hover:text-gray-100 p-1.5 rounded transition"
              >
                <X className="h-4.5 w-4.5" />
              </button>
              
              <div className="flex items-center gap-3 border-b border-border pb-4 mb-4">
                <div className="h-8 w-8 rounded bg-border flex items-center justify-center">
                  {getSourceIcon(selectedResult.citation.file_type)}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-200">{selectedResult.citation.document_name}</h3>
                  <p className="text-[10px] text-muted uppercase tracking-wider mt-0.5">
                    Modality: {selectedResult.citation.file_type} | Chunk ID: #{selectedResult.chunk_id}
                  </p>
                </div>
              </div>

              <div className="bg-background border border-border rounded p-4 max-h-60 overflow-y-auto mb-6">
                <p className="text-xs text-gray-300 whitespace-pre-wrap leading-relaxed">
                  {selectedResult.content}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 text-[10px] border-t border-border pt-4 text-muted uppercase font-semibold">
                <div>
                  <div>Extraction Score: <span className="text-gray-300">{(selectedResult.citation.confidence_score * 100).toFixed(1)}%</span></div>
                  {selectedResult.citation.page_num && (
                    <div className="mt-1">Page Index: <span className="text-gray-300">#{selectedResult.citation.page_num}</span></div>
                  )}
                  {selectedResult.citation.timestamp_start !== undefined && (
                    <div className="mt-1">Segments: <span className="text-emerald-400">{selectedResult.citation.timestamp_start.toFixed(1)}s - {selectedResult.citation.timestamp_end?.toFixed(1)}s</span></div>
                  )}
                </div>
                <div className="text-right">
                  <div>Vector Distance Score: <span className="text-primary">{(selectedResult.citation.score * 100).toFixed(1)}%</span></div>
                  <div>Storage Format: <span className="text-gray-300">Encrypted AES-256</span></div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
