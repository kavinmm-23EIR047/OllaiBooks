'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import { Sparkles, Send, X, AlertTriangle, FileText, CheckCircle2, Bot, Loader2, RefreshCw } from 'lucide-react';
import { ApiClient } from '@/lib/api-client';
import { AiAnswerTable, isTableLine } from './ai-answer-table';

interface AiCopilotModalProps {
  isOpen: boolean;
  onClose: () => void;
  businessContext?: Record<string, unknown>;
  /** Answers from the saved bills themselves; null sends the question to the AI. */
  localAnswer?: (question: string) => string | null;
  /** Understands a request such as "add expense 500"; nothing is saved until the user confirms. */
  command?: (text: string) => AiCommandReply | null;
  /** Example requests shown before the first question. */
  examples?: string[];
  themeStyle?: React.CSSProperties;
}

export interface AiCommandReply { text: string; apply?: () => Promise<string>; applyLabel?: string }

function cleanDisplayText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[*`]+/g, '')
    .trim();
}

function FormattedAssistantMessage({ text }: { text: string }) {
  const cleaned = cleanDisplayText(text);
  const lines = cleaned.split('\n');
  return (
    <div className="space-y-1.5 font-sans text-[13px] leading-[1.6] text-slate-800 dark:text-slate-100">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) return <div key={idx} className="h-1" />;

        // A run of "| a | b |" lines is one table, drawn at its first line.
        if (isTableLine(line)) {
          if (idx > 0 && isTableLine(lines[idx - 1])) return null;
          const end = lines.findIndex((other, at) => at > idx && !isTableLine(other));
          return <AiAnswerTable key={idx} lines={lines.slice(idx, end < 0 ? undefined : end)} />;
        }

        // Bullet line ("- " or "• ")
        if (/^[-•]\s+/.test(line)) {
          const content = line.replace(/^[-•]\s+/, '').trim();
          const kv = content.match(/^([^:]{2,40}):\s*(.+)$/);
          return (
            <div key={idx} className="flex items-start gap-2 pl-0.5">
              <span className="mt-[9px] h-1.5 w-1.5 flex-none rounded-full bg-[var(--brand-blue,#0066FF)]" />
              {kv ? (
                <p className="min-w-0 flex-1">
                  <span className="font-semibold text-slate-900 dark:text-white">{kv[1]}:</span>{' '}
                  <span className="tabular-nums text-slate-700 dark:text-slate-200">{kv[2]}</span>
                </p>
              ) : (
                <p className="min-w-0 flex-1 text-slate-700 dark:text-slate-200">{content}</p>
              )}
            </div>
          );
        }

        // Plain "Label: Value" line
        const kv = line.match(/^([A-Za-z0-9 &/'()-]{2,36}):\s*(.+)$/);
        if (kv) {
          return (
            <div key={idx} className="flex items-baseline justify-between gap-3 rounded-lg bg-slate-100/70 px-2.5 py-1 dark:bg-slate-900/50">
              <span className="font-medium text-slate-600 dark:text-slate-300">{kv[1]}</span>
              <span className="font-semibold tabular-nums text-slate-900 dark:text-white">{kv[2]}</span>
            </div>
          );
        }

        // Short standalone heading ending with "?" or ":"
        if (line.length <= 48 && /[:?]$/.test(line)) {
          return (
            <p key={idx} className="pt-1 font-semibold text-slate-900 dark:text-white">
              {line}
            </p>
          );
        }

        return (
          <p key={idx} className="text-slate-700 dark:text-slate-200">
            {line}
          </p>
        );
      })}
    </div>
  );
}

export function AiCopilotModal({ isOpen, onClose, businessContext, localAnswer, command, examples = [], themeStyle }: AiCopilotModalProps) {
  const [activeTab, setActiveTab] = React.useState<'chat' | 'ocr' | 'audit'>('chat');
  const [query, setQuery] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [chatHistory, setChatHistory] = React.useState<Array<{ role: 'user' | 'assistant'; text: string; facts?: any }>>([
    {
      role: 'assistant',
      text: 'Hello! I am your OlaiBooks Smart Financial Assistant. How can I assist you with your business billing, receivables, or customers today?',
    },
  ]);
  /** The request waiting for the user's yes or no. */
  const [pending, setPending] = React.useState<AiCommandReply | null>(null);
  const [ocrInput, setOcrInput] = React.useState('');
  const [ocrResult, setOcrResult] = React.useState<any>(null);
  const [auditResult, setAuditResult] = React.useState<any>(null);
  const [status, setStatus] = React.useState<any>(null);
  const messagesEndRef = React.useRef<HTMLDivElement>(null);

  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    if (isOpen) {
      setStatus({ configured: true });
    }
  }, [isOpen]);

  React.useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, loading]);

  // Lock background scroll when open
  React.useEffect(() => {
    if (!isOpen) return;
    const orig = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = orig;
    };
  }, [isOpen]);

  if (!mounted || !isOpen) return null;

  const say = (text: string) => setChatHistory((prev) => [...prev, { role: 'assistant', text }]);

  async function answerPending(confirmed: boolean) {
    const apply = pending?.apply;
    setPending(null);
    if (!confirmed || !apply) { say('Cancelled. Nothing was saved.'); return; }
    setLoading(true);
    try {
      say(await apply());
    } catch (err: any) {
      say(`⚠️ ${err?.message || 'That could not be saved. Try again.'}`);
    } finally {
      setLoading(false);
    }
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim() || loading) return;
    await ask(query.trim());
  }

  async function ask(userText: string) {
    setQuery('');
    setChatHistory((prev) => [...prev, { role: 'user', text: userText }]);
    if (pending) {
      if (/^(yes|y|ok|okay|save|confirm|do it|sure|open|ஆம்|சரி|हाँ|हां)[.! ]*$/i.test(userText)) { await answerPending(true); return; }
      if (/^(no|n|cancel|stop|வேண்டாம்|இல்லை|नहीं)[.! ]*$/i.test(userText)) { await answerPending(false); return; }
      // Any other text is a new request, so the old one must not be saved by a later "yes".
      setPending(null);
    }
    const request = command?.(userText);
    if (request) {
      say(request.text);
      if (request.apply) setPending(request);
      return;
    }
    const known = localAnswer?.(userText);
    if (known) {
      setChatHistory((prev) => [...prev, { role: 'assistant', text: known }]);
      return;
    }
    setLoading(true);

    try {
      const res = await fetch('/api/ai-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: userText,
          history: chatHistory.slice(-8),
          ...(businessContext ? { businessContext } : {}),
        }),
      });
      const response = (await res.json().catch(() => ({}))) as { answer?: string; message?: string; facts?: any };
      if (!res.ok || !response.answer) {
        throw new Error(response.message || `AI assistant replied HTTP ${res.status}`);
      }
      setChatHistory((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: response.answer!,
          facts: response.facts,
        },
      ]);
    } catch (err: any) {
      setChatHistory((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: `⚠️ ${err.message || 'Unable to connect to AI assistant service.'}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  async function handleRunAudit() {
    setLoading(true);
    setAuditResult(null);
    try {
      const res = await fetch('/api/ai-anomaly-audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(businessContext ? { businessContext } : {}),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(result.aiEvaluation || `Audit replied HTTP ${res.status}`);
      }
      setAuditResult({
        anomaliesFound: Number.isFinite(Number(result.anomaliesFound)) ? Number(result.anomaliesFound) : 0,
        anomalies: Array.isArray(result.anomalies) ? result.anomalies : [],
        aiEvaluation: result.aiEvaluation || 'The financial audit completed.',
      });
    } catch (err: any) {
      setAuditResult({
        anomaliesFound: 0,
        anomalies: [],
        aiEvaluation: err.message || 'Unable to run the financial audit.',
        error: true,
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleAnalyzeOcr() {
    if (!ocrInput.trim()) return;
    setLoading(true);
    setOcrResult(null);
    try {
      const res = await ApiClient.post('/ai/analyze-invoice', { content: ocrInput.trim() });
      setOcrResult(res);
    } catch (err: any) {
      setOcrResult({ error: err.message });
    } finally {
      setLoading(false);
    }
  }

  return createPortal(
    <div
      style={themeStyle}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div className="flex h-[min(600px,90vh)] w-full max-w-2xl flex-col rounded-xl bg-white shadow-xl border border-[#CBD5E1] overflow-hidden my-auto">
        {/* Header - follows active app theme */}
        <div className="flex items-center justify-between border-b border-[var(--brand-blue-hover,#0052CC)] bg-[var(--brand-blue,#0066FF)] px-5 py-3.5 text-white">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-[2px] bg-white/20">
              <Sparkles className="h-4 w-4 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-[15px] leading-tight">OlaiBooks AI Copilot</h3>
                <span className="rounded-[2px] bg-white/20 px-1.5 py-0.2 text-[9px] font-bold text-white uppercase tracking-wider">
                  AI ASSISTANT
                </span>
              </div>
              <p className="text-[11px] text-white/80 mt-0.5">
                Always Ready · Secure Multi-Tenant Architecture
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-[2px] p-1 text-white/80 hover:bg-white/20 hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-gray-100 bg-gray-50/70 px-6 dark:border-gray-800 dark:bg-gray-900/50">
          <button
            onClick={() => setActiveTab('chat')}
            className={`border-b-2 px-4 py-2.5 text-xs font-semibold transition ${activeTab === 'chat'
                ? 'border-[var(--brand-blue,#0066FF)] text-[var(--brand-blue,#0066FF)]'
                : 'border-transparent text-gray-500 hover:text-gray-900 dark:hover:text-gray-200'
              }`}
          >
            Business Q&A Assistant
          </button>
          <button
            onClick={() => setActiveTab('audit')}
            className={`border-b-2 px-4 py-2.5 text-xs font-semibold transition ${activeTab === 'audit'
                ? 'border-[var(--brand-blue,#0066FF)] text-[var(--brand-blue,#0066FF)]'
                : 'border-transparent text-gray-500 hover:text-gray-900 dark:hover:text-gray-200'
              }`}
          >
            Financial Anomaly Audit
          </button>
          <button
            onClick={() => setActiveTab('ocr')}
            className={`border-b-2 px-4 py-2.5 text-xs font-semibold transition ${activeTab === 'ocr'
                ? 'border-[var(--brand-blue,#0066FF)] text-[var(--brand-blue,#0066FF)]'
                : 'border-transparent text-gray-500 hover:text-gray-900 dark:hover:text-gray-200'
              }`}
          >
            Smart Invoice OCR Parser
          </button>
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {activeTab === 'chat' && (
            <div className="flex flex-col h-full justify-between">
              <div className="space-y-3 overflow-y-auto max-h-[380px] pr-2">
                {chatHistory.map((msg, i) => (
                  <div
                    key={i}
                    className={`flex items-start gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'
                      }`}
                  >
                    {msg.role === 'assistant' && (
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-blue-soft,#eef4ff)] text-[var(--brand-blue-hover,#0052CC)] border border-[var(--brand-blue-border,#bfdbfe)]">
                        <Bot className="h-4 w-4" />
                      </div>
                    )}
                    <div
                      className={`max-w-[88%] rounded-2xl px-4 py-3 ${msg.role === 'user'
                          ? 'rounded-tr-sm bg-[var(--brand-blue,#0066FF)] text-[13px] font-medium leading-relaxed text-white shadow-sm'
                          : 'rounded-tl-sm border border-slate-200/90 bg-slate-50/90 text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                        }`}
                    >
                      {msg.role === 'assistant' ? (
                        <FormattedAssistantMessage text={msg.text} />
                      ) : (
                        <p className="whitespace-pre-line font-sans">{msg.text}</p>
                      )}
                    </div>
                  </div>
                ))}
                {pending && !loading && (
                  <div className="flex gap-2 pl-10">
                    <button type="button" onClick={() => void answerPending(true)} className="rounded-lg bg-[var(--brand-blue,#0066FF)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--brand-blue-hover,#0052CC)]">{pending.applyLabel || 'Save'}</button>
                    <button type="button" onClick={() => void answerPending(false)} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
                  </div>
                )}
                {chatHistory.length === 1 && examples.length > 0 && (
                  <div className="flex flex-wrap gap-2 pl-10">
                    {examples.map((example) => (
                      <button key={example} type="button" onClick={() => setQuery(example)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 hover:border-[var(--brand-blue,#0066FF)]">{example}</button>
                    ))}
                  </div>
                )}
                {loading && (
                  <div className="flex items-center gap-2 text-xs text-gray-400">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    OlaiBooks AI is analyzing your records...
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Chat Input */}
              <form onSubmit={handleSend} className="mt-4 flex gap-2">
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Ask a question, or say what to bill or save"
                  className="flex-1 rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs focus:border-[var(--brand-blue,#0066FF)] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loading || !query.trim()}
                  className="flex items-center gap-1.5 rounded-lg bg-[var(--brand-blue,#0066FF)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--brand-blue-hover,#0052CC)] active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                  Ask
                </button>
              </form>
            </div>
          )}

          {activeTab === 'audit' && (
            <div className="space-y-4">
              <div className="rounded-lg bg-[var(--brand-blue-soft,#EEF6FF)] p-4 border border-[var(--brand-blue-border,#BAE0FF)]">
                <h4 className="text-xs font-semibold text-[var(--brand-blue,#0066FF)]">
                  AI Multi-Tenant Anomaly & Discrepancy Detection
                </h4>
                <p className="text-[11px] text-[#475569] mt-1">
                  Runs mathematical reconciliation across your latest invoices, payment records, and GST totals, then evaluates any anomalies automatically.
                </p>
                <button
                  onClick={handleRunAudit}
                  disabled={loading}
                  className="mt-3 flex items-center gap-2 rounded-lg bg-[var(--brand-blue,#0066FF)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--brand-blue-hover,#0052CC)] active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer"
                >
                  {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                  Run Instant Audit
                </button>
              </div>

              {auditResult && (
                <div className="rounded-xl border border-gray-200 p-4 dark:border-gray-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">Audit Status</span>
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                      auditResult.error
                        ? 'bg-red-100 text-red-800'
                        : auditResult.anomaliesFound === 0
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}>
                      {auditResult.error
                        ? 'Audit Failed'
                        : auditResult.anomaliesFound === 0
                          ? 'Reconciled Perfectly'
                          : `${auditResult.anomaliesFound} Anomalies Detected`}
                    </span>
                  </div>

                  <p className="text-xs text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-gray-800 p-3 rounded-lg">
                    {auditResult.aiEvaluation}
                  </p>

                  {auditResult.anomalies?.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-semibold text-rose-600">Discrepancy Details:</p>
                      {auditResult.anomalies.map((a: string, i: number) => (
                        <p key={i} className="text-[11px] text-gray-500 font-mono bg-rose-50/50 p-2 rounded">
                          {a}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === 'ocr' && (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-medium text-gray-700 dark:text-gray-300 block mb-1.5">
                  Paste Raw Invoice Text / Receipt Dump:
                </label>
                <textarea
                  rows={5}
                  value={ocrInput}
                  onChange={(e) => setOcrInput(e.target.value)}
                  placeholder="Example: Acme Supplies, Invoice #INV-8891, Date: 2026-10-15, Items: 2x Cloud Storage @ 500, Tax 18% GST, Total: 1180..."
                  className="w-full rounded-[3px] border border-[#CBD5E1] p-2.5 text-xs focus:border-[#0066FF] focus:outline-none"
                />
              </div>

              <button
                onClick={handleAnalyzeOcr}
                disabled={loading || !ocrInput.trim()}
                className="flex items-center gap-1.5 rounded-[3px] bg-[#0066FF] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0052CC] active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer"
              >
                {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />}
                Parse Invoice with Smart AI Assistant
              </button>

              {ocrResult?.extracted && (
                <div className="rounded-[3px] border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <h5 className="text-xs font-semibold text-[#059669] mb-2 flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Parsed Structured Invoice
                  </h5>
                  <pre className="max-h-48 overflow-y-auto text-[11px] font-mono text-[#0F172A] bg-white p-2.5 rounded-[3px] border border-[#E2E8F0]">
                    {JSON.stringify(ocrResult.extracted, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

