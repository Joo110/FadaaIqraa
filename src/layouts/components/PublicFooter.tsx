import { ArrowUpRight, Globe, Mail, MapPin, Phone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import logoFull240 from '@/assets/images/logo-full-240.webp';
import logoFull416 from '@/assets/images/logo-full-416.webp';
import { usePlatformIdentity } from '@/modules/platform/hooks/usePlatform';

function FooterLink({ to, label }: { to: string; label: string }) {
  return (
    <li>
      <Link to={to} className="text-base text-on-deep-muted transition-colors hover:text-gold">
        {label}
      </Link>
    </li>
  );
}

export function PublicFooter() {
  const { t } = useTranslation(['navigation', 'common']);
  const identity = usePlatformIdentity();
  const slogan = identity.slogan || t('common:brand.slogan');
  const platformName = identity.name || t('common:brand.name');

  return (
    <footer className="relative mt-auto overflow-hidden bg-deep text-white">
      <div aria-hidden="true" className="pattern-gold absolute inset-0 opacity-15" />
      <div className="container-page relative grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div className="flex flex-col gap-4">
          <span className="flex w-36 items-center justify-center rounded-3xl bg-[#fcf4e9] p-3 ring-1 ring-gold/60">
            <img
              src={identity.logoUrl ?? logoFull240}
              srcSet={identity.logoUrl ? undefined : `${logoFull240} 240w, ${logoFull416} 416w`}
              sizes={identity.logoUrl ? undefined : '120px'}
              alt={`${t('common:brand.name')} ${t('common:brand.latinName')}`}
              width={240}
              height={283}
              loading="lazy"
              decoding="async"
              className="h-auto w-full object-contain"
            />
          </span>
          <p className="text-xl font-bold text-gold">{slogan}</p>
          <p className="max-w-md text-base text-on-deep-muted">{t('footer.about')}</p>
        </div>

        <nav aria-label={t('footer.sections')} className="flex flex-col gap-4">
          <h2 className="text-lg font-bold text-white">{t('footer.sections')}</h2>
          <ul className="flex flex-col gap-2.5">
            <FooterLink to="/stations" label={t('main.stations')} />
            <FooterLink to="/live" label={t('main.live')} />
            <FooterLink to="/watch" label={t('main.watch')} />
            <FooterLink to="/listen" label={t('main.listen')} />
            <FooterLink to="/children" label={t('main.children')} />
            <FooterLink to="/events" label={t('main.events')} />
            <FooterLink to="/countries" label={t('main.countries')} />
          </ul>
        </nav>

        <nav aria-label={t('footer.knowledge')} className="flex flex-col gap-4">
          <h2 className="text-lg font-bold text-white">{t('footer.knowledge')}</h2>
          <ul className="flex flex-col gap-2.5">
            <FooterLink to="/academies" label={t('main.academies')} />
            <FooterLink to="/learn" label={t('main.learn')} />
            <FooterLink to="/library" label={t('main.library')} />
            <FooterLink to="/questions" label={t('main.questions')} />
            <FooterLink to="/scholars" label={t('main.scholars')} />
            <FooterLink to="/representatives" label={t('main.representatives')} />
            <FooterLink to="/search" label={t('main.search')} />
          </ul>
        </nav>

        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-bold text-white">{t('footer.contact')}</h2>
          <ul className="flex flex-col gap-3 text-base text-on-deep-muted">
            {identity.address ? (
              <li className="flex items-start gap-3">
                <MapPin aria-hidden="true" className="mt-1.5 size-5 shrink-0 text-gold" />
                <span>{identity.address}</span>
              </li>
            ) : null}
            {identity.email ? (
              <li className="flex items-center gap-3">
                <Mail aria-hidden="true" className="size-5 shrink-0 text-gold" />
                <a href={`mailto:${identity.email}`} dir="ltr" className="hover:text-gold">
                  {identity.email}
                </a>
              </li>
            ) : null}
            {identity.phone ? (
              <li className="flex items-center gap-3">
                <Phone aria-hidden="true" className="size-5 shrink-0 text-gold" />
                <a href={`tel:${identity.phone.replace(/\s+/g, '')}`} dir="ltr" className="hover:text-gold">
                  {identity.phone}
                </a>
              </li>
            ) : null}
            {identity.website ? (
              <li className="flex items-center gap-3">
                <Globe aria-hidden="true" className="size-5 shrink-0 text-gold" />
                <a href={identity.website} target="_blank" rel="noopener noreferrer" dir="ltr" className="hover:text-gold">
                  {identity.website.replace(/^https?:\/\//, '')}
                </a>
              </li>
            ) : null}
          </ul>
          {identity.social.length > 0 ? (
            <div className="flex flex-col gap-3">
              <h3 className="text-base font-bold text-white">{t('footer.follow')}</h3>
              <ul className="flex flex-wrap gap-2">
                {identity.social.map((link) => (
                  <li key={link.key}>
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-gold/40 px-3 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-gold hover:text-deep"
                    >
                      <span dir="ltr">{link.label}</span>
                      <ArrowUpRight aria-hidden="true" className="size-4" />
                      <span className="sr-only">{t('common:a11y.externalLink')}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>
      <div className="relative border-t border-gold/20">
        <p className="container-page py-5 text-center text-sm text-on-deep-muted">
          © <span dir="ltr">{new Date().getFullYear()}</span> {platformName}. {t('footer.rights')}.
        </p>
      </div>
    </footer>
  );
}
