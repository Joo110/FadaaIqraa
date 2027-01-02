import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, FlaskConical, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { useContentLanguages } from '@/modules/platform/hooks/usePlatform';
import { AdminCard, AdminPage, AdminToolbar, DetailList } from '@/shared/components/admin/AdminPage';
import { FormNotice } from '@/shared/components/admin/FormSection';
import { RowActions } from '@/shared/components/admin/RowActions';
import { QueryState } from '@/shared/components/QueryState';
import { useApiMutation } from '@/shared/hooks/useApiMutation';
import { useErrorMessage } from '@/shared/hooks/useErrorMessage';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { useListParams } from '@/shared/hooks/useListParams';
import { Badge, Button, CheckboxField, ConfirmDialog, DataTable, Dialog, DialogBody, DialogFooter, FilterSelect, Pagination, SearchInput, SelectField, TextAreaField, TextField } from '@/shared/ui';
import type { BadgeTone, Column } from '@/shared/ui';

import { KNOWLEDGE_STATUSES } from './assistant.types';
import type { AssistantAdminStatus, AssistantProviderTest, AssistantSettings, KnowledgeSource, KnowledgeSourceStatus, SaveKnowledgeSource } from './assistant.types';
import { assistantAdminService } from './assistantService';
import { assistantKeys } from './useAssistantStatus';

const adminKeys = {
  status: ['admin', 'assistant', 'status'] as const,
  limits: ['admin', 'assistant', 'limits'] as const,
  sources: ['admin', 'assistant', 'sources'] as const,
  source: (id: string) => ['admin', 'assistant', 'sources', 'one', id] as const,
  usage: (days: number) => ['admin', 'assistant', 'usage', days] as const,
};

const FILTERS = ['search', 'status'] as const;
const PAGE_SIZE = 20;
const USAGE_PERIODS = [7, 30, 90] as const;
const INSTRUCTIONS_LENGTH = 3000;
/** While a source waits to be indexed the list is read again this often, so its status moves without a reload. */
const INDEXING_REFRESH_MS = 4000;

const STATUS_TONES: Record<KnowledgeSourceStatus, BadgeTone> = { Pending: 'neutral', Indexing: 'gold', Indexed: 'green', Failed: 'live' };

function isStatus(value: string): value is KnowledgeSourceStatus {
  return (KNOWLEDGE_STATUSES as readonly string[]).includes(value);
}

function megabytes(bytes: number): string {
  return String(Math.round((bytes / (1024 * 1024)) * 10) / 10);
}

