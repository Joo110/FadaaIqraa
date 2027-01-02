import { SlidersHorizontal, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { ContentCard } from '@/modules/content/components/ContentCard';
import { usePreferredCountryCode } from '@/modules/countries/hooks/usePreferredCountry';
import { PageHero } from '@/shared/components/PageHero';
import { QueryState } from '@/shared/components/QueryState';
import { Seo } from '@/shared/components/Seo';
import { EmptyState, LinkButton } from '@/shared/ui';
import { cardItemClasses, cardListClasses } from '@/shared/ui/cardList';

import { ReasonCaption } from '../components/ReasonCaption';
import { useRecommendations } from '../hooks/useMember';

/** The most the API recommends in one answer. */
const RECOMMENDED_ON_PAGE = 40;

/** What the rules recommend to the member, each item with the rule that chose it and the way to change the rules. */
export function RecommendationsPage() {
  const { t } = useTranslation(['member', 'navigation', 'common']);
  const country = usePreferredCountryCode();
  const recommended = useRecommendations(RECOMMENDED_ON_PAGE, country);

  return (
    <>
      <Seo title={t('recommendations.title')} noIndex />
      <PageHero
        title={t('recommendations.title')}
        subtitle={t('recommendations.subtitle')}
        breadcrumbs={[
          { label: t('navigation:account.profile'), to: '/account' },
          { label: t('library.title'), to: '/account/library' },
          { label: t('recommendations.title') },
        ]}
        actions={
          <LinkButton to="/account/preferences" variant="outlineLight" icon={<SlidersHorizontal aria-hidden="true" className="size-5" />}>
            {t('recommendations.manage')}
          </LinkButton>
        }
      />
      <div className="container-page py-10 sm:py-14">
        <QueryState
          query={recommended}
          isEmpty={(data) => data.length === 0}
          empty={
            <EmptyState
              icon={<Sparkles aria-hidden="true" className="size-10" />}
              title={t('recommendations.empty')}
              description={t('recommendations.emptyHint')}
              action={
                <LinkButton to="/discover" variant="primary">
                  {t('common:library.browse')}
                </LinkButton>
              }
            />
          }
        >
          {(data) => (
            <ul className={cardListClasses({ rail: false })}>
              {data.map((item) => (
                <li key={item.content.id} className={cardItemClasses({ rail: false })}>
                  <div className="flex h-full flex-col gap-2">
                    <div className="min-h-0 flex-1">
                      <ContentCard item={item.content} />
                    </div>
                    <ReasonCaption reason={item.reason} subject={item.subject} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </QueryState>
      </div>
    </>
  );
}
