import { zodResolver } from '@hookform/resolvers/zod';
import { CircleCheck, Clock, Lock, ShieldCheck, TriangleAlert } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { z } from 'zod';

import { findLanguage } from '@/i18n/languages';
import { useSession } from '@/modules/authentication';
import type { CurrentUser } from '@/modules/authentication';
import { CountryLabel, CountrySelect, usePreferredCountry } from '@/modules/countries';
import { LanguageChoiceField, MAX_SPOKEN_LANGUAGES } from '@/shared/components/LanguageChoiceField';
import { PageHero } from '@/shared/components/PageHero';
import { QueryState } from '@/shared/components/QueryState';
import { Seo } from '@/shared/components/Seo';
import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { useValidationRules } from '@/shared/hooks/useValidationRules';
import { Badge, Button, ConfirmDialog, LinkButton, TextAreaField, TextField } from '@/shared/ui';
import type { BadgeTone } from '@/shared/ui/Badge';
import { emptyToNull } from '@/shared/utils/format';
import { FIELD_LIMITS } from '@/shared/utils/validation';

import { syncSessionWithRepresentative, useApply, useMyRepresentative, useWithdrawApplication } from '../hooks/useRepresentatives';
import type { ApplicationStatus, MyApplication, MyRepresentativeState } from '../types/representative.types';

/** The longest answer the application accepts for each of its open questions. */
const ANSWER_LENGTH = FIELD_LIMITS.profileText;
const CODE_PATTERN = /^[A-Za-z]{2}$/;

const STATUS_TONES: Record<ApplicationStatus, BadgeTone> = {
  Pending: 'amber',
  UnderReview: 'gold',
  Approved: 'green',
  Rejected: 'red',
  Suspended: 'red',
};

function StatusCard({ status, submittedAt, children }: { status: ApplicationStatus; submittedAt?: string; children?: ReactNode }) {
  const { t } = useTranslation('directory');
  const format = useFormatters();
  const Icon = status === 'Approved' ? CircleCheck : status === 'Rejected' || status === 'Suspended' ? TriangleAlert : Clock;

  return (
    <section aria-label={t('representatives.apply.statusTitle')} className="flex flex-col gap-4 rounded-3xl border border-line bg-surface p-6 shadow-card sm:p-8">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-2xl font-bold text-primary">{t('representatives.apply.statusTitle')}</h2>
        <Badge tone={STATUS_TONES[status]} icon={<Icon aria-hidden="true" className="size-4" />}>
          {t(`representatives.apply.status.${status}`)}
        </Badge>
      </div>
      <p className="text-lg text-ink">{t(`representatives.apply.statusBody.${status}`)}</p>
      {submittedAt ? <p className="text-base text-ink-muted">{t('representatives.apply.submittedAt', { date: format.date(submittedAt) })}</p> : null}
      {children ? <div className="flex flex-wrap gap-3 pt-1">{children}</div> : null}
    </section>
  );
}

function ApplicationSummary({ application }: { application: MyApplication }) {
  const { t } = useTranslation(['directory', 'common']);
  const rows: [string, ReactNode][] = [
    [t('common:fields.fullName'), <bdi key="name">{application.fullName}</bdi>],
    [t('common:fields.country'), <CountryLabel key="country" code={application.countryCode} flagClassName="w-5" />],
    [t('common:fields.city'), application.city ? <bdi key="city">{application.city}</bdi> : null],
    [t('representatives.apply.email'), <bdi key="email" dir="ltr">{application.email}</bdi>],
  ];

  return (
    <dl className="grid gap-4 rounded-2xl border border-line bg-mist/50 p-5 text-base sm:grid-cols-2">
      {rows
        .filter(([, value]) => value !== null)
        .map(([label, value]) => (
          <div key={label} className="flex flex-col">
            <dt className="text-sm font-semibold text-ink-muted">{label}</dt>
            <dd className="font-semibold text-ink">{value}</dd>
          </div>
        ))}
    </dl>
  );
}

