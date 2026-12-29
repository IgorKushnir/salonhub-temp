import {
  Banner,
  Icon,
  InfoCard,
  PromoHero,
  StepList,
  Typography,
} from '@salonhub/shared/components';
import { useTranslations } from 'next-intl';
import { RegisterLink } from './RegisterLink';

const FEATURES = [
  ['problem', 'calendar'],
  ['found', 'search'],
  ['page', 'briefcase'],
] as const;

const STEPS = ['profile', 'details', 'services', 'publish'] as const;

/** What SalonHub offers to salons and masters, and how to start. */
export function ForBusiness() {
  const t = useTranslations('for_business');
  return (
    <main>
      <PromoHero title={t('title')} action={<RegisterLink>{t('register')}</RegisterLink>}>
        {t('intro')}
      </PromoHero>
      <div className="mx-auto flex max-w-6xl flex-col gap-16 px-4 py-16">
        <section className="flex flex-col items-center gap-4 text-center">
          <Typography variant="title-xl" as="h2">
            {t('reach_title')}
          </Typography>
          <p className="m-0 max-w-xl text-text-secondary">{t('reach_text')}</p>
        </section>
        <div className="grid gap-4 md:grid-cols-3">
          {FEATURES.map(([part, icon]) => (
            <InfoCard key={part} title={t(`${part}_title`)} icon={<Icon name={icon} />}>
              {t(`${part}_text`)}
            </InfoCard>
          ))}
        </div>
        <Banner title={t('join_title')} action={<RegisterLink>{t('join_action')}</RegisterLink>}>
          {t('join_text')}
        </Banner>
        <section className="mx-auto flex w-full max-w-2xl flex-col gap-6">
          <Typography variant="title-xl" as="h2" className="text-center">
            {t('steps_title')}
          </Typography>
          <StepList
            steps={STEPS.map((step) => ({
              key: step,
              title: t(`step_${step}_title`),
              text: t(`step_${step}_text`),
            }))}
          />
        </section>
      </div>
    </main>
  );
}
