import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { endsAfterStart, ScheduleFields } from '@/modules/home/components/ScheduleFields';
import { AdminCard, AdminPage } from '@/shared/components/admin/AdminPage';
import { FormSection } from '@/shared/components/admin/FormSection';
import { TranslationsField } from '@/shared/components/admin/TranslationsEditor';
import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useTranslationFields } from '@/shared/hooks/useTranslationFields';
import { useValidationMessages, useValidationRules } from '@/shared/hooks/useValidationRules';
import { Badge, Button, CheckboxField, ErrorState, Spinner, TextAreaField } from '@/shared/ui';
import type { BadgeTone } from '@/shared/ui/Badge';
import { fromDateInputValue, toDateInputValue } from '@/shared/utils/format';
import { toTranslationFormValues, toTranslationPayload, translationsSchema } from '@/shared/utils/translations';
import { FIELD_LIMITS } from '@/shared/utils/validation';

import { AnnouncementLine } from '../components/AnnouncementBar';
import { useAdminAnnouncement, useSaveAnnouncement } from '../hooks/useAnnouncement';
import type { AdminAnnouncement } from '../types/announcement.types';

type State = 'shown' | 'scheduled' | 'expired' | 'off';

const STATE_TONES: Readonly<Record<State, BadgeTone>> = { shown: 'green', scheduled: 'gold', expired: 'neutral', off: 'neutral' };

function stateOf(announcement: AdminAnnouncement): State {
  if (!announcement.isActive) {
    return 'off';
  }

  if (announcement.isShownNow) {
    return 'shown';
  }

  return announcement.endsAt && new Date(announcement.endsAt).getTime() <= Date.now() ? 'expired' : 'scheduled';
}

function AnnouncementForm({ announcement, canManage }: { announcement: AdminAnnouncement; canManage: boolean }) {
  const { t } = useTranslation(['admin', 'common']);
  const rules = useValidationRules();
  const messages = useValidationMessages();
  const translationFields = useTranslationFields().announcement;
  const applyFieldErrors = useServerFieldErrors();
  const save = useSaveAnnouncement();
  const state = stateOf(announcement);

  const schema = useMemo(
    () =>
      z
        .object({
          textAr: rules.requiredText(FIELD_LIMITS.announcement),
          translations: translationsSchema(translationFields, messages),
          showBadge: z.boolean(),
          showFeedback: z.boolean(),
          isDismissible: z.boolean(),
          isActive: z.boolean(),
          showAgain: z.boolean(),
          startsAt: z.string(),
          endsAt: z.string(),
        })
        .refine((values) => endsAfterStart(values.startsAt, values.endsAt), { path: ['endsAt'], message: t('common:validation.endBeforeStart') }),
    [rules, messages, translationFields, t],
  );

  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    setError,
    reset,
    control,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      textAr: announcement.textAr,
      translations: toTranslationFormValues(announcement.translations, ['text'], 'ar'),
      showBadge: announcement.showBadge,
      showFeedback: announcement.showFeedback,
      isDismissible: announcement.isDismissible,
      isActive: announcement.isActive,
      showAgain: false,
      startsAt: toDateInputValue(announcement.startsAt),
      endsAt: toDateInputValue(announcement.endsAt),
    },
  });

  const [textAr, showBadge, showFeedback, isDismissible] = useWatch({ control, name: ['textAr', 'showBadge', 'showFeedback', 'isDismissible'] });

  const onSubmit = handleSubmit((values) => {
    save.mutate(
      {
        textAr: values.textAr.trim(),
        showBadge: values.showBadge,
        showFeedback: values.showFeedback,
        isDismissible: values.isDismissible,
        isActive: values.isActive,
        showAgain: values.showAgain,
        startsAt: fromDateInputValue(values.startsAt),
        endsAt: fromDateInputValue(values.endsAt),
        translations: toTranslationPayload(values.translations, ['text']),
      },
      {
        onSuccess: (stored) =>
          reset({
            textAr: stored.textAr,
            translations: toTranslationFormValues(stored.translations, ['text'], 'ar'),
            showBadge: stored.showBadge,
            showFeedback: stored.showFeedback,
            isDismissible: stored.isDismissible,
            isActive: stored.isActive,
            showAgain: false,
            startsAt: toDateInputValue(stored.startsAt),
            endsAt: toDateInputValue(stored.endsAt),
          }),
        onError: (error) => applyFieldErrors(error, setError),
      },
    );
  });

  return (
    <>
      <AdminCard title={t('announcement.preview')} action={<Badge tone={STATE_TONES[state]}>{t(`home.state.${state}`)}</Badge>}>
        {/* The preview shows what is typed, in Arabic as it is written here; its buttons do nothing. */}
        <div dir="rtl" lang="ar" className="overflow-hidden rounded-xl">
          <AnnouncementLine text={textAr} showBadge={showBadge} showFeedback={showFeedback} isDismissible={isDismissible} />
        </div>
      </AdminCard>

      <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-6">
        <fieldset disabled={!canManage} className="flex min-w-0 flex-col gap-6">
          <FormSection title={t('announcement.textTitle')}>
            <TextAreaField
              label={t('announcement.text')}
              required
              rows={2}
              dir="rtl"
              lang="ar"
              maxLength={FIELD_LIMITS.announcement}
              hint={t('announcement.textHint')}
              error={errors.textAr?.message}
              containerClassName="sm:col-span-2"
              {...register('textAr')}
            />
          </FormSection>

          <TranslationsField control={control} name="translations" fields={translationFields} sourceLanguageCode="ar" source={{ text: textAr }} />

          <FormSection title={t('announcement.appearance')}>
            <CheckboxField label={t('announcement.showBadge')} className="sm:col-span-2" {...register('showBadge')} />
            <CheckboxField label={t('announcement.showFeedback')} className="sm:col-span-2" {...register('showFeedback')} />
            <CheckboxField label={t('announcement.dismissible')} description={t('announcement.dismissibleHint')} className="sm:col-span-2" {...register('isDismissible')} />
          </FormSection>

          <FormSection title={t('home.schedule.title')}>
            <ScheduleFields startsAt={register('startsAt')} endsAt={register('endsAt')} errors={errors} />
            <CheckboxField label={t('announcement.active')} description={t('announcement.activeHint')} className="sm:col-span-2" {...register('isActive')} />
            <CheckboxField label={t('announcement.showAgain')} description={t('announcement.showAgainHint')} className="sm:col-span-2" {...register('showAgain')} />
          </FormSection>
        </fieldset>

        {canManage ? (
          <div>
            <Button type="submit" variant="primary" loading={save.isPending} disabled={!isDirty}>
              {t('common:actions.save')}
            </Button>
          </div>
        ) : null}
      </form>
    </>
  );
}

/** The line above the main menu of the site: its text in every language, what it shows and when. */
export function AdminAnnouncementPage() {
  const { t } = useTranslation('admin');
  const permissions = usePermissions();
  const announcement = useAdminAnnouncement();

  return (
    <AdminPage title={t('nav.announcement')} description={t('announcement.subtitle')}>
      {announcement.isError ? (
        <ErrorState error={announcement.error} onRetry={() => void announcement.refetch()} />
      ) : announcement.isPending ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : (
        <AnnouncementForm announcement={announcement.data} canManage={permissions.has(PERMISSIONS.settingsManage)} />
      )}
    </AdminPage>
  );
}