function ApplicationForm({ user, previous }: { user: CurrentUser; previous: MyApplication | null }) {
  const { t, i18n } = useTranslation(['directory', 'common']);
  const rules = useValidationRules();
  const applyFieldErrors = useServerFieldErrors();
  const apply = useApply();
  const preferred = usePreferredCountry();
  const [params] = useSearchParams();
  const requested = params.get('country') ?? '';

  const schema = useMemo(
    () =>
      z.object({
        fullName: rules.requiredText(FIELD_LIMITS.personName),
        countryCode: rules.requiredId(),
        city: rules.optionalText(FIELD_LIMITS.short),
        email: rules.email(),
        phoneNumber: rules.optionalText(FIELD_LIMITS.phone),
        languages: z.array(z.string()).max(MAX_SPOKEN_LANGUAGES),
        background: rules.optionalText(ANSWER_LENGTH),
        experience: rules.optionalText(ANSWER_LENGTH),
        motivation: rules.requiredText(ANSWER_LENGTH),
        contribution: rules.optionalText(ANSWER_LENGTH),
        documentsUrl: rules.optionalUrl(),
      }),
    [rules],
  );

  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    // A new application after one that was not accepted starts from what was written before.
    defaultValues: {
      fullName: previous?.fullName ?? user.fullName,
      countryCode: (CODE_PATTERN.test(requested) ? requested.toUpperCase() : null) ?? previous?.countryCode ?? preferred.code ?? '',
      city: previous?.city ?? '',
      email: previous?.email ?? user.email,
      phoneNumber: previous?.phoneNumber ?? user.phoneNumber ?? '',
      languages: previous?.languages ?? [findLanguage(i18n.language).backendCode],
      background: previous?.background ?? '',
      experience: previous?.experience ?? '',
      motivation: previous?.motivation ?? '',
      contribution: previous?.contribution ?? '',
      documentsUrl: previous?.documentsUrl ?? '',
    },
  });

  const onSubmit = handleSubmit((values) => {
    apply.mutate(
      {
        fullName: values.fullName,
        countryCode: values.countryCode,
        city: emptyToNull(values.city),
        email: values.email,
        phoneNumber: emptyToNull(values.phoneNumber),
        languages: values.languages,
        background: emptyToNull(values.background),
        experience: emptyToNull(values.experience),
        motivation: values.motivation,
        contribution: emptyToNull(values.contribution),
        documentsUrl: emptyToNull(values.documentsUrl),
      },
      { onError: (error) => applyFieldErrors(error, setError) },
    );
  });

  return (
    <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-6 rounded-3xl border border-line bg-surface p-6 shadow-card sm:p-8">
      <p className="flex items-start gap-3 rounded-xl bg-mist/70 p-4 text-base text-ink">
        <Lock aria-hidden="true" className="mt-1 size-5 shrink-0 text-primary" />
        {t('representatives.apply.privacy')}
      </p>
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label={t('common:fields.fullName')} autoComplete="name" required maxLength={FIELD_LIMITS.personName} error={errors.fullName?.message} {...register('fullName')} />
        <TextField
          label={t('representatives.apply.email')}
          type="email"
          dir="ltr"
          className="text-start"
          autoComplete="email"
          required
          maxLength={FIELD_LIMITS.email}
          error={errors.email?.message}
          {...register('email')}
        />
        <CountrySelect label={t('common:fields.country')} required emptyLabel={t('common:fields.choose')} error={errors.countryCode?.message} {...register('countryCode')} />
        <TextField label={t('common:fields.city')} autoComplete="address-level2" maxLength={FIELD_LIMITS.short} error={errors.city?.message} {...register('city')} />
        <TextField
          label={t('common:fields.phone')}
          type="tel"
          dir="ltr"
          className="text-start"
          autoComplete="tel"
          maxLength={FIELD_LIMITS.phone}
          error={errors.phoneNumber?.message}
          {...register('phoneNumber')}
        />
      </div>
      <Controller
        control={control}
        name="languages"
        render={({ field }) => (
          <LanguageChoiceField
            legend={t('representatives.apply.languages')}
            value={field.value}
            onChange={field.onChange}
            max={MAX_SPOKEN_LANGUAGES}
            error={errors.languages?.message}
          />
        )}
      />
      <TextAreaField
        label={t('representatives.apply.motivation')}
        required
        rows={5}
        maxLength={ANSWER_LENGTH}
        error={errors.motivation?.message}
        {...register('motivation')}
      />
      <TextAreaField label={t('representatives.apply.background')} rows={4} maxLength={ANSWER_LENGTH} error={errors.background?.message} {...register('background')} />
      <TextAreaField label={t('representatives.apply.experience')} rows={4} maxLength={ANSWER_LENGTH} error={errors.experience?.message} {...register('experience')} />
      <TextAreaField label={t('representatives.apply.contribution')} rows={4} maxLength={ANSWER_LENGTH} error={errors.contribution?.message} {...register('contribution')} />
      <TextField
        label={t('representatives.apply.documents')}
        type="url"
        dir="ltr"
        placeholder="https://"
        hint={t('representatives.apply.documentsHint')}
        error={errors.documentsUrl?.message}
        {...register('documentsUrl')}
      />
      <div className="flex flex-wrap justify-end gap-3 pt-2">
        <LinkButton to="/representatives" variant="ghost">
          {t('common:actions.cancel')}
        </LinkButton>
        <Button type="submit" variant="primary" loading={apply.isPending} icon={<ShieldCheck aria-hidden="true" className="size-5" />}>
          {t('representatives.apply.send')}
        </Button>
      </div>
    </form>
  );
}

