import { ScanEye } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { languageAttributes } from '@/i18n/languages';
import { AdminPage, AdminToolbar } from '@/shared/components/admin/AdminPage';
import { RowActions } from '@/shared/components/admin/RowActions';
import { TranslationBadges } from '@/shared/components/admin/TranslationBadges';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { useListParams } from '@/shared/hooks/useListParams';
import { Badge, CheckboxField, DataTable, ErrorState, FilterSelect, Pagination, SearchInput } from '@/shared/ui';
import type { Column } from '@/shared/ui';

import { QUESTION_STATUS_TONES, useAdminQuestions } from '../hooks/useAdminQuestions';
import { useQuestionCategories } from '../hooks/useQuestions';
import { QUESTION_STATUSES } from '../types/question.types';
import type { AdminQuestion, QuestionStatus } from '../types/question.types';

const FILTER_KEYS = ['q', 'status', 'category', 'mine'] as const;

function isStatus(value: string): value is QuestionStatus {
  return (QUESTION_STATUSES as readonly string[]).includes(value);
}

export function AdminQuestionsPage() {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const { filters, page, hasFilters, setFilter, setPage } = useListParams(FILTER_KEYS);
  const categories = useQuestionCategories();
  const questions = useAdminQuestions({
    search: filters.q || undefined,
    status: isStatus(filters.status) ? filters.status : undefined,
    categoryId: filters.category || undefined,
    assignedToMe: filters.mine === 'true' ? true : undefined,
    page,
    pageSize: 20,
  });

  const columns: Column<AdminQuestion>[] = [
    {
      key: 'subject',
      header: t('questions.subject'),
      primary: true,
      cell: (row) => (
        <Link to={`/admin/questions/${row.id}`} {...languageAttributes(row.languageCode)} className="font-bold text-primary hover:underline">
          {row.subject}
        </Link>
      ),
    },
    { key: 'asker', header: t('questions.askedBy'), cell: (row) => <span dir="auto">{row.askedByFullName}</span> },
    { key: 'category', header: t('common:fields.category'), cell: (row) => <span dir="auto">{row.categoryName ?? t('common:fields.none')}</span> },
    {
      key: 'status',
      header: t('common:fields.status'),
      cell: (row) => <Badge tone={QUESTION_STATUS_TONES[row.status]}>{t(`common:enums.questionStatus.${row.status}`)}</Badge>,
    },
    {
      key: 'language',
      header: t('common:fields.language'),
      cell: (row) => <TranslationBadges codes={row.translationLanguages} source={row.languageCode} />,
    },
    { key: 'assigned', header: t('questions.assignedTo'), cell: (row) => <span dir="auto">{row.assignedToFullName ?? t('questions.unassigned')}</span> },
    { key: 'createdAt', header: t('common:fields.createdAt'), cell: (row) => format.date(row.createdAt) },
  ];

  return (
    <AdminPage title={t('nav.questions')} description={t('questions.subtitle')}>
      <AdminToolbar>
        <SearchInput value={filters.q} onSearch={(value) => setFilter('q', value)} label={t('questions.searchLabel')} className="lg:max-w-sm" />
        <FilterSelect
          label={t('common:fields.status')}
          value={filters.status}
          onValueChange={(value) => setFilter('status', value)}
          allLabel={t('common:fields.all')}
          options={QUESTION_STATUSES.map((value) => ({ value, label: t(`common:enums.questionStatus.${value}`) }))}
        />
        <FilterSelect
          label={t('common:fields.category')}
          value={filters.category}
          onValueChange={(value) => setFilter('category', value)}
          allLabel={t('common:fields.all')}
          options={(categories.data ?? []).map((category) => ({ value: category.id, label: category.name }))}
        />
        <CheckboxField
          label={t('questions.assignedToMe')}
          checked={filters.mine === 'true'}
          onChange={(event) => setFilter('mine', event.target.checked ? 'true' : '')}
          className="border-0 bg-transparent p-0 pb-2.5"
        />
      </AdminToolbar>
      {questions.isError ? (
        <ErrorState error={questions.error} onRetry={() => void questions.refetch()} />
      ) : (
        <>
          <DataTable
            caption={t('nav.questions')}
            columns={columns}
            rows={questions.data?.items}
            rowKey={(row) => row.id}
            loading={questions.isPending}
            emptyTitle={hasFilters ? t('common:state.emptyFiltered') : t('questions.empty')}
            actions={(row) => (
              <RowActions actions={[{ key: 'open', label: t('common:actions.open'), icon: <ScanEye aria-hidden="true" className="size-5" />, to: `/admin/questions/${row.id}` }]} />
            )}
          />
          {questions.data ? (
            <Pagination page={questions.data.page} totalPages={questions.data.totalPages} totalCount={questions.data.totalCount} onPageChange={setPage} />
          ) : null}
        </>
      )}
    </AdminPage>
  );
}
