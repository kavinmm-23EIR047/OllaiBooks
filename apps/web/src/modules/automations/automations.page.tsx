'use client';

import * as React from 'react';
import { WorkspaceHeader } from '@/components/workspace/header';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Zap,
  Plus,
  Play,
  Loader2,
  CircleAlert,
  Workflow,
  Power,
  Trash2,
  FlaskConical,
  CheckCircle2,
} from 'lucide-react';
import { ApiClient } from '@/lib/api-client';
import { AiPageAgentBanner } from '@/components/ai/ai-page-agent-banner';
import { Modal, FormField } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { AiSymbol } from '@/components/ui/ai-symbol';

export function AutomationsPage() {
  const [workflows, setWorkflows] = React.useState<any[]>([]);
  const [open, setOpen] = React.useState(false);
  const [error, setError] = React.useState('');
  const [notice, setNotice] = React.useState('');
  const [name, setName] = React.useState('');
  const [triggerType, setTriggerType] = React.useState('ORDER_CREATED');
  const [selectedActions, setSelectedActions] = React.useState<string[]>(['GENERATE_INVOICE']);
  const [createActive, setCreateActive] = React.useState(true);
  const [aiPrompt, setAiPrompt] = React.useState('');
  const [aiGenerating, setAiGenerating] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [runningId, setRunningId] = React.useState<string | null>(null);
  const [dryRunningId, setDryRunningId] = React.useState<string | null>(null);
  const [togglingId, setTogglingId] = React.useState<string | null>(null);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [workflowOptions, setWorkflowOptions] = React.useState<{ triggers: string[]; actions: string[] }>({
    triggers: ['ORDER_CREATED', 'ORDER_CONFIRMED', 'ORDER_PAID', 'INVOICE_CREATED', 'INVOICE_OVERDUE', 'PAYMENT_RECEIVED', 'CALL_COMPLETED'],
    actions: ['GENERATE_INVOICE', 'SEND_WHATSAPP', 'SEND_EMAIL', 'CREATE_TASK'],
  });

  const load = React.useCallback(() => {
    setLoading(true);
    ApiClient.get<any>('/automations')
      .then((data) => setWorkflows(Array.isArray(data) ? data : data?.items || []))
      .catch((reason) => setError(reason.message || 'Could not load automation workflows.'))
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  React.useEffect(() => {
    ApiClient.get<{ triggers: string[]; actions: string[] }>('/automations/options')
      .then((options) => setWorkflowOptions(options))
      .catch(() => undefined);
  }, []);

  const applyDraftToForm = React.useCallback((draft: any) => {
    setName(draft?.name || 'AI Automation Rule');
    if (draft?.triggerType) setTriggerType(draft.triggerType);
    if (Array.isArray(draft?.actions) && draft.actions.length > 0) {
      setSelectedActions(draft.actions.map((action: any) => action.type || action));
    }
    setCreateActive(true);
    setOpen(true);
  }, []);

  // Autonomous Agent Listeners for Visual Automations
  React.useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleWorkflowEvent = (event: any) => {
      const detail = event?.detail;
      if (detail && (detail.name || detail.triggerType || Array.isArray(detail.actions))) {
        applyDraftToForm(detail);
        setNotice('AI synthesized your automation workflow. Review and click Save Workflow to activate.');
        setError('');
      } else {
        setOpen(true);
      }
    };

    window.addEventListener('billpilot:create-workflow', handleWorkflowEvent);

    const params = new URLSearchParams(window.location.search);
    if (params.get('synthesize') === 'true') {
      const prompt = params.get('prompt');
      if (prompt) {
        setAiPrompt(prompt);
        ApiClient.post<any>('/ai/generate-workflow', { prompt })
          .then((generated) => {
            applyDraftToForm(generated);
            setNotice('AI prepared your workflow rule from voice/chat command. Review and save to activate.');
          })
          .catch(() => {
            setName(prompt.slice(0, 80));
            setOpen(true);
          });
      } else {
        setName('Automated Overdue Payment Reminder');
        setCreateActive(true);
        setOpen(true);
      }
      window.history.replaceState(null, '', window.location.pathname);
    }

    return () => {
      window.removeEventListener('billpilot:create-workflow', handleWorkflowEvent);
    };
  }, [applyDraftToForm]);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      await ApiClient.post('/automations', {
        name,
        triggerType,
        conditions: [],
        actions: selectedActions.map((type) => ({ type })),
        isActive: createActive,
      });
      setName('');
      setTriggerType('ORDER_CREATED');
      setSelectedActions(['GENERATE_INVOICE']);
      setCreateActive(true);
      setOpen(false);
      setNotice(
        createActive
          ? 'Workflow saved and activated! It will run automatically on matching workspace events or manual triggers.'
          : 'Workflow draft saved as paused.',
      );
      await load();
    } catch (reason: any) {
      setError(reason.message || 'Could not create this workflow.');
    } finally {
      setSaving(false);
    }
  }

  async function handleAiSynthesize(e: React.FormEvent) {
    e.preventDefault();
    if (!aiPrompt.trim() || aiGenerating) return;
    setAiGenerating(true);
    setError('');
    setNotice('');
    try {
      const generated = await ApiClient.post<any>('/ai/generate-workflow', {
        prompt: aiPrompt,
      });
      applyDraftToForm(generated);
      setNotice(generated?.explanation || 'AI built your workflow draft. Review and click Save Workflow to activate.');
      setAiPrompt('');
    } catch (reason: any) {
      setError(reason.message || 'Could not synthesize this workflow. Please try again.');
    } finally {
      setAiGenerating(false);
    }
  }

  async function toggleActive(workflow: any) {
    setTogglingId(workflow.id);
    setError('');
    setNotice('');
    try {
      const next = !workflow.isActive;
      await ApiClient.patch(`/automations/${workflow.id}`, { isActive: next });
      setNotice(`Workflow "${workflow.name}" is now ${next ? 'ACTIVE' : 'PAUSED'}.`);
      await load();
    } catch (reason: any) {
      setError(reason.message || 'Could not update workflow status.');
    } finally {
      setTogglingId(null);
    }
  }

  async function runLive(workflow: any) {
    setRunningId(workflow.id);
    setError('');
    setNotice('');
    try {
      const run = await ApiClient.post<any>(`/automations/${workflow.id}/run`, {});
      setNotice(`Executed "${workflow.name}" · Status: ${run.status}.`);
      await load();
    } catch (reason: any) {
      setError(reason.message || 'Workflow execution failed.');
    } finally {
      setRunningId(null);
    }
  }

  async function dryRun(id: string) {
    setDryRunningId(id);
    setError('');
    setNotice('');
    try {
      const run = await ApiClient.post<any>(`/automations/${id}/test`);
      setNotice(`Dry run ${run.status}: schema and trigger validated with zero side effects.`);
      await load();
    } catch (reason: any) {
      setError(reason.message || 'The dry run could not be completed.');
    } finally {
      setDryRunningId(null);
    }
  }

  async function removeWorkflow(workflow: any) {
    setDeletingId(workflow.id);
    setError('');
    setNotice('');
    try {
      await ApiClient.request(`/automations/${workflow.id}`, { method: 'DELETE' });
      setNotice(`Deleted workflow "${workflow.name}".`);
      await load();
    } catch (reason: any) {
      setError(reason.message || 'Could not delete this workflow.');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <WorkspaceHeader
        title="Automation Rules"
        description="Automate invoicing, WhatsApp reminders, CRM follow-ups, and event-driven billing workflows."
        primaryAction={{
          label: 'Create Workflow',
          onClick: () => setOpen((value) => !value),
          icon: <Plus className="h-3.5 w-3.5" />,
        }}
      />

      {/* Autonomous AI Guidance Agent Banner */}
      <AiPageAgentBanner module="automations" onActionComplete={load} />

      {/* Natural Language Workflow Builder Card - Solid Sharp Zero Gradient */}
      <Card className="rounded-[4px] border border-[#CBD5E1] bg-white p-4 shadow-xs">
        <div className="flex items-center gap-2 mb-2 text-[#0F172A] font-semibold text-xs">
          <AiSymbol className="h-4 w-4 fill-[#0066FF]" />
          <span>Natural Language Workflow Builder</span>
        </div>
        <form onSubmit={handleAiSynthesize} className="flex flex-col sm:flex-row gap-2">
          <input
            required
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder="E.g. When an order arrives, generate GST invoice and send WhatsApp confirmation"
            className="flex-1 rounded-[3px] border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0066FF] focus:outline-none"
          />
          <button
            type="submit"
            disabled={aiGenerating}
            className="flex items-center justify-center gap-2 rounded-[3px] bg-[#0066FF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0052CC] active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer flex-shrink-0"
          >
            <AiSymbol className="h-3.5 w-3.5 fill-white" />
            <span>{aiGenerating ? 'Building workflow…' : 'Synthesize Workflow'}</span>
          </button>
        </form>
        <p className="mt-2 text-[11px] text-slate-500">
          Active rules trigger automatically when orders, invoices, payments, or calls occur, and can also be run manually anytime.
        </p>
        {aiGenerating && (
          <div className="mt-3 flex items-center gap-2 text-[11px] font-medium text-blue-700" role="status" aria-live="polite">
            <span className="flex items-center gap-1" aria-hidden="true">
              <i className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-600 [animation-delay:-0.2s]" />
              <i className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-600 [animation-delay:-0.1s]" />
              <i className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-600" />
            </span>
            Turning your description into an actionable workflow…
          </div>
        )}
      </Card>

      {/* New Workflow Form Modal (Popup Style) */}
      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Create Automation Workflow"
        subtitle="Configure trigger event and automated pipeline actions"
        icon={<Zap className="h-4 w-4" />}
        maxWidth="md"
      >
        <form onSubmit={create} className="space-y-4">
          <FormField label="Workflow Name" required>
            <input
              required
              minLength={2}
              maxLength={100}
              placeholder="e.g. Overdue Invoice Auto-WhatsApp Followup"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-[38px] rounded-[4px] border border-[#CBD5E1] bg-white px-3 text-[14px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0066FF] focus:outline-none transition-colors"
            />
          </FormField>

          <FormField label="When should it run?" required>
            <select value={triggerType} onChange={(event) => setTriggerType(event.target.value)} className="h-[38px] w-full rounded-[4px] border border-[#CBD5E1] bg-white px-3 text-[14px] text-[#0F172A] focus:border-[#0066FF] focus:outline-none">
              {workflowOptions.triggers.map((trigger) => <option key={trigger} value={trigger}>{`When ${trigger.toLowerCase().replaceAll('_', ' ')}`}</option>)}
            </select>
          </FormField>

          <fieldset className="space-y-2">
            <legend className="mb-2 text-xs font-semibold text-slate-700">What should happen?</legend>
            {workflowOptions.actions.map((value) => (
              <label key={value} className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-700 hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={selectedActions.includes(value)}
                  onChange={(event) => setSelectedActions((current) => event.target.checked ? [...current, value] : current.filter((item) => item !== value))}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                {value.replaceAll('_', ' ').toLowerCase()}
              </label>
            ))}
            {!selectedActions.length && <p className="text-[11px] text-rose-600">Choose at least one action.</p>}
          </fieldset>

          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-medium text-emerald-900">
            <input
              type="checkbox"
              checked={createActive}
              onChange={(event) => setCreateActive(event.target.checked)}
              className="h-4 w-4 rounded border-emerald-300 text-emerald-600 focus:ring-emerald-500"
            />
            Activate workflow immediately upon saving
          </label>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E2E8F0]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={saving || !selectedActions.length}
            >
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {saving ? 'Saving…' : 'Save Workflow'}
            </Button>
          </div>
        </form>
      </Modal>

      {notice && (
        <div role="status" aria-live="polite" className="flex items-start gap-2 rounded-xl p-3.5 text-xs font-semibold border bg-emerald-50 text-emerald-800 border-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl p-3.5 text-xs font-semibold border bg-rose-50 text-rose-800 border-rose-200">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="space-y-4">
        {loading && (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-10 text-sm font-medium text-slate-500" role="status">
            <Loader2 className="h-4 w-4 animate-spin text-blue-600" /> Loading workflows…
          </div>
        )}
        {workflows.map((workflow) => {
          const latestRun = workflow.runs?.[0];
          return (
            <Card key={workflow.id} className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-3">
              <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                      <Zap className="h-4 w-4" />
                    </span>
                    <h4 className="font-bold text-slate-900 text-sm">{workflow.name}</h4>
                    <Badge variant={workflow.isActive ? 'success' : 'secondary'}>
                      {workflow.isActive ? 'ACTIVE' : 'PAUSED'}
                    </Badge>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 font-medium">
                    <span>Trigger: <span className="font-bold text-slate-800">{String(workflow.triggerType || 'Manual').replaceAll('_', ' ')}</span></span>
                    <span>Actions: <span className="font-bold text-slate-800">{(workflow.actions || []).map((action: any) => String(action.type).replaceAll('_', ' ')).join(' · ') || 'None'}</span></span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Runs executed: {workflow.executionCount || 0}
                    {workflow.lastExecutedAt ? ` · Last run ${new Date(workflow.lastExecutedAt).toLocaleString('en-IN')}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleActive(workflow)}
                    disabled={togglingId === workflow.id}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold shadow-3xs transition cursor-pointer disabled:opacity-60 ${
                      workflow.isActive
                        ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    }`}
                  >
                    {togglingId === workflow.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Power className="h-3.5 w-3.5" />}
                    {workflow.isActive ? 'Pause' : 'Activate'}
                  </button>

                  <button
                    type="button"
                    onClick={() => runLive(workflow)}
                    disabled={runningId === workflow.id}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-700 shadow-3xs transition cursor-pointer disabled:opacity-60"
                  >
                    {runningId === workflow.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5 fill-white" />}
                    {runningId === workflow.id ? 'Running…' : 'Run Now'}
                  </button>

                  <button
                    type="button"
                    onClick={() => dryRun(workflow.id)}
                    disabled={dryRunningId === workflow.id}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 shadow-3xs transition cursor-pointer disabled:opacity-60"
                  >
                    {dryRunningId === workflow.id ? <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-500" /> : <FlaskConical className="h-3.5 w-3.5 text-slate-500" />}
                    Dry Run
                  </button>

                  <button
                    type="button"
                    onClick={() => removeWorkflow(workflow)}
                    disabled={deletingId === workflow.id}
                    aria-label={`Delete ${workflow.name}`}
                    className="inline-flex items-center justify-center rounded-xl border border-rose-200 bg-white p-2 text-rose-600 hover:bg-rose-50 transition cursor-pointer disabled:opacity-60"
                  >
                    {deletingId === workflow.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>

              {latestRun && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 text-[11px] text-slate-700">
                  <div className="flex items-center justify-between gap-2 font-semibold">
                    <span>Latest Run Status: <span className="text-slate-900">{latestRun.status}</span></span>
                    {latestRun.createdAt && <span className="text-slate-400">{new Date(latestRun.createdAt).toLocaleString('en-IN')}</span>}
                  </div>
                  {latestRun.executionLogs && (
                    <pre className="mt-1 whitespace-pre-wrap font-sans text-[11px] leading-relaxed text-slate-600">{latestRun.executionLogs}</pre>
                  )}
                </div>
              )}
            </Card>
          );
        })}
      </div>
      {!loading && !workflows.length && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-xs">
          <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><Workflow className="h-5 w-5" /></span>
          <h3 className="text-sm font-bold text-slate-800">No workflows yet</h3>
          <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-slate-500">Describe a billing task above or create a workflow to start automating routine work.</p>
          <button type="button" onClick={() => setOpen(true)} className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"><Plus className="h-3.5 w-3.5" /> Create workflow</button>
        </div>
      )}
    </div>
  );
}