function SettingsCard({ status, canManage }: { status: AssistantAdminStatus; canManage: boolean }) {
  const { t } = useTranslation(['admin', 'common']);
  const queryClient = useQueryClient();
  const describe = useErrorMessage();
  const [form, setForm] = useState<AssistantSettings>(status.settings);
  const [test, setTest] = useState<AssistantProviderTest | null>(null);
  const [testError, setTestError] = useState<string | null>(null);

  useEffect(() => setForm(status.settings), [status.settings]);

  const save = useApiMutation<AssistantAdminStatus, AssistantSettings>({
    mutationFn: (settings) => assistantAdminService.saveSettings(settings),
    successMessage: t('assistant.saved'),
    onSuccess: (next) => {
      queryClient.setQueryData(adminKeys.status, next);
      // What visitors see follows the switch at once in this browser as well.
      void queryClient.invalidateQueries({ queryKey: assistantKeys.status });
    },
  });

  const run = useApiMutation<AssistantProviderTest, void>({
    mutationFn: () => assistantAdminService.testProvider(),
    notifyError: false,
    onSuccess: (result) => {
      setTest(result);
      setTestError(null);
    },
  });

  const dirty = JSON.stringify(form) !== JSON.stringify(status.settings);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate({ ...form, instructions: form.instructions?.trim() || null });
  };

  return (
    <AdminCard title={t('assistant.settingsTitle')}>
      {status.providerConfigured ? null : <FormNotice>{t('assistant.providerMissing')}</FormNotice>}
      <DetailList
        items={[
          { label: t('assistant.provider'), value: status.provider ? <bdi dir="ltr">{status.provider}</bdi> : t('assistant.notConfigured') },
          { label: t('assistant.model'), value: status.model ? <bdi dir="ltr">{status.model}</bdi> : '—' },
          { label: t('assistant.answering'), value: <Badge tone={status.enabled ? 'green' : 'neutral'}>{t(status.enabled ? 'assistant.on' : 'assistant.off')}</Badge> },
          { label: t('assistant.expansion'), value: t(status.queryExpansion ? 'assistant.on' : 'assistant.off') },
        ]}
      />
      {canManage ? (
        <div className="flex flex-col gap-2">
          <div>
            <Button
              variant="outline"
              size="sm"
              loading={run.isPending}
              disabled={!status.providerConfigured}
              onClick={() => run.mutate(undefined, { onError: (error) => setTestError(describe(error).message) })}
              icon={<FlaskConical aria-hidden="true" className="size-4" />}
            >
              {t('assistant.testProvider')}
            </Button>
          </div>
          <div role="status" className="text-sm">
            {test ? (
              <p className={test.succeeded ? 'font-semibold text-primary' : 'font-semibold text-danger'}>
                {test.succeeded ? t('assistant.testPassed', { milliseconds: test.milliseconds }) : t('assistant.testFailed')}
                {test.reply ? (
                  <bdi dir="auto" className="ms-2 font-normal text-ink-muted">
                    {test.reply}
                  </bdi>
                ) : null}
              </p>
            ) : testError ? (
              <p className="font-semibold text-danger">{testError}</p>
            ) : null}
          </div>
        </div>
      ) : null}
      <form onSubmit={onSubmit} className="flex flex-col gap-5 border-t border-line pt-5">
        <CheckboxField
          label={t('assistant.enabled')}
          description={t('assistant.enabledHint')}
          checked={form.enabled}
          disabled={!canManage}
          onChange={(event) => setForm((current) => ({ ...current, enabled: event.target.checked }))}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            label={t('assistant.limitMember')}
            type="number"
            inputMode="numeric"
            min={1}
            max={100000}
            required
            disabled={!canManage}
            value={String(form.dailyLimitMember)}
            onChange={(event) => setForm((current) => ({ ...current, dailyLimitMember: Math.max(1, Number.parseInt(event.target.value, 10) || 1) }))}
          />
          <TextField
            label={t('assistant.limitGuest')}
            hint={t('assistant.limitGuestHint')}
            type="number"
            inputMode="numeric"
            min={0}
            max={100000}
            required
            disabled={!canManage}
            value={String(form.dailyLimitGuest)}
            onChange={(event) => setForm((current) => ({ ...current, dailyLimitGuest: Math.max(0, Number.parseInt(event.target.value, 10) || 0) }))}
          />
        </div>
        <TextAreaField
          label={t('assistant.instructions')}
          hint={t('assistant.instructionsHint')}
          rows={5}
          dir="auto"
          maxLength={INSTRUCTIONS_LENGTH}
          disabled={!canManage}
          value={form.instructions ?? ''}
          onChange={(event) => setForm((current) => ({ ...current, instructions: event.target.value }))}
        />
        {canManage ? (
          <div className="flex justify-end">
            <Button type="submit" variant="primary" loading={save.isPending} disabled={!dirty}>
              {t('common:actions.save')}
            </Button>
          </div>
        ) : null}
      </form>
    </AdminCard>
  );
}

interface SourceDialogProps {
  source: KnowledgeSource | null;
  onClose: () => void;
}

