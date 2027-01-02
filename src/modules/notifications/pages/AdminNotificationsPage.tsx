import { zodResolver } from '@hookform/resolvers/zod';
import { CircleAlert, CircleCheck, Send } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { AdminCard, AdminPage, DetailList } from '@/shared/components/admin/AdminPage';
import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Badge, Button, DataTable, ErrorState, Spinner, TextAreaField, TextField } from '@/shared/ui';
import type { Column } from '@/shared/ui';
import type { BadgeTone } from '@/shared/ui/Badge';
import { useToast } from '@/shared/ui/Toast';
import { isSitePath } from '@/shared/utils/url';

import { useNotificationStatus, useSendAnnouncement } from '../hooks/useNotifications';
import { ANNOUNCEMENT_BODY_LENGTH, ANNOUNCEMENT_LINK_LENGTH, ANNOUNCEMENT_TITLE_LENGTH } from '../types/notification.types';
import type { AnnouncementReceipt, NotificationStatus, SentAnnouncement } from '../types/notification.types';

const STATUS_TONES: Readonly<Record<string, BadgeTone>> = { Queued: 'gold', Running: 'gold', Succeeded: 'green', Failed: 'red' };

const KNOWN_JOB_STATUSES: readonly string[] = ['Queued', 'Running', 'Succeeded', 'Failed'];

interface AnnouncementValues {
  title: string;
  body: string;
  link: string;
}

function Delivery({ status }: { status: NotificationStatus }) {
  const { t } = useTranslation('admin');
  const format = useFormatters();

  const state = (on: boolean, yes: string, no: string) => (
    <span className="inline-flex items-center gap-2">
      {on ? <CircleCheck aria-hidden="true" className="size-5 text-primary" /> : <CircleAlert aria-hidden="true" className="size-5 text-warning" />}
      {on ? yes : no}
    </span>
  );

  return (
    <AdminCard title={t('notifications.delivery')}>
      {status.workerEnabled ? null : (
        <p role="status" className="rounded-xl border border-warning/40 bg-warning-soft p-4 text-base text-ink">
          {t('notifications.workerOffWarning')}
        </p>
      )}
      <DetailList
        items={[
          { label: t('notifications.worker'), value: state(status.workerEnabled, t('notifications.workerOn'), t('notifications.workerOff')) },
          { label: t('notifications.email'), value: state(status.emailConfigured, t('notifications.emailOn'), t('notifications.emailOff')) },
          { label: t('notifications.sentLastDay'), value: format.number(status.sentLastDay) },
          { label: t('notifications.waiting'), value: format.number(status.waitingJobs) },
          { label: t('notifications.failed'), value: format.number(status.failedJobs) },
        ]}
      />
    </AdminCard>
  );
}

function AnnouncementForm() {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const toast = useToast();
  const send = useSendAnnouncement();
  const applyServerErrors = useServerFieldErrors();
  const [receipt, setReceipt] = useState<AnnouncementReceipt | null>(null);

  const schema = z.object({
    title: z.string().trim().min(1, t('common:validation.required')).max(ANNOUNCEMENT_TITLE_LENGTH),
    body: z.string().trim().max(ANNOUNCEMENT_BODY_LENGTH),
    link: z
      .string()
      .trim()
      .max(ANNOUNCEMENT_LINK_LENGTH)
      .refine((value) => value === '' || isSitePath(value), t('notifications.linkInvalid')),
  });

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<AnnouncementValues>({ resolver: zodResolver(schema), defaultValues: { title: '', body: '', link: '' } });

  const submit = handleSubmit((values) => {
    setReceipt(null);
    send.mutate(
      { title: values.title.trim(), body: values.body.trim() || null, link: values.link.trim() || null },
      {
        onSuccess: (sent) => {
          setReceipt(sent);
          reset();
        },
        onError: (error) => {
          if (!applyServerErrors(error, setError)) {
            toast.apiError(error);
          }
        },
      },
    );
  });

  return (
    <AdminCard title={t('notifications.announce')}>
      <p className="text-base text-ink-muted">{t('notifications.announceHint')}</p>
      <form onSubmit={(event) => void submit(event)} noValidate className="flex flex-col gap-4">
        <TextField label={t('notifications.announcementTitle')} required maxLength={ANNOUNCEMENT_TITLE_LENGTH} error={errors.title?.message} {...register('title')} />
        <TextAreaField label={t('notifications.announcementBody')} rows={3} maxLength={ANNOUNCEMENT_BODY_LENGTH} error={errors.body?.message} {...register('body')} />
        <TextField
          label={t('notifications.announcementLink')}
          hint={t('notifications.announcementLinkHint')}
          dir="ltr"
          placeholder="/live"
          maxLength={ANNOUNCEMENT_LINK_LENGTH}
          error={errors.link?.message}
          {...register('link')}
        />
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" variant="primary" loading={send.isPending} icon={<Send aria-hidden="true" className="size-5 rtl:-scale-x-100" />}>
            {t('notifications.send')}
          </Button>
          {receipt ? (
            <p role="status" className="text-base font-semibold text-primary">
              {t('notifications.queued', { formatted: format.number(receipt.recipients) })}
            </p>
          ) : null}
        </div>
      </form>
    </AdminCard>
  );
}

function History({ announcements }: { announcements: SentAnnouncement[] }) {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();

  const columns: Column<SentAnnouncement>[] = [
    {
      key: 'title',
      header: t('notifications.announcementTitle'),
      primary: true,
      cell: (row) => (
        <span className="flex max-w-xl flex-col gap-1">
          <span dir="auto" className="font-semibold text-ink">
            {row.title}
          </span>
          {row.body ? (
            <span dir="auto" className="whitespace-pre-wrap break-words text-sm font-normal text-ink-muted">
              {row.body}
            </span>
          ) : null}
          {row.link ? (
            <span dir="ltr" className="break-all text-start text-sm font-normal text-primary rtl:text-end">
              {row.link}
            </span>
          ) : null}
        </span>
      ),
    },
    { key: 'sentAt', header: t('notifications.sentAt'), cell: (row) => format.dateTime(row.createdAt) },
    {
      key: 'status',
      header: t('common:fields.status'),
      cell: (row) => <Badge tone={STATUS_TONES[row.status] ?? 'neutral'}>{KNOWN_JOB_STATUSES.includes(row.status) ? t(`notifications.jobStatus.${row.status as 'Queued'}`) : row.status}</Badge>,
    },
    { key: 'recipients', header: t('notifications.recipients'), cell: (row) => format.number(row.recipients) },
  ];

  return (
    <AdminCard title={t('notifications.history')}>
      <DataTable columns={columns} rows={announcements} rowKey={(row) => row.jobId} caption={t('notifications.history')} emptyTitle={t('notifications.historyEmpty')} />
    </AdminCard>
  );
}

/** Announcements to every member, and whether notifications can be delivered at all in this installation. */
export function AdminNotificationsPage() {
  const { t } = useTranslation('admin');
  const status = useNotificationStatus();

  return (
    <AdminPage title={t('notifications.title')} description={t('notifications.subtitle')}>
      {status.isError ? (
        <ErrorState error={status.error} onRetry={() => void status.refetch()} />
      ) : status.isPending ? (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      ) : (
        <>
          <Delivery status={status.data} />
          <AnnouncementForm />
          <History announcements={status.data.announcements} />
        </>
      )}
    </AdminPage>
  );
}
