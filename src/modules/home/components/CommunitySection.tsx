import { CalendarDays, CircleHelp, MessageCirclePlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { ContentCard } from '@/modules/content/components/ContentCard';
import { useContentList } from '@/modules/content/hooks/useContent';
import { QuestionGrid } from '@/modules/questions/components/QuestionCard';
import { usePublishedQuestions } from '@/modules/questions/hooks/useQuestions';
import { RailImages } from '@/shared/components/SmartImage';
import { LinkButton } from '@/shared/ui/Button';
import { Rail, RailSkeleton } from '@/shared/ui/Rail';
import { SectionHeading } from '@/shared/ui/SectionHeading';
import { CardGridSkeleton } from '@/shared/ui/States';

/** How many of the latest events the home page lists; the events page has them all. */
const EVENT_COUNT = 8;

function EventsBlock() {
  const { t } = useTranslation('home');
  const events = useContentList({ type: 'Event', sort: 'Latest', pageSize: EVENT_COUNT });

  if (events.isError) {
    return null;
  }

  return (
    <RailImages rail>
      <Rail
        tone="light"
        title={t('events.title')}
        icon={<CalendarDays aria-hidden="true" className="size-8" />}
        moreUrl="/events"
        items={events.data?.items ?? []}
        itemKey={(item) => item.id}
        empty={
          events.isPending ? (
            <RailSkeleton tone="light" bare count={4} />
          ) : (
            <p className="rounded-2xl border border-dashed border-primary/25 bg-surface/60 px-5 py-4 text-lg text-ink-muted">{t('events.empty')}</p>
          )
        }
      >
        {(item) => <ContentCard item={item} />}
      </Rail>
    </RailImages>
  );
}

function QuestionsBlock() {
  const { t } = useTranslation(['home', 'questions', 'common']);
  const questions = usePublishedQuestions({ pageSize: 3 });

  return (
    <div className="flex flex-col gap-6">
      <SectionHeading
        icon={<CircleHelp aria-hidden="true" className="size-8" />}
        title={t('questions.title')}
        subtitle={t('questions.subtitle')}
        action={{ label: t('common:actions.viewAll'), to: '/questions' }}
      />
      {questions.isPending ? (
        <CardGridSkeleton count={3} className="xl:grid-cols-3" />
      ) : questions.isSuccess && questions.data.items.length > 0 ? (
        <QuestionGrid questions={questions.data.items} rail />
      ) : (
        <p className="rounded-2xl border border-dashed border-primary/25 bg-surface/60 px-5 py-4 text-lg text-ink-muted">{t('questions.empty')}</p>
      )}
      <div>
        <LinkButton to="/questions/ask" variant="primary" size="lg" icon={<MessageCirclePlus aria-hidden="true" className="size-5" />}>
          {t('questions:ask')}
        </LinkButton>
      </div>
    </div>
  );
}

export function CommunitySection() {
  return (
    <section className="bg-mist/60 py-12 sm:py-16">
      <div className="container-page flex flex-col gap-14">
        <EventsBlock />
        <QuestionsBlock />
      </div>
    </section>
  );
}
