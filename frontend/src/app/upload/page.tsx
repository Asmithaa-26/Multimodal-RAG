'use client';

import { useState, useEffect } from 'react';
import Sidebar from '@/components/Sidebar';
import { 
  UploadCloud, 
  File, 
  CheckCircle2, 
  XCircle, 
  Loader2, 
  Trash2, 
  AlertOctagon,
  FileText,
  Music,
  Image as ImageIcon
} from 'lucide-react';

interface DocItem {
  id: number;
  name: str;
  file_type: string;
  status: string;
  is_encrypted: boolean;
  created_at: string;
}

export default function UploadCenter() {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [documents, setDocuments] = useState<DocItem[]>([]);
  const [userRole, setUserRole] = useState('viewer');

  const fetchDocuments = async () => {
    try {
      const token = localStorage.getItem('sih_rag_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
      const res = await fetch(`${apiUrl}/api/v1/documents`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.ok) {
        const data = await res.json();
        setDocuments(data);
      }
    } catch (err) {
      console.error('Failed to load document list:', err);
    }
  };

  useEffect(() => {
    fetchDocuments();
    const role = localStorage.getItem('sih_rag_role') || 'viewer';
    setUserRole(role);
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setError('');
      setSuccess('');
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Please select a file to upload first.');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    const formData = new FormData();
    formData.append('file', file);

    try {
      const token = localStorage.getItem('sih_rag_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
      const res = await fetch(`${apiUrl}/api/v1/documents/upload`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      if (res.status === 409) {
        throw new Error('DUPLICATE FILE: An identical file has already been ingested into the vector indexes.');
      }

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.detail || 'Failed to upload document.');
      }

      const data = await res.json();
      setSuccess(`SECURE UPLOAD COMPLETE: File "${data.name}" accepted. Extraction queued.`);
      setFile(null);
      
      // Clear input
      const input = document.getElementById('file-upload') as HTMLInputElement;
      if (input) input.value = '';

      fetchDocuments();
    } catch (err: any) {
      setError(err.message || 'Error occurred during transmission.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to permanently delete this document and all associated embeddings?')) {
      return;
    }

    try {
      const token = localStorage.getItem('sih_rag_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
      const res = await fetch(`${apiUrl}/api/v1/documents/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (res.ok) {
        fetchDocuments();
      } else {
        const data = await res.json();
        alert(data.detail || 'Delete failed.');
      }
    } catch (err) {
      console.error('Delete failed:', err);
    }
  };

  const getFileIcon = (type: string) => {
    switch (type) {
      case 'pdf':
      case 'docx':
        return <FileText className="h-5 w-5 text-cyan-400" />;
      case 'image':
        return <ImageIcon className="h-5 w-5 text-rose-400" />;
      case 'audio':
        return <Music className="h-5 w-5 text-emerald-400" />;
      default:
        return <File className="h-5 w-5 text-muted" />;
    }
  };

  return (
    <div className="flex h-screen w-screen bg-background overflow-hidden">
      <Sidebar />

      <main className="flex-1 flex flex-col overflow-y-auto p-8 font-mono">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border pb-6 mb-8">
          <div>
            <h1 className="text-2xl font-bold tracking-wider text-gray-100 font-sans">SECURE UPLOAD CENTER</h1>
            <p className="text-xs text-muted uppercase mt-1">Ingest new media assets into AES encrypted semantic store</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Upload Form */}
          <div className="border border-border bg-card rounded p-6">
            <h2 className="text-sm font-semibold tracking-wider text-gray-200 mb-6 uppercase">
              Ingestion Interface
            </h2>
            <form onSubmit={handleUpload} className="space-y-6">
              <div className="border border-dashed border-border rounded-lg bg-background p-8 text-center cursor-pointer relative hover:border-primary transition-colors">
                <input
                  type="file"
                  id="file-upload"
                  onChange={handleFileChange}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  accept=".pdf,.docx,.doc,.png,.jpg,.jpeg,.mp3,.wav,.m4a"
                />
                <UploadCloud className="h-10 w-10 text-muted mx-auto mb-3" />
                <span className="block text-xs font-semibold text-gray-300">
                  {file ? file.name : 'DRAG & DROP FILE HERE'}
                </span>
                <span className="block text-[10px] text-muted mt-1 uppercase">
                  PDF, DOCX, PNG, JPG, MP3, WAV (MAX 50MB)
                </span>
              </div>

              {error && (
                <div className="flex gap-2 rounded border border-alert/20 bg-alert/5 p-3 text-xs text-alert font-semibold">
                  <AlertOctagon className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {success && (
                <div className="flex gap-2 rounded border border-emerald-500/20 bg-emerald-500/5 p-3 text-xs text-emerald-400 font-semibold">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{success}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || !file}
                className="w-full rounded bg-primary py-2.5 text-xs font-semibold text-background transition hover:bg-primary-hover active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4.5 w-4.5 animate-spin" />
                    <span>ENCRYPTING & PARSING DATA...</span>
                  </>
                ) : (
                  <span>INITIALIZE INGESTION</span>
                )}
              </button>
            </form>
          </div>

          {/* Ingested Documents List */}
          <div className="lg:col-span-2 border border-border bg-card rounded p-6">
            <h2 className="text-sm font-semibold tracking-wider text-gray-200 mb-6 uppercase">
              Ingested Repository Records
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border/80 text-[10px] text-muted uppercase tracking-wider">
                    <th className="pb-3 font-semibold">Asset Name</th>
                    <th className="pb-3 font-semibold">Type</th>
                    <th className="pb-3 font-semibold">Encryption</th>
                    <th className="pb-3 font-semibold">Processing Status</th>
                    {userRole === 'admin' && <th className="pb-3 font-semibold text-right">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40 text-xs">
                  {documents.length === 0 ? (
                    <tr>
                      <td colSpan={userRole === 'admin' ? 5 : 4} className="py-8 text-center text-muted uppercase">
                        No files currently recorded in the intelligence system.
                      </td>
                    </tr>
                  ) : (
                    documents.map((doc) => (
                      <tr key={doc.id} className="hover:bg-border/10 text-gray-300">
                        <td className="py-3.5 font-semibold truncate max-w-xs">{doc.name}</td>
                        <td className="py-3.5 uppercase">{doc.file_type}</td>
                        <td className="py-3.5">
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">AES-256</span>
                        </td>
                        <td className="py-3.5">
                          {doc.status === 'completed' && (
                            <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>COMPLETED</span>
                            </span>
                          )}
                          {doc.status === 'processing' && (
                            <span className="inline-flex items-center gap-1 text-yellow-500 font-semibold">
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              <span>EXTRACTING...</span>
                            </span>
                          )}
                          {doc.status === 'failed' && (
                            <span className="inline-flex items-center gap-1 text-alert font-semibold">
                              <XCircle className="h-3.5 w-3.5" />
                              <span>FAILED</span>
                            </span>
                          )}
                        </td>
                        {userRole === 'admin' && (
                          <td className="py-3.5 text-right">
                            <button
                              onClick={() => handleDelete(doc.id)}
                              className="text-alert hover:bg-alert/10 p-1.5 rounded transition-colors"
                              title="Delete Document"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
