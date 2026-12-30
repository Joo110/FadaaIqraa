import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { PERMISSIONS } from '@/modules/authentication';
import { createApiMock, fail, finishApiMock, ok, paged, renderApp, signInAs, users } from '@/test/harness';

import type { AdminCourse, AdminCourseSummary, LessonOutline } from './types/course.types';

const COURSE_ID = 'course-1';

function lesson(overrides: Partial<LessonOutline>): LessonOutline {
  return {
    id: 'lesson-1',
    title: 'مخارج الحروف',
    summary: null,
    type: 'Video',
    durationMinutes: 20,
    scheduledAt: null,
    isFreePreview: false,
    isPublished: true,
    displayOrder: 1,
    ...overrides,
  };
}

function courseDetails(lessons: LessonOutline[]): AdminCourse {
  return {
    id: COURSE_ID,
    slug: 'tajweed-basics',
    title: 'أساسيات التجويد',
    summary: null,
    description: null,
    thumbnailUrl: null,
    instructorName: null,
    level: 'Beginner',
    status: 'Published',
    academyId: 'academy-1',
    academyName: 'أكاديمية القرآن الكريم',
    academyNameAr: 'أكاديمية القرآن الكريم',
    languageId: 'lang-ar',
    languageCode: 'ar',
    isFeatured: false,
    displayOrder: 1,
    enrollmentCount: 3,
    publishedAt: '2026-02-01T00:00:00Z',
    createdAt: '2026-01-15T00:00:00Z',
    updatedAt: null,
    modules: [{ id: 'module-1', title: 'الوحدة الأولى', description: null, displayOrder: 1, lessons }],
    translationLanguages: [],
    translations: [],
  };
}

const courseSummary: AdminCourseSummary = {
  id: COURSE_ID,
  slug: 'tajweed-basics',
  title: 'أساسيات التجويد',
  level: 'Beginner',
  status: 'Published',
  academyId: 'academy-1',
  academyName: 'أكاديمية القرآن الكريم',
  academyNameAr: 'أكاديمية القرآن الكريم',
  languageCode: 'ar',
  isFeatured: false,
  displayOrder: 1,
  moduleCount: 1,
  lessonCount: 2,
  enrollmentCount: 3,
  publishedAt: '2026-02-01T00:00:00Z',
  createdAt: '2026-01-15T00:00:00Z',
  translationLanguages: [],
};

interface LessonBackend {
  lessons: LessonOutline[];
}

function mockCourses(mock: MockAdapter): LessonBackend {
  const backend: LessonBackend = {
    lessons: [lesson({}), lesson({ id: 'lesson-2', title: 'أحكام النون الساكنة', type: 'Text', isPublished: false, displayOrder: 2 })],
  };

  mock.onGet('/admin/academies').reply(200, ok([]));
  mock.onGet('/academies').reply(200, ok([]));
  mock.onGet('/admin/courses').reply(200, ok(paged([courseSummary])));
  mock.onGet(`/admin/courses/${COURSE_ID}`).reply(() => [200, ok(courseDetails(backend.lessons))]);
  mock.onPost(/^\/admin\/lessons\/([\w-]+)\/(publish|unpublish)$/).reply((config) => {
    const [, id, action] = /^\/admin\/lessons\/([\w-]+)\/(publish|unpublish)$/.exec(config.url ?? '') ?? [];
    const target = backend.lessons.find((entry) => entry.id === id);

    if (!target) {
      return [404, fail('not_found', 'Lesson was not found.')];
    }

    target.isPublished = action === 'publish';

    return [200, ok({ ...target, moduleId: 'module-1', moduleTitle: 'الوحدة الأولى', courseId: COURSE_ID, courseSlug: 'tajweed-basics', courseTitle: 'أساسيات التجويد' })];
  });

  return backend;
}

function lessonRow(title: string): HTMLElement {
  const row = screen.getByText(title).closest('li');

  if (!row) {
    throw new Error(`No lesson row for ${title}`);
  }

  return row;
}