/** Adds an approved reference, as a document or as text typed in, or changes one. */
function SourceDialog({ source, onClose }: SourceDialogProps) {
  const { t } = useTranslation(['admin', 'common']);
  const queryClient = useQueryClient();
  const describe = useErrorMessage();
  const languages = useContentLanguages();
  const limits = useQuery({ queryKey: adminKeys.limits, queryFn: ({ signal }) => assistantAdminService.limits(signal), staleTime: 10 * 60_000 });
  const [title, setTitle] = useState(source?.title ?? '');
  const [author, setAuthor] = useState(source?.author ?? '');
  const [description, setDescription] = useState(source?.description ?? '');
  const [referenceUrl, setReferenceUrl] = useState(source?.referenceUrl ?? '');
  const [languageCode, setLanguageCode] = useState(source?.languageCode ?? 'ar');
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [isEnabled, setIsEnabled] = useState(source?.isEnabled ?? true);
  const [problem, setProblem] = useState<string | null>(null);

  const save = useApiMutation<KnowledgeSource, SaveKnowledgeSource>({
    mutationFn: (request) => (source ? assistantAdminService.updateSource(source.id, request) : assistantAdminService.createSource(request)),
    successMessage: t(source ? 'assistant.sourceSaved' : 'assistant.sourceAdded'),
    notifyError: false,
    invalidate: [adminKeys.sources, adminKeys.status],
    onSuccess: () => {
      if (source) {
        void queryClient.invalidateQueries({ queryKey: adminKeys.source(source.id) });
      }

      onClose();
    },
  });

  const languageOptions = (languages.data ?? []).map((language) => ({ value: language.code, label: language.nativeName }));
  const maxBytes = limits.data?.maxDocumentBytes ?? 0;
  const extensions = limits.data?.extensions ?? [];

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setProblem(null);

    if (!source && !file && !text.trim()) {
      setProblem(t('assistant.sourceNeedsContent'));

      return;
    }

    if (file && maxBytes > 0 && file.size > maxBytes) {
      setProblem(t('assistant.fileTooLarge', { megabytes: megabytes(maxBytes) }));

      return;
    }

    save.mutate(
      {
        title: title.trim(),
        author: author.trim() || null,
        description: description.trim() || null,
        referenceUrl: referenceUrl.trim() || null,
        languageCode,
        text: file ? null : text.trim() || null,
        file,
        isEnabled,
      },
      { onError: (error) => setProblem(describe(error).detail ?? describe(error).message) },
    );
  };

  return (
    <Dialog open onClose={onClose} title={t(source ? 'assistant.editSource' : 'assistant.addSource')} size="md">
      <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
        <DialogBody className="flex flex-col gap-5">
          <FormNotice tone="info">{t('assistant.sourceNotice')}</FormNotice>
          {problem ? (
            <p role="alert" className="rounded-xl border border-danger/30 bg-danger-soft p-3 text-base font-semibold text-danger">
              {problem}
            </p>
          ) : null}
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField label={t('common:fields.title')} required maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} containerClassName="sm:col-span-2" />
            <TextField label={t('assistant.author')} maxLength={150} value={author} onChange={(event) => setAuthor(event.target.value)} />
            <SelectField label={t('assistant.language')} required value={languageCode} onChange={(event) => setLanguageCode(event.target.value)} options={languageOptions} />
            <TextField
              label={t('assistant.referenceUrl')}
              hint={t('assistant.referenceUrlHint')}
              type="url"
              dir="ltr"
              placeholder="https://"
              value={referenceUrl}
              onChange={(event) => setReferenceUrl(event.target.value)}
              containerClassName="sm:col-span-2"
            />
            <TextAreaField label={t('common:fields.description')} rows={2} maxLength={500} value={description} onChange={(event) => setDescription(event.target.value)} containerClassName="sm:col-span-2" />
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor="knowledge-file" className="text-base font-semibold text-ink">
              {t(source ? 'assistant.replaceFile' : 'assistant.file')}
            </label>
            <input
              id="knowledge-file"
              type="file"
              accept={extensions.join(',')}
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              className="block w-full rounded-xl border border-line bg-surface p-2 text-base text-ink file:me-3 file:rounded-full file:border-0 file:bg-mist file:px-4 file:py-2 file:font-semibold file:text-primary"
            />
            <p className="text-sm text-ink-muted">{limits.data ? t('assistant.fileHint', { extensions: extensions.join(' '), megabytes: megabytes(maxBytes) }) : null}</p>
          </div>
          <TextAreaField
            label={t(source ? 'assistant.replaceText' : 'assistant.text')}
            hint={t('assistant.textHint')}
            rows={6}
            dir="auto"
            disabled={file !== null}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <CheckboxField label={t('assistant.sourceEnabled')} description={t('assistant.sourceEnabledHint')} checked={isEnabled} onChange={(event) => setIsEnabled(event.target.checked)} />
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>
            {t('common:actions.cancel')}
          </Button>
          <Button type="submit" variant="primary" loading={save.isPending}>
            {t('common:actions.save')}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

