import { Ban, ChevronRight, CircleCheck, ExternalLink, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';

import { languageAttributes } from '@/i18n/languages';
import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { AdminCard, AdminPage, DetailList } from '@/shared/components/admin/AdminPage';
import { FormNotice } from '@/shared/components/admin/FormSection';
import { TranslationBadges } from '@/shared/components/admin/TranslationBadges';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Badge, Button, ErrorState, LinkButton, PageLoader } from '@/shared/ui';

import { AnswerPanel, AssignmentPanel, ClassificationPanel, RejectDialog } from '../components/QuestionPanels';
import { QuestionTranslationsPanel } from '../components/QuestionTranslationsPanel';
import { QUESTION_STATUS_TONES, useAdminQuestion, useQuestionPublication } from '../hooks/useAdminQuestions';
import type { AdminQuestion } from '../types/question.types';

function BackLink() {
  const { t } = useTranslation('admin');

  return (
    <LinkButton to="/admin/questions" variant="outline" icon={<ChevronRight aria-hidden="true" className="size-4 ltr:rotate-180" />}>
      {t('questions.backToList')}
    </LinkButton>
  );
}

function QuestionView({ question }: { question: AdminQuestion }) {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const permissions = usePermissions();
  const publication = useQuestionPublication(question.id);
  const [rejecting, setRejecting] = useState(false);
  const canManage = permissions.has(PERMISSIONS.questionsManage);
  const canAnswer = permissions.has(PERMISSIONS.questionsAnswer);
  const canPublish = permissions.has(PERMISSIONS.questionsPublish);
  const isClosed = question.status === 'Published' || question.status === 'Rejected';
  const missing = t('common:state.notProvided');

  return (
    <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
      <div className="flex min-w-0 flex-col gap-6">
        <AdminCard>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h2 {...languageAttributes(question.languageCode)} className="text-2xl font-bold leading-10 text-primary">
              {question.subject}
            </h2>
            <Badge tone={QUESTION_STATUS_TONES[question.status]}>{t(`common:enums.questionStatus.${question.status}`)}</Badge>
          </div>
          <p {...languageAttributes(question.languageCode)} className="prose-reading">
            {question.body}
          </p>
          <DetailList
            items={[
              { label: t('questions.askedBy'), value: <span dir="auto">{question.askedByFullName}</span> },
              { label: t('common:fields.email'), value: <span dir="ltr">{question.askedByEmail}</span> },
              { label: t('common:fields.createdAt'), value: format.dateTime(question.createdAt) },
              { label: t('common:fields.category'), value: question.categoryName ?? t('common:fields.none') },
              {
                label: t('common:fields.language'),
                value: <TranslationBadges codes={question.translationLanguages} source={question.languageCode} />,
              },
              { label: t('questions.assignedTo'), value: question.assignedToFullName ?? t('questions.unassigned') },
            ]}
          />
        </AdminCard>

        {question.status === 'Rejected' ? (
          <AdminCard title={t('questions.rejectReason')}>
            <p dir="auto" className="rounded-xl border border-danger/30 bg-danger-soft p-4 text-base text-ink">
              {question.rejectionReason ?? missing}
            </p>
          </AdminCard>
        ) : null}

        {canAnswer && question.status !== 'Rejected' ? (
          <AnswerPanel key={question.answer?.revisedAt ?? question.answer?.answeredAt ?? 'new'} question={question} />
        ) : question.answer ? (
          <AdminCard title={t('questions.answerBody')}>
            <p {...languageAttributes(question.languageCode)} className="prose-reading">
              {question.answer.body}
            </p>
            {question.answer.references ? (
              <p dir="auto" className="whitespace-pre-line border-t border-line pt-3 text-base text-ink-muted">
                {question.answer.references}
              </p>
            ) : null}
          </AdminCard>
        ) : null}

        {canAnswer && question.status !== 'Rejected' ? (
          <QuestionTranslationsPanel key={`translations:${question.languageCode}:${question.answer ? 'answered' : 'open'}`} question={question} />
        ) : null}
      </div>

      <div className="flex min-w-0 flex-col gap-6">
        <AdminCard title={t('questions.publication')}>
          {question.answer ? (
            <DetailList
              items={[
                { label: t('questions.answeredBy'), value: question.answeredByFullName ?? missing },
                { label: t('questions.answeredAt'), value: format.dateTime(question.answer.answeredAt) },
                { label: t('questions.revisedAt'), value: question.answer.revisedAt ? format.dateTime(question.answer.revisedAt) : missing },
                { label: t('common:fields.publishedAt'), value: question.publishedAt ? format.dateTime(question.publishedAt) : missing },
              ]}
            />
          ) : (
            <FormNotice tone="info">{t('questions.noAnswerYet')}</FormNotice>
          )}
          <div className="flex flex-wrap gap-2 border-t border-line pt-4">
            {canPublish && question.status === 'Answered' ? (
              <Button variant="primary" size="sm" icon={<CircleCheck aria-hidden="true" className="size-4" />} loading={publication.isPending} onClick={() => publication.mutate(true)}>
                {t('questions.publish')}
              </Button>
            ) : null}
            {canPublish && question.status === 'Published' ? (
              <Button
                variant="outline"
                size="sm"
                icon={<Undo2 aria-hidden="true" className="size-4 rtl:-scale-x-100" />}
                loading={publication.isPending}
                onClick={() => publication.mutate(false)}
              >
                {t('common:actions.unpublish')}
              </Button>
            ) : null}
            {question.status === 'Published' ? (
              <LinkButton to={`/questions/${question.id}`} size="sm" variant="ghost" icon={<ExternalLink aria-hidden="true" className="size-4 rtl:-scale-x-100" />}>
                {t('content.publicPage')}
              </LinkButton>
            ) : null}
            {canManage && !isClosed ? (
              <Button
                variant="ghost"
                size="sm"
                className="text-danger hover:bg-danger-soft"
                icon={<Ban aria-hidden="true" className="size-4" />}
                onClick={() => setRejecting(true)}
              >
                {t('questions.reject')}
              </Button>
            ) : null}
          </div>
        </AdminCard>

        {canManage ? <ClassificationPanel key={`${question.categoryId ?? ''}:${question.languageCode}`} question={question} /> : null}
        {canManage && !isClosed ? <AssignmentPanel key={question.assignedToUserId ?? 'none'} question={question} /> : null}
      </div>

      {rejecting ? <RejectDialog question={question} onClose={() => setRejecting(false)} /> : null}
    </div>
  );
}

export function AdminQuestionPage() {
  const { t } = useTranslation('admin');
  const { id } = useParams();
  const question = useAdminQuestion(id);

  if (question.isPending) {
    return <PageLoader />;
  }

  return (
    <AdminPage title={t('questions.detailTitle')} actions={<BackLink />}>
      {question.isError ? <ErrorState error={question.error} onRetry={() => void question.refetch()} /> : <QuestionView question={question.data} />}
    </AdminPage>
  );
}