describe('lesson management', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
  });

  afterEach(() => {
    mock.restore();
  });

  it('offers the lessons section in the dashboard sidebar', async () => {
    signInAs(mock, users.superAdmin);
    mockCourses(mock);
    finishApiMock(mock);
    renderApp('/admin/lessons');

    const sidebar = await screen.findByRole('navigation', { name: 'أقسام لوحة التحكم' });
    expect(within(sidebar).getByRole('link', { name: 'الدروس' })).toHaveAttribute('href', '/admin/lessons');
    expect(within(sidebar).getByRole('link', { name: 'الدروس' })).toHaveAttribute('aria-current', 'page');
    expect(await screen.findByRole('heading', { level: 1, name: 'الدروس' })).toBeInTheDocument();
  });

  it('lists the courses from the API and opens the lessons of the chosen course', async () => {
    signInAs(mock, users.superAdmin);
    mockCourses(mock);
    finishApiMock(mock);
    const { user, router } = renderApp('/admin/lessons');

    const table = await screen.findByRole('table');
    expect(await within(table).findByRole('link', { name: 'أساسيات التجويد' })).toHaveAttribute('href', `/admin/lessons?course=${COURSE_ID}`);
    expect(within(table).getByRole('columnheader', { name: 'عدد الوحدات' })).toBeInTheDocument();

    await user.click(within(table).getByRole('link', { name: 'إدارة الدروس' }));

    expect(await screen.findByRole('heading', { level: 3, name: 'الوحدة الأولى' })).toBeInTheDocument();
    expect(router.state.location.search).toBe(`?course=${COURSE_ID}`);
    expect(mock.history.get.some((entry) => entry.url === `/admin/courses/${COURSE_ID}`)).toBe(true);
    expect(within(lessonRow('مخارج الحروف')).getByText('منشور')).toBeInTheDocument();
    expect(within(lessonRow('أحكام النون الساكنة')).getByText('مسودة')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'صفحة الدورة' })).toHaveAttribute('href', `/admin/courses/${COURSE_ID}`);
    expect(screen.getByRole('link', { name: 'اختيار دورة أخرى' })).toHaveAttribute('href', '/admin/lessons');
  });

  it('publishes a lesson through the lessons API and shows the saved state', async () => {
    signInAs(mock, users.superAdmin);
    mockCourses(mock);
    finishApiMock(mock);
    const { user } = renderApp(`/admin/lessons?course=${COURSE_ID}`);

    await screen.findByRole('heading', { level: 3, name: 'الوحدة الأولى' });
    await user.click(within(lessonRow('أحكام النون الساكنة')).getByRole('button', { name: 'نشر' }));

    await waitFor(() => expect(mock.history.post.map((entry) => entry.url)).toContain('/admin/lessons/lesson-2/publish'));
    expect(await within(lessonRow('أحكام النون الساكنة')).findByText('منشور')).toBeInTheDocument();
    expect(await screen.findByText('تم تنفيذ العملية بنجاح')).toBeInTheDocument();
  });

  it('shows the lessons without editing actions to a user who may only view courses', async () => {
    signInAs(mock, { ...users.stationViewer, permissions: [PERMISSIONS.coursesView] });
    mockCourses(mock);
    finishApiMock(mock);
    renderApp(`/admin/lessons?course=${COURSE_ID}`);

    await screen.findByRole('heading', { level: 3, name: 'الوحدة الأولى' });

    expect(screen.getByText('أحكام النون الساكنة')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'إضافة درس' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'إضافة وحدة' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'نشر' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'تعديل الدرس' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'حذف' })).not.toBeInTheDocument();
  });

  it('keeps the lessons section away from users without the course permission', async () => {
    signInAs(mock, users.stationViewer);
    mockCourses(mock);
    finishApiMock(mock);
    renderApp('/admin/lessons');

    expect(await screen.findByRole('heading', { level: 1, name: 'الدخول غير مصرّح' })).toBeInTheDocument();
    expect(mock.history.get.some((entry) => entry.url === '/admin/courses')).toBe(false);
  });

  it('reports a course that the server does not know instead of showing an empty editor', async () => {
    signInAs(mock, users.superAdmin);
    mockCourses(mock);
    finishApiMock(mock);
    renderApp('/admin/lessons?course=missing-course');

    expect(await screen.findByRole('link', { name: 'اختيار دورة أخرى' })).toHaveAttribute('href', '/admin/lessons');
    await waitFor(() => expect(mock.history.get.some((entry) => entry.url === '/admin/courses/missing-course')).toBe(true));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2, name: 'الوحدات والدروس' })).not.toBeInTheDocument();
  });
});