function SourcePreview({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useTranslation('admin');
  const format = useFormatters();
  const details = useQuery({ queryKey: adminKeys.source(id), queryFn: ({ signal }) => assistantAdminService.source(id, signal) });

  return (
    <Dialog open onClose={onClose} title={details.data?.title ?? t('assistant.preview')} size="lg">
      <DialogBody>
        <QueryState query={details}>
          {(source) => (
            <div className="flex flex-col gap-5">
              <DetailList
                items={[
                  { label: t('assistant.status'), value: <Badge tone={STATUS_TONES[source.status]}>{t(`assistant.statuses.${source.status}`)}</Badge> },
                  { label: t('assistant.passages'), value: format.number(source.chunkCount) },
                  { label: t('assistant.characters'), value: format.number(source.characterCount) },
                  { label: t('assistant.indexedAt'), value: source.indexedAt ? format.dateTime(source.indexedAt) : '—' },
                ]}
              />
              {source.error ? <FormNotice>{source.error}</FormNotice> : null}
              <section className="flex flex-col gap-2">
                <h3 className="text-lg font-bold text-primary">{t('assistant.textStart')}</h3>
                <p dir="auto" className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-xl border border-line bg-mist/40 p-4 text-base text-ink">
                  {source.preview}
                </p>
              </section>
              {source.passages.length > 0 ? (
                <section className="flex flex-col gap-2">
                  <h3 className="text-lg font-bold text-primary">{t('assistant.firstPassages')}</h3>
                  <ol className="flex flex-col gap-2">
                    {source.passages.map((passage, index) => (
                      <li key={index} dir="auto" className="whitespace-pre-wrap rounded-xl border border-line p-3 text-sm text-ink">
                        {passage}
                      </li>
                    ))}
                  </ol>
                </section>
              ) : null}
            </div>
          )}
        </QueryState>
      </DialogBody>
    </Dialog>
  );
}

function SourcesCard({ canManage }: { canManage: boolean }) {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const { filters, page, setFilter, setPage } = useListParams(FILTERS);
  const [editing, setEditing] = useState<KnowledgeSource | 'new' | null>(null);
  const [previewing, setPreviewing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<KnowledgeSource | null>(null);
  const query = { search: filters.search || undefined, status: isStatus(filters.status) ? filters.status : undefined, page, pageSize: PAGE_SIZE };

  const sources = useQuery({
    queryKey: [...adminKeys.sources, query] as const,
    queryFn: ({ signal }) => assistantAdminService.sources(query, signal),
    placeholderData: keepPreviousData,
    refetchInterval: (current) => (current.state.data?.items.some((item) => item.status === 'Pending' || item.status === 'Indexing') ? INDEXING_REFRESH_MS : false),
  });

  const remove = useApiMutation<void, string>({
    mutationFn: (id) => assistantAdminService.removeSource(id),
    successMessage: t('assistant.sourceDeleted'),
    invalidate: [adminKeys.sources, adminKeys.status],
  });
  const reindex = useApiMutation<KnowledgeSource, string>({
    mutationFn: (id) => assistantAdminService.reindexSource(id),
    successMessage: t('assistant.reindexQueued'),
    invalidate: [adminKeys.sources, adminKeys.status],
  });
  const reindexAll = useApiMutation<number, void>({
    mutationFn: () => assistantAdminService.reindexAll(),
    successMessage: t('assistant.reindexQueued'),
    invalidate: [adminKeys.sources, adminKeys.status],
  });

  const columns: Column<KnowledgeSource>[] = [
    {
      key: 'title',
      header: t('common:fields.title'),
      primary: true,
      cell: (row) => (
        <div className="flex min-w-0 flex-col">
          <bdi className="font-semibold text-ink">{row.title}</bdi>
          <span className="text-sm text-ink-muted">
            {[row.author, row.fileName].filter(Boolean).map((part, index) => (
              <bdi key={index} className="me-2">
                {part}
              </bdi>
            ))}
          </span>
        </div>
      ),
    },
    { key: 'language', header: t('assistant.language'), cell: (row) => <span className="uppercase">{row.languageCode}</span> },
    {
      key: 'status',
      header: t('assistant.status'),
      cell: (row) => (
        <span className="flex flex-wrap items-center gap-2">
          <Badge tone={STATUS_TONES[row.status]}>{t(`assistant.statuses.${row.status}`)}</Badge>
          {row.isEnabled ? null : <Badge tone="neutral">{t('assistant.notUsed')}</Badge>}
        </span>
      ),
    },
    { key: 'passages', header: t('assistant.passages'), cell: (row) => format.number(row.chunkCount) },
    { key: 'updated', header: t('assistant.updated'), cell: (row) => format.date(row.updatedAt ?? row.createdAt) },
  ];

  return (
    <AdminCard
      title={t('assistant.sourcesTitle')}
      action={
        canManage ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" loading={reindexAll.isPending} onClick={() => reindexAll.mutate()} icon={<RefreshCw aria-hidden="true" className="size-4" />}>
              {t('assistant.reindexAll')}
            </Button>
            <Button variant="primary" size="sm" onClick={() => setEditing('new')} icon={<Plus aria-hidden="true" className="size-4" />}>
              {t('assistant.addSource')}
            </Button>
          </div>
        ) : undefined
      }
    >
      <p className="text-base text-ink-muted">{t('assistant.sourcesHint')}</p>
      <AdminToolbar className="shadow-none">
        <SearchInput label={t('assistant.searchSources')} value={filters.search} onSearch={(value) => setFilter('search', value)} className="lg:flex-1" />
        <FilterSelect
          label={t('assistant.status')}
          value={filters.status}
          onValueChange={(value) => setFilter('status', value)}
          allLabel={t('common:fields.all')}
          options={KNOWLEDGE_STATUSES.map((status) => ({ value: status, label: t(`assistant.statuses.${status}`) }))}
        />
      </AdminToolbar>
      <DataTable
        caption={t('assistant.sourcesTitle')}
        columns={columns}
        rows={sources.data?.items}
        rowKey={(row) => row.id}
        loading={sources.isLoading}
        emptyTitle={t('assistant.noSources')}
        emptyDescription={t('assistant.noSourcesHint')}
        actions={(row) => (
          <RowActions
            actions={[
              { key: 'preview', label: t('assistant.preview'), icon: <Eye aria-hidden="true" className="size-5" />, onClick: () => setPreviewing(row.id) },
              { key: 'edit', label: t('common:actions.edit'), icon: <Pencil aria-hidden="true" className="size-5" />, onClick: () => setEditing(row), hidden: !canManage },
              { key: 'reindex', label: t('assistant.reindex'), icon: <RefreshCw aria-hidden="true" className="size-5" />, onClick: () => reindex.mutate(row.id), hidden: !canManage },
              { key: 'delete', label: t('common:actions.delete'), icon: <Trash2 aria-hidden="true" className="size-5" />, tone: 'danger', onClick: () => setDeleting(row), hidden: !canManage },
            ]}
          />
        )}
      />
      {sources.data ? <Pagination page={sources.data.page} totalPages={sources.data.totalPages} totalCount={sources.data.totalCount} onPageChange={setPage} /> : null}
      {editing ? <SourceDialog source={editing === 'new' ? null : editing} onClose={() => setEditing(null)} /> : null}
      {previewing ? <SourcePreview id={previewing} onClose={() => setPreviewing(null)} /> : null}
      <ConfirmDialog
        open={deleting !== null}
        title={t('assistant.deleteSourceTitle')}
        body={t('assistant.deleteSourceBody', { title: deleting?.title ?? '' })}
        confirmLabel={t('common:actions.delete')}
        loading={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id, { onSettled: () => setDeleting(null) })}
      />
    </AdminCard>
  );
}

