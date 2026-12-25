'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, ArrowRight, CheckCircle2, FileText, Loader2, MessageCircle, Send, ShieldCheck, Sparkles, X } from 'lucide-react';
import { ApiClient } from '@/lib/api-client';
import { AiAnswerTable, isTableLine } from './ai-answer-table';
import { ExtractedBill } from './ai-extracted-bill';
import './ai-window.css';

const TABS = [
  { id: 'chat', label: 'Ask', icon: MessageCircle },
  { id: 'audit', label: 'Check bills', icon: ShieldCheck },
  { id: 'ocr', label: 'Read a bill', icon: FileText },
] as const;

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
    <div className="space-y-1.5">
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
                  <span className="font-semibold text-slate-900">{kv[1]}:</span>{' '}
                  <span className="tabular-nums text-slate-700">{kv[2]}</span>
                </p>
              ) : (
                <p className="min-w-0 flex-1 text-slate-700">{content}</p>
              )}
            </div>
          );
        }

        // Plain "Label: Value" line
        const kv = line.match(/^([A-Za-z0-9 &/'()-]{2,36}):\s*(.+)$/);
        if (kv) {
          return (
            <div key={idx} className="flex items-baseline justify-between gap-3 rounded-lg bg-slate-100/70 px-2.5 py-1">
              <span className="font-medium text-slate-600">{kv[1]}</span>
              <span className="font-semibold tabular-nums text-slate-900">{kv[2]}</span>
            </div>
          );
        }

        // Short standalone heading ending with "?" or ":"
        if (line.length <= 48 && /[:?]$/.test(line)) {
          return (
            <p key={idx} className="pt-1 font-semibold text-slate-900">
              {line}
            </p>
          );
        }

        return (
          <p key={idx} className="text-slate-700">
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
  const [chatHistory, setChatHistory] = React.useState<Array<{ role: 'user' | 'assistant'; text: string; facts?: any }>>([]);
  /** The request waiting for the user's yes or no. */
  const [pending, setPending] = React.useState<AiCommandReply | null>(null);
  const [ocrInput, setOcrInput] = React.useState('');
  const [ocrResult, setOcrResult] = React.useState<any>(null);
  const [auditResult, setAuditResult] = React.useState<any>(null);
  const messagesEndRef = React.useRef<HTMLDivElement>(null);

  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, loading]);

  const box = React.useRef<HTMLDivElement>(null);
  const closeRef = React.useRef(onClose);
  closeRef.current = onClose;
  // Esc closes the window; on a computer the cursor starts in the question box.
  React.useEffect(() => {
    if (!isOpen || !mounted) return;
    if (activeTab === 'chat' && !window.matchMedia('(pointer: coarse)').matches) box.current?.querySelector<HTMLInputElement>('.ai-ask input')?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') closeRef.current(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, mounted, activeTab]);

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
    <div style={themeStyle} className="ai-back" role="dialog" aria-modal="true" aria-label="OlaiBooks AI" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="ai-win" ref={box}>
        <header className="ai-head">
          <span aria-hidden="true"><Sparkles size={19} /></span>
          <div><h2>OlaiBooks AI</h2><p>Ask about your shop, or tell it what to bill or save</p></div>
          <button type="button" aria-label="Close" onClick={onClose}><X size={19} /></button>
        </header>
        <div className="ai-tabs" role="tablist">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" role="tab" aria-selected={activeTab === id} onClick={() => setActiveTab(id)}><Icon size={16} /> {label}</button>
          ))}
        </div>

        {activeTab === 'chat' && (
          <>
            <div className="ai-body" aria-live="polite">
              {!chatHistory.length && (
                <>
                  <div className="ai-hello"><h3>What do you want to know?</h3><p>Type a question below, or tap one of these.</p></div>
                  <div className="ai-examples">
                    {examples.map((example) => <button key={example} type="button" onClick={() => void ask(example)}>{example}<ArrowRight size={16} /></button>)}
                  </div>
                </>
              )}
              {chatHistory.map((msg, i) => (
                <div key={i} className={`ai-msg ${msg.role}`}>{msg.role === 'assistant' ? <FormattedAssistantMessage text={msg.text} /> : msg.text}</div>
              ))}
              {pending && !loading && (
                <div className="ai-confirm">
                  <button type="button" className="ai-btn main" onClick={() => void answerPending(true)}>{pending.applyLabel || 'Save'}</button>
                  <button type="button" className="ai-btn" onClick={() => void answerPending(false)}>Cancel</button>
                </div>
              )}
              {loading && <p className="ai-wait"><Loader2 size={16} className="animate-spin" /> Looking at your records…</p>}
              <div ref={messagesEndRef} />
            </div>
            <form onSubmit={handleSend} className="ai-ask">
              <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Type here…" aria-label="Your question" />
              <button type="submit" className="ai-btn main" disabled={loading || !query.trim()}><Send size={16} /> Ask</button>
            </form>
          </>
        )}

        {activeTab === 'audit' && (
          <div className="ai-body ai-tool">
            <h3>Check my bills for mistakes</h3>
            <p>Adds up your latest bills, payments and GST again, and tells you if something does not match.</p>
            <button type="button" className="ai-btn main" onClick={handleRunAudit} disabled={loading}>{loading ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />} {loading ? 'Checking…' : 'Check now'}</button>
            {auditResult && (
              <div className={`ai-result ${auditResult.error ? 'bad' : auditResult.anomaliesFound ? 'warn' : 'ok'}`} role="status">
                <b>{auditResult.error || auditResult.anomaliesFound ? <AlertTriangle size={17} /> : <CheckCircle2 size={17} />}{auditResult.error ? 'The check could not finish' : auditResult.anomaliesFound ? `${auditResult.anomaliesFound} thing${auditResult.anomaliesFound === 1 ? '' : 's'} to look at` : 'Everything matches'}</b>
                <p>{auditResult.aiEvaluation}</p>
                {auditResult.anomalies?.length > 0 && <ul>{auditResult.anomalies.map((a: string, i: number) => <li key={i}>{a}</li>)}</ul>}
              </div>
            )}
          </div>
        )}

        {activeTab === 'ocr' && (
          <div className="ai-body ai-tool">
            <h3>Read a bill from text</h3>
            <p>Copy the text of a supplier bill and paste it here. The AI picks out the items, tax and total.</p>
            <textarea rows={6} value={ocrInput} onChange={(e) => setOcrInput(e.target.value)} aria-label="Bill text" placeholder="Acme Supplies, Invoice INV-8891, 15 Oct 2026, 2 x Sugar 50 kg @ 2,100, GST 5%, Total 4,410" />
            <button type="button" className="ai-btn main" onClick={handleAnalyzeOcr} disabled={loading || !ocrInput.trim()}>{loading ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />} {loading ? 'Reading…' : 'Read this bill'}</button>
            {ocrResult?.error && <div className="ai-result bad" role="alert"><b><AlertTriangle size={17} /> The bill could not be read</b><p>{ocrResult.error}</p></div>}
            {ocrResult?.extracted && <div className="ai-result ok"><b><CheckCircle2 size={17} /> Details found</b><ExtractedBill data={ocrResult.extracted} /></div>}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