function ApplyView({ state, user }: { state: MyRepresentativeState; user: CurrentUser }) {
  const { t } = useTranslation(['directory', 'common']);
  const withdraw = useWithdrawApplication();
  const [confirming, setConfirming] = useState(false);
  const { application, representative } = state;
  const open = application !== null && (application.status === 'Pending' || application.status === 'UnderReview');

  if (representative) {
    return (
      <StatusCard status={representative.status === 'Suspended' ? 'Suspended' : 'Approved'}>
        <LinkButton to="/account/representative" variant="primary" onClick={syncSessionWithRepresentative}>
          {t('representatives.apply.openWorkspace')}
        </LinkButton>
        <LinkButton to={`/representatives/${representative.slug}`} variant="outline">
          {t('representatives.workspace.publicProfile')}
        </LinkButton>
      </StatusCard>
    );
  }

  if (application && open) {
    return (
      <>
        <StatusCard status={application.status} submittedAt={application.submittedAt}>
          <Button variant="outline" onClick={() => setConfirming(true)}>
            {t('representatives.apply.withdraw')}
          </Button>
        </StatusCard>
        <ApplicationSummary application={application} />
        <ConfirmDialog
          open={confirming}
          title={t('common:confirm.actionTitle')}
          body={t('representatives.apply.withdrawConfirm')}
          confirmLabel={t('representatives.apply.withdraw')}
          loading={withdraw.isPending}
          onCancel={() => setConfirming(false)}
          onConfirm={() => withdraw.mutate(undefined, { onSettled: () => setConfirming(false) })}
        />
      </>
    );
  }

  return (
    <>
      {application && (application.status === 'Rejected' || application.status === 'Suspended') ? (
        <StatusCard status={application.status} submittedAt={application.submittedAt} />
      ) : null}
      {state.canApply ? <ApplicationForm user={user} previous={application?.status === 'Rejected' ? application : null} /> : null}
    </>
  );
}

/** Where a member asks to represent the platform in a country, and follows what became of the request. */
export function ApplyRepresentativePage() {
  const { t } = useTranslation(['directory', 'navigation']);
  const { user } = useSession();
  const mine = useMyRepresentative();

  return (
    <>
      <Seo title={t('representatives.apply.title')} noIndex />
      <PageHero
        title={t('representatives.apply.title')}
        subtitle={t('representatives.apply.subtitle')}
        breadcrumbs={[
          { label: t('navigation:main.home'), to: '/' },
          { label: t('navigation:main.representatives'), to: '/representatives' },
          { label: t('representatives.applyCta') },
        ]}
      />
      <div className="container-page flex max-w-3xl flex-col gap-6 py-10 sm:py-14">
        <QueryState query={mine}>{(state) => (user ? <ApplyView state={state} user={user} /> : null)}</QueryState>
      </div>
    </>
  );
}