function UsageCard() {
  const { t } = useTranslation('admin');
  const format = useFormatters();
  const [days, setDays] = useState<number>(7);
  const usage = useQuery({ queryKey: adminKeys.usage(days), queryFn: ({ signal }) => assistantAdminService.usage(days, signal), placeholderData: keepPreviousData });
  const rows = usage.data ?? [];
  const total = rows.reduce(
    (sum, row) => ({ requests: sum.requests + row.requests, refused: sum.refused + row.refused, input: sum.input + row.inputTokens, output: sum.output + row.outputTokens }),
    { requests: 0, refused: 0, input: 0, output: 0 },
  );

  return (
    <AdminCard
      title={t('assistant.usageTitle')}
      action={
        <FilterSelect
          label={t('assistant.period')}
          value={String(days)}
          onValueChange={(value) => setDays(Number(value) || 7)}
          options={USAGE_PERIODS.map((period) => ({ value: String(period), label: t('assistant.lastDays', { days: period }) }))}
        />
      }
    >
      <DetailList
        items={[
          { label: t('assistant.questions'), value: format.number(total.requests) },
          { label: t('assistant.refused'), value: format.number(total.refused) },
          { label: t('assistant.inputTokens'), value: format.number(total.input) },
          { label: t('assistant.outputTokens'), value: format.number(total.output) },
        ]}
      />
      <DataTable
        caption={t('assistant.usageTitle')}
        loading={usage.isLoading}
        rows={rows}
        rowKey={(row) => row.day}
        emptyTitle={t('assistant.noUsage')}
        columns={[
          { key: 'day', header: t('assistant.day'), primary: true, cell: (row) => format.date(row.day) },
          { key: 'questions', header: t('assistant.questions'), cell: (row) => format.number(row.requests) },
          { key: 'members', header: t('assistant.members'), cell: (row) => `${format.number(row.memberRequests)} / ${format.number(row.members)}` },
          { key: 'guests', header: t('assistant.guests'), cell: (row) => `${format.number(row.guestRequests)} / ${format.number(row.guests)}` },
          { key: 'refused', header: t('assistant.refused'), cell: (row) => format.number(row.refused) },
          { key: 'tokens', header: t('assistant.tokens'), cell: (row) => `${format.number(row.inputTokens)} / ${format.number(row.outputTokens)}` },
        ]}
      />
      <p className="text-sm text-ink-muted">{t('assistant.usageHint')}</p>
    </AdminCard>
  );
}

