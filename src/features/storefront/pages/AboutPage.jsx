import { Link } from 'react-router-dom';
import herbsImage from '@/assets/herbs.jpg';
import { buttonClass } from '@/components/buttonStyles';
import { t } from '@/i18n/language';

/** Claims carried over from the original site. Confirm them before going live: see docs/KNOWN_ISSUES.md. */
const VALUES = [
  {
    title: 'Authenticity',
    text: 'We source our ingredients directly from traditional Ayurvedic farms in Kerala, ensuring 100% purity and potency.',
  },
  {
    title: 'Compassion',
    text: 'Our products are cruelty-free and vegetarian. We believe in healing without harm to any living being.',
  },
  {
    title: 'Sustainability',
    text: 'From eco-friendly packaging to ethical sourcing, we are committed to protecting our planet.',
  },
  {
    title: 'Community',
    text: 'We support local farmers and artisans, ensuring fair wages and preserving traditional knowledge.',
  },
];

const MISSION =
  'Vedmeet began with a simple mission: to make the profound healing wisdom of Ayurveda accessible to the modern ' +
  'world. Born from a personal journey of healing, we realized that true wellness comes not from quick fixes, but ' +
  'from balance and harmony with nature.';

const JOURNEY =
  'We spent years traveling across India, meeting with Vaidyas (Ayurvedic physicians) and farmers, to find the ' +
  'purest ingredients and most authentic formulations. Every product we offer is a testament to this journey, ' +
  'crafted with care, respect, and a deep understanding of the human body.';

const QUOTE =
  '“Ayurveda is not just a system of medicine; it is a way of life. My goal with Vedmeet is to empower you to take ' +
  'charge of your health using the simple, yet powerful tools that nature has provided us.”';

const FOUNDER =
  'With over 15 years of clinical experience and a deep passion for herbal medicine, Dr. Sharma oversees every ' +
  'formulation to ensure it meets the highest standards of safety and efficacy.';

export default function AboutPage() {
  return (
    <>
      <section className="page-width pt-10 sm:pt-16">
        <h1 className="max-w-4xl text-[2.75rem] font-semibold leading-[1] tracking-[-0.015em] sm:text-[4rem] lg:text-[4.75rem]">
          {t('Bridging ancient wisdom with modern wellness')}
        </h1>
        <img
          src={herbsImage}
          alt={t('A stone mortar with fresh herbs, turmeric, amla and bottles of oil on a wooden table')}
          className="mt-8 aspect-[4/3] w-full rounded-2xl object-cover object-[50%_65%] sm:mt-12 sm:aspect-[21/9]"
        />
      </section>

      <section className="page-width grid gap-6 py-14 sm:py-20 lg:grid-cols-12 lg:gap-16">
        <h2 className="section-title lg:col-span-4">{t('Rooted in tradition')}</h2>
        <div className="max-w-2xl space-y-5 text-lg leading-relaxed text-stone-700 lg:col-span-8">
          <p>
            {t(MISSION)}
          </p>
          <p>
            {t(JOURNEY)}
          </p>
        </div>
      </section>

      <section className="bg-sage-100/60">
        <div className="page-width grid gap-8 py-14 sm:py-20 lg:grid-cols-12 lg:gap-16">
          <h2 className="section-title lg:col-span-4">{t('What we stand for')}</h2>
          <dl className="grid gap-x-12 sm:grid-cols-2 lg:col-span-8">
            {VALUES.map(({ title, text }) => (
              <div key={title} className="border-t border-sage-300/70 py-6">
                <dt className="font-serif text-2xl font-semibold text-sage-900">{t(title)}</dt>
                <dd className="mt-2 text-base leading-relaxed text-stone-700">{t(text)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="page-width py-16 sm:py-24">
        <figure className="mx-auto max-w-4xl">
          <blockquote className="text-balance font-serif text-[1.75rem] leading-[1.25] text-sage-900 sm:text-[2.5rem] sm:leading-[1.2]">
            {t(QUOTE)}
          </blockquote>
          <figcaption className="mt-8 border-t border-sage-200 pt-5 text-base leading-relaxed text-stone-700">
            <span className="block text-lg font-semibold text-sage-900">{t('Dr. Ananya Sharma, founder')}</span>
            <span className="mt-1 block max-w-2xl">
              {t(FOUNDER)}
            </span>
          </figcaption>
        </figure>
        <div className="mx-auto mt-10 flex max-w-4xl flex-wrap gap-3">
          <Link to="/shop" className={buttonClass({ size: 'lg' })}>{t('Shop medicines')}</Link>
          <Link to="/contact" className={buttonClass({ variant: 'outline', size: 'lg' })}>{t('Contact us')}</Link>
        </div>
      </section>
    </>
  );
}
