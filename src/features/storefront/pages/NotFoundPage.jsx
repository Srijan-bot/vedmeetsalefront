import { Link } from 'react-router-dom';
import { buttonClass } from '@/components/buttonStyles';
import Notice from '@/features/storefront/Notice';
import { t } from '@/i18n/language';

export default function NotFoundPage() {
  return (
    <Notice
      as="h1"
      title={t("This page doesn't exist")}
      text={t('The link may be old or mistyped. You can search above, or start from one of these.')}
    >
      <Link to="/shop" className={buttonClass()}>{t('See all medicines')}</Link>
      <Link to="/" className={buttonClass({ variant: 'outline' })}>{t('Go to the home page')}</Link>
    </Notice>
  );
}
