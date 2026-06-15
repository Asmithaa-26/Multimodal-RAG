'use client';

import { useState, useEffect, useRef } from 'react';
import Sidebar from '@/components/Sidebar';
import { 
  Plus, 
  Send, 
  MessageSquare, 
  ThumbsUp, 
  ThumbsDown, 
  ExternalLink,
  Loader2,
  Lock,
  ChevronRight,
  Shield,
  FileText,
  Clock,
  Image as ImageIcon,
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

interface Message {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
  feedback?: string;
  feedback_text?: string;
  citations?: Citation[];
}

interface Conversation {
  id: number;
  title: string;
  created_at: string;
}

export default function ChatAssistant() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<number | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMsg, setInputMsg] = useState('');
  const [loadingConv, setLoadingConv] = useState(false);
  const [sendingMsg, setSendingMsg] = useState(false);

  // Feedback Popup Modal
  const [feedbackMsgId, setFeedbackMsgId] = useState<number | null>(null);
  const [feedbackRating, setFeedbackRating] = useState<'thumbs_up' | 'thumbs_down' | null>(null);
  const [feedbackComment, setFeedbackComment] = useState('');

  // Source Preview Modal
  const [previewCitation, setPreviewCitation] = useState<Citation | null>(null);
  const [previewContent, setPreviewContent] = useState('');
  const [loadingPreview, setLoadingPreview] = useState(false);

  const messageEndRef = useRef<HTMLDivElement>(null);

  const fetchConversations = async (selectFirst = false) => {
    try {
      const token = localStorage.getItem('sih_rag_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
      const res = await fetch(`${apiUrl}/api/v1/chat/conversations`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setConversations(data);
        if (selectFirst && data.length > 0 && activeConvId === null) {
          handleSelectConversation(data[0].id);
        }
      }
    } catch (err) {
      console.error('Failed to load conversations:', err);
    }
  };

  const fetchMessages = async (convId: number) => {
    setLoadingConv(true);
    try {
      const token = localStorage.getItem('sih_rag_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
      const res = await fetch(`${apiUrl}/api/v1/chat/conversations/${convId}/messages`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setMessages(data);
      }
    } catch (err) {
      console.error('Failed to load messages:', err);
    } finally {
      setLoadingConv(false);
    }
  };

  useEffect(() => {
    fetchConversations(true);
  }, []);

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sendingMsg]);

  const handleSelectConversation = (id: number) => {
    setActiveConvId(id);
    fetchMessages(id);
  };

  const handleCreateConversation = async () => {
    const title = prompt('Enter analysis session title:', 'Session ' + (conversations.length + 1));
    if (!title) return;

    try {
      const token = localStorage.getItem('sih_rag_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
      const res = await fetch(`${apiUrl}/api/v1/chat/conversations?title=${encodeURIComponent(title)}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const newConv = await res.json();
        setConversations((prev) => [newConv, ...prev]);
        handleSelectConversation(newConv.id);
      }
    } catch (err) {
      console.error('Error creating conversation:', err);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMsg.trim() || !activeConvId || sendingMsg) return;

    const queryText = inputMsg;
    setInputMsg('');
    setSendingMsg(true);

    // Append client user message locally
    const temporaryUserMsg: Message = {
      id: Date.now(),
      role: 'user',
      content: queryText,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, temporaryUserMsg]);

    try {
      const token = localStorage.getItem('sih_rag_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
      const res = await fetch(`${apiUrl}/api/v1/chat/conversations/${activeConvId}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ message: queryText }),
      });

      if (!res.ok) throw new Error('Failed to send query.');

      // Refresh messages to fetch assistant answers and exact DB IDs/citations
      fetchMessages(activeConvId);
    } catch (err) {
      console.error(err);
      alert('Failed to connect to the local inference agent.');
    } finally {
      setSendingMsg(false);
    }
  };

  const triggerFeedbackModal = (msgId: number, rating: 'thumbs_up' | 'thumbs_down') => {
    setFeedbackMsgId(msgId);
    setFeedbackRating(rating);
    setFeedbackComment('');
  };

  const submitFeedback = async () => {
    if (!feedbackMsgId || !feedbackRating) return;

    try {
      const token = localStorage.getItem('sih_rag_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
      const res = await fetch(`${apiUrl}/api/v1/chat/messages/${feedbackMsgId}/feedback`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          feedback: feedbackRating,
          feedback_text: feedbackComment,
        }),
      });

      if (res.ok) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === feedbackMsgId
              ? { ...m, feedback: feedbackRating, feedback_text: feedbackComment }
              : m
          )
        );
      }
    } catch (err) {
      console.error('Error submitting feedback:', err);
    } finally {
      setFeedbackMsgId(null);
      setFeedbackRating(null);
    }
  };

  const loadCitationContent = async (cite: Citation) => {
    setPreviewCitation(cite);
    setLoadingPreview(true);
    setPreviewContent('');
    
    try {
      const token = localStorage.getItem('sih_rag_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
      const res = await fetch(`${apiUrl}/api/v1/documents/${cite.document_id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        // Locate matching chunk content
        const matchingChunk = data.chunks.find((c: any) => c.id === cite.chunk_id);
        if (matchingChunk) {
          setPreviewContent(matchingChunk.content);
        } else {
          setPreviewContent("Error: Matching segment was not found inside the parent source file cache.");
        }
      }
    } catch (err) {
      setPreviewContent("Failed to load chunk preview content from local server.");
    } finally {
      setLoadingPreview(false);
    }
  };

  const getSourceIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case 'pdf':
      case 'docx':
        return <FileText className="h-3.5 w-3.5 text-cyan-400" />;
      case 'image':
        return <ImageIcon className="h-3.5 w-3.5 text-rose-400" />;
      case 'audio':
        return <Clock className="h-3.5 w-3.5 text-emerald-400" />;
      default:
        return <FileText className="h-3.5 w-3.5 text-muted" />;
    }
  };

  return (
    <div className="flex h-screen w-screen bg-background overflow-hidden">
      <Sidebar />

      {/* Internal Sub-sidebar for chat threads */}
      <div className="w-64 border-r border-border bg-card flex flex-col font-mono shrink-0">
        <div className="p-4 border-b border-border">
          <button
            onClick={handleCreateConversation}
            className="flex w-full items-center justify-center gap-2 rounded border border-primary/30 hover:border-primary bg-primary-glow px-4 py-2 text-xs text-primary transition active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            <span>NEW ANALYST THREAD</span>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {conversations.map((c) => (
            <button
              key={c.id}
              onClick={() => handleSelectConversation(c.id)}
              className={`flex w-full items-center gap-3 px-3 py-2 rounded text-xs text-left truncate transition ${
                activeConvId === c.id 
                  ? 'bg-border/60 text-gray-100 font-semibold' 
                  : 'text-gray-400 hover:bg-border/20 hover:text-gray-200'
              }`}
            >
              <MessageSquare className="h-4 w-4 shrink-0 text-muted" />
              <span className="truncate">{c.title}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Chat Panel */}
      <main className="flex-1 flex flex-col font-mono relative bg-background">
        {/* Header banner */}
        <div className="p-6 border-b border-border bg-card flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Shield className="h-5 w-5 text-primary" />
            <div>
              <h1 className="text-sm font-bold text-gray-200 uppercase tracking-wider">
                Grounded Inference Engine
              </h1>
              <p className="text-[10px] text-muted uppercase mt-0.5">
                Model: {settings.LLM_MODEL_NAME} | Offline GPU Inference Node
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-muted bg-border/40 px-2 py-0.5 rounded border border-border">
            <Lock className="h-3 w-3" />
            <span>AES ENCRYPTED</span>
          </div>
        </div>

        {/* Message Thread Box */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {!activeConvId ? (
            <div className="h-full flex items-center justify-center text-center text-muted uppercase text-xs">
              Select or initiate an analyst thread from the left navigation bar.
            </div>
          ) : loadingConv ? (
            <div className="h-full flex items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : (
            <>
              {messages.map((msg) => (
                <div 
                  key={msg.id}
                  className={`flex flex-col max-w-2xl ${
                    msg.role === 'user' ? 'ml-auto items-end' : 'mr-auto items-start'
                  }`}
                >
                  {/* Sender Banner */}
                  <div className="text-[9px] text-muted uppercase mb-1 tracking-wider">
                    {msg.role === 'user' ? 'Operator' : 'AI Assistant (Grounded)'}
                  </div>
                  
                  {/* Text Bubble */}
                  <div 
                    className={`rounded p-4 text-xs leading-relaxed ${
                      msg.role === 'user' 
                        ? 'bg-primary-glow text-primary border border-primary/20' 
                        : 'bg-card text-gray-200 border border-border'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  </div>

                  {/* Grounded Citation Badges */}
                  {msg.role === 'assistant' && msg.citations && msg.citations.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-3 items-center">
                      <span className="text-[9px] text-muted uppercase tracking-wider mr-1">Retrieved Sources:</span>
                      {msg.citations.map((cite) => (
                        <button
                          key={cite.chunk_id}
                          onClick={() => loadCitationContent(cite)}
                          className="inline-flex items-center gap-1.5 px-2 py-1 rounded text-[9px] font-semibold bg-border/80 border border-border hover:border-primary text-gray-400 hover:text-primary transition"
                        >
                          {getSourceIcon(cite.file_type)}
                          <span className="truncate max-w-[80px]">{cite.document_name}</span>
                          {cite.page_num && <span>(P.{cite.page_num})</span>}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Feedback Action Row */}
                  {msg.role === 'assistant' && (
                    <div className="flex gap-3 mt-2 text-muted">
                      <button 
                        onClick={() => triggerFeedbackModal(msg.id, 'thumbs_up')}
                        className={`p-1 rounded hover:bg-border/40 transition ${msg.feedback === 'thumbs_up' ? 'text-secondary' : ''}`}
                        title="Approve Accuracy"
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                      </button>
                      <button 
                        onClick={() => triggerFeedbackModal(msg.id, 'thumbs_down')}
                        className={`p-1 rounded hover:bg-border/40 transition ${msg.feedback === 'thumbs_down' ? 'text-alert' : ''}`}
                        title="Flag Hallucination"
                      >
                        <ThumbsDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
              
              {/* Typing indicator */}
              {sendingMsg && (
                <div className="flex flex-col mr-auto max-w-xs items-start">
                  <div className="text-[9px] text-muted uppercase mb-1">AI Assistant</div>
                  <div className="rounded p-4 bg-card text-xs text-primary border border-border flex items-center gap-2 font-semibold">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>SYNTHESIZING GROUNDED ANSWER...</span>
                  </div>
                </div>
              )}
              <div ref={messageEndRef} />
            </>
          )}
        </div>

        {/* Input Text Form */}
        {activeConvId && (
          <form onSubmit={handleSendMessage} className="p-6 border-t border-border bg-card flex gap-4">
            <input
              type="text"
              required
              value={inputMsg}
              onChange={(e) => setInputMsg(e.target.value)}
              placeholder="Submit secure prompt (e.g. 'Synthesize international security status from 2024 records')"
              className="flex-1 rounded border border-border bg-background px-4 py-2 text-xs text-gray-200 outline-none transition focus:border-primary"
            />
            <button
              type="submit"
              disabled={sendingMsg || !inputMsg.trim()}
              className="rounded bg-primary px-6 py-2 text-xs font-semibold text-background transition hover:bg-primary-hover active:scale-[0.98] disabled:opacity-50 flex items-center gap-2"
            >
              <Send className="h-3.5 w-3.5" />
              <span>SEND</span>
            </button>
          </form>
        )}

        {/* Feedback Audit Overlay Modal */}
        {feedbackMsgId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4 font-mono">
            <div className="w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-2xl relative">
              <h3 className="text-sm font-bold text-gray-200 mb-2 uppercase">Submit Accuracy Report</h3>
              <p className="text-[10px] text-muted mb-4 uppercase">Your audit commentary is logged for system optimization.</p>
              
              <textarea
                value={feedbackComment}
                onChange={(e) => setFeedbackComment(e.target.value)}
                placeholder="Optional: Specify discrepancy, fact inaccuracies, or retrieval failures..."
                className="w-full h-24 rounded border border-border bg-background p-3 text-xs text-gray-200 outline-none transition focus:border-primary mb-4"
              />

              <div className="flex justify-end gap-3 text-xs">
                <button 
                  onClick={() => { setFeedbackMsgId(null); setFeedbackRating(null); }}
                  className="px-4 py-2 rounded border border-border bg-background text-gray-400 hover:text-gray-200"
                >
                  CANCEL
                </button>
                <button 
                  onClick={submitFeedback}
                  className="px-4 py-2 rounded bg-primary text-background font-semibold hover:bg-primary-hover"
                >
                  SUBMIT LOG
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Clickable Source Preview Overlay Modal */}
        {previewCitation && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4 font-mono">
            <div className="w-full max-w-2xl rounded-lg border border-border bg-card p-6 shadow-2xl relative">
              <button 
                onClick={() => setPreviewCitation(null)}
                className="absolute right-4 top-4 text-muted hover:text-gray-100 p-1.5 rounded transition"
              >
                <X className="h-4.5 w-4.5" />
              </button>
              
              <div className="flex items-center gap-3 border-b border-border pb-4 mb-4">
                <div className="h-8 w-8 rounded bg-border flex items-center justify-center">
                  {getSourceIcon(previewCitation.file_type)}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-200">{previewCitation.document_name}</h3>
                  <p className="text-[10px] text-muted uppercase tracking-wider mt-0.5">
                    Modality: {previewCitation.file_type} | Chunk ID: #{previewCitation.chunk_id}
                  </p>
                </div>
              </div>

              <div className="bg-background border border-border rounded p-4 max-h-60 overflow-y-auto mb-6">
                {loadingPreview ? (
                  <div className="flex justify-center items-center py-12 text-xs text-primary gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>DECRYPTING RECORD MEMORY...</span>
                  </div>
                ) : (
                  <p className="text-xs text-gray-300 whitespace-pre-wrap leading-relaxed">
                    {previewContent}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4 text-[10px] border-t border-border pt-4 text-muted uppercase font-semibold">
                <div>
                  <div>Ingestion Confidence: <span className="text-gray-300">{(previewCitation.confidence_score * 100).toFixed(1)}%</span></div>
                  {previewCitation.page_num && (
                    <div className="mt-1">Page Index: <span className="text-gray-300">#{previewCitation.page_num}</span></div>
                  )}
                  {previewCitation.timestamp_start !== undefined && (
                    <div className="mt-1">Timestamps: <span className="text-emerald-400">{previewCitation.timestamp_start.toFixed(1)}s - {previewCitation.timestamp_end?.toFixed(1)}s</span></div>
                  )}
                </div>
                <div className="text-right font-semibold">
                  <div>Retrieval Similarity: <span className="text-primary">{(previewCitation.score * 100).toFixed(1)}%</span></div>
                  <div>Format: <span className="text-gray-300">AES-256 Symmetric</span></div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
