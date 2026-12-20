import { Compass, ShieldAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { LinkButton } from '@/shared/ui/Button';

import { Seo } from './Seo';

interface StatusScreenProps {
  icon: ReactNode;
  title: string;
  body: string;
}

function StatusScreen({ icon, title, body }: StatusScreenProps) {
  const { t } = useTranslation();

  return (
    <section className="container-page flex min-h-[60vh] flex-col items-center justify-center gap-5 py-16 text-center">
      <Seo title={title} noIndex />
      <span className="flex size-20 items-center justify-center rounded-full bg-mist text-primary">{icon}</span>
      <h1 className="text-3xl font-bold text-primary sm:text-4xl">{title}</h1>
      <p className="max-w-xl text-lg text-ink-muted">{body}</p>
      <LinkButton to="/" variant="primary">
        {t('actions.backHome')}
      </LinkButton>
    </section>
  );
}

export function NotFoundScreen() {
  const { t } = useTranslation();

  return <StatusScreen icon={<Compass aria-hidden="true" className="size-10" />} title={t('pages.notFoundTitle')} body={t('pages.notFoundBody')} />;
}

export function ForbiddenScreen() {
  const { t } = useTranslation();

  return <StatusScreen icon={<ShieldAlert aria-hidden="true" className="size-10" />} title={t('pages.forbiddenTitle')} body={t('pages.forbiddenBody')} />;
}
