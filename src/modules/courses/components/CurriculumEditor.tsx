import { CircleCheck, CircleOff, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { languageAttributes } from '@/i18n/languages';
import { AdminCard } from '@/shared/components/admin/AdminPage';
import { RowActions } from '@/shared/components/admin/RowActions';
import { TranslationBadges } from '@/shared/components/admin/TranslationBadges';
import { Badge, Button, ConfirmDialog, EmptyState } from '@/shared/ui';
import { translatedLanguageCodes } from '@/shared/utils/translations';

import { lessonTypeIcon } from '../constants/lessonIcons';
import { useDeleteLesson, useDeleteModule, useLessonPublication } from '../hooks/useAdminCourses';
import type { AdminCourse, CourseModule, LessonOutline } from '../types/course.types';

import { LessonDialog } from './LessonDialog';
import { ModuleDialog } from './ModuleDialog';

type DialogState =
  | { kind: 'module'; module: CourseModule | null }
  | { kind: 'lesson'; module: CourseModule; lessonId: string | null }
  | { kind: 'deleteModule'; module: CourseModule }
  | { kind: 'deleteLesson'; lesson: LessonOutline }
  | null;

export interface CurriculumEditorProps {
  course: AdminCourse;
  canManage: boolean;
  canPublish: boolean;
}

function nextOrder(values: number[]): number {
  return Math.max(0, ...values) + 1;
}

export function CurriculumEditor({ course, canManage, canPublish }: CurriculumEditorProps) {
  const { t } = useTranslation(['admin', 'common']);
  const [dialog, setDialog] = useState<DialogState>(null);
  const publication = useLessonPublication();
  const deleteModule = useDeleteModule(course.id);
  const deleteLesson = useDeleteLesson();

  return (
    <AdminCard
      title={t('courses.curriculumTitle')}
      action={
        canManage ? (
          <Button variant="outline" size="sm" icon={<Plus aria-hidden="true" className="size-4" />} onClick={() => setDialog({ kind: 'module', module: null })}>
            {t('courses.addModule')}
          </Button>
        ) : null
      }
    >
      {course.modules.length === 0 ? (
        <EmptyState title={t('courses.noModules')} description={t('courses.noModulesHint')} />
      ) : (
        <ol className="flex flex-col gap-4">
          {course.modules.map((module) => (
            <li key={module.id} className="overflow-hidden rounded-2xl border border-line">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-mist/60 px-4 py-3">
                <div className="flex min-w-0 flex-col">
                  <h3 {...languageAttributes(course.languageCode)} className="text-lg font-bold text-primary">
                    {module.title}
                  </h3>
                  {module.description ? (
                    <p {...languageAttributes(course.languageCode)} className="text-sm text-ink-muted">
                      {module.description}
                    </p>
                  ) : null}
                  {module.translations?.length ? <TranslationBadges codes={translatedLanguageCodes(module.translations)} className="mt-1" /> : null}
                </div>
                {canManage ? (
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<Plus aria-hidden="true" className="size-4" />}
                      onClick={() => setDialog({ kind: 'lesson', module, lessonId: null })}
                    >
                      {t('courses.addLesson')}
                    </Button>
                    <RowActions
                      actions={[
                        { key: 'edit', label: t('courses.editModule'), icon: <Pencil aria-hidden="true" className="size-5" />, onClick: () => setDialog({ kind: 'module', module }) },
                        {
                          key: 'delete',
                          label: t('common:actions.delete'),
                          icon: <Trash2 aria-hidden="true" className="size-5" />,
                          tone: 'danger',
                          onClick: () => setDialog({ kind: 'deleteModule', module }),
                        },
                      ]}
                    />
                  </div>
                ) : null}
              </div>
              {module.lessons.length === 0 ? (
                <p className="px-4 py-4 text-base text-ink-muted">{t('courses.noLessons')}</p>
              ) : (
                <ul>
                  {module.lessons.map((lesson) => {
                    const Icon = lessonTypeIcon(lesson.type);

                    return (
                      <li key={lesson.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-mist text-primary">
                            <Icon aria-hidden="true" className="size-4" />
                          </span>
                          <div className="flex min-w-0 flex-col">
                            <span {...languageAttributes(course.languageCode)} className="font-semibold text-ink">
                              {lesson.title}
                            </span>
                            <span className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
                              {t(`common:enums.lessonType.${lesson.type}`)}
                              {lesson.translationLanguages?.length ? <TranslationBadges codes={lesson.translationLanguages} /> : null}
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1">
                          {lesson.isFreePreview ? <Badge tone="gold">{t('courses.freePreview')}</Badge> : null}
                          <Badge tone={lesson.isPublished ? 'green' : 'neutral'}>
                            {lesson.isPublished ? t('common:enums.contentStatus.Published') : t('common:enums.contentStatus.Draft')}
                          </Badge>
                          <RowActions
                            actions={[
                              {
                                key: 'publication',
                                label: lesson.isPublished ? t('common:actions.unpublish') : t('common:actions.publish'),
                                icon: lesson.isPublished ? <CircleOff aria-hidden="true" className="size-5" /> : <CircleCheck aria-hidden="true" className="size-5" />,
                                hidden: !canPublish,
                                disabled: publication.isPending,
                                onClick: () => publication.mutate({ lessonId: lesson.id, published: !lesson.isPublished }),
                              },
                              {
                                key: 'edit',
                                label: t('courses.editLesson'),
                                icon: <Pencil aria-hidden="true" className="size-5" />,
                                hidden: !canManage,
                                onClick: () => setDialog({ kind: 'lesson', module, lessonId: lesson.id }),
                              },
                              {
                                key: 'delete',
                                label: t('common:actions.delete'),
                                icon: <Trash2 aria-hidden="true" className="size-5" />,
                                tone: 'danger',
                                hidden: !canManage,
                                onClick: () => setDialog({ kind: 'deleteLesson', lesson }),
                              },
                            ]}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          ))}
        </ol>
      )}

      {dialog?.kind === 'module' ? (
        <ModuleDialog
          key={dialog.module?.id ?? 'new'}
          courseId={course.id}
          languageCode={course.languageCode}
          module={dialog.module}
          nextDisplayOrder={nextOrder(course.modules.map((module) => module.displayOrder))}
          onClose={() => setDialog(null)}
        />
      ) : null}
      {dialog?.kind === 'lesson' ? (
        <LessonDialog
          key={dialog.lessonId ?? `new-${dialog.module.id}`}
          moduleId={dialog.module.id}
          languageCode={course.languageCode}
          lessonId={dialog.lessonId}
          nextDisplayOrder={nextOrder(dialog.module.lessons.map((lesson) => lesson.displayOrder))}
          onClose={() => setDialog(null)}
        />
      ) : null}
      <ConfirmDialog
        open={dialog?.kind === 'deleteModule'}
        title={t('common:confirm.deleteTitle')}
        body={dialog?.kind === 'deleteModule' ? t('courses.deleteModuleBody', { name: dialog.module.title }) : ''}
        confirmLabel={t('common:actions.delete')}
        loading={deleteModule.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          if (dialog?.kind === 'deleteModule') {
            deleteModule.mutate(dialog.module.id, { onSettled: () => setDialog(null) });
          }
        }}
      />
      <ConfirmDialog
        open={dialog?.kind === 'deleteLesson'}
        title={t('common:confirm.deleteTitle')}
        body={dialog?.kind === 'deleteLesson' ? t('common:confirm.deleteBody', { name: dialog.lesson.title }) : ''}
        confirmLabel={t('common:actions.delete')}
        loading={deleteLesson.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          if (dialog?.kind === 'deleteLesson') {
            deleteLesson.mutate(dialog.lesson.id, { onSettled: () => setDialog(null) });
          }
        }}
      />
    </AdminCard>
  );
}