/** The assistant in the dashboard: whether it answers, what it may say, the references it answers from, and how much it is used. */
export function AdminAssistantPage() {
  const { t } = useTranslation('admin');
  const format = useFormatters();
  const permissions = usePermissions();
  const canManage = permissions.has(PERMISSIONS.assistantManage);
  const status = useQuery({ queryKey: adminKeys.status, queryFn: ({ signal }) => assistantAdminService.status(signal) });

  return (
    <AdminPage title={t('nav.assistant')} description={t('assistant.subtitle')}>
      <QueryState query={status}>
        {(data) => (
          <div className="flex flex-col gap-6">
            <SettingsCard status={data} canManage={canManage} />
            <AdminCard title={t('assistant.knowledgeTitle')}>
              <DetailList
                items={[
                  { label: t('assistant.sourcesCount'), value: format.number(data.knowledge.sources) },
                  { label: t('assistant.sourcesUsed'), value: format.number(data.knowledge.enabled) },
                  { label: t('assistant.sourcesIndexed'), value: format.number(data.knowledge.indexed) },
                  { label: t('assistant.sourcesWaiting'), value: format.number(data.knowledge.waiting) },
                  { label: t('assistant.sourcesFailed'), value: format.number(data.knowledge.failed) },
                  { label: t('assistant.passages'), value: format.number(data.knowledge.passages) },
                ]}
              />
            </AdminCard>
            <SourcesCard canManage={canManage} />
            <UsageCard />
          </div>
        )}
      </QueryState>
    </AdminPage>
  );
}
