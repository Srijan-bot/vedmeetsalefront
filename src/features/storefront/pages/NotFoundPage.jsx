import { Link } from 'react-router-dom';
import { buttonClass } from '@/components/buttonStyles';
import Notice from '@/features/storefront/Notice';

export default function NotFoundPage() {
  return (
    <Notice as="h1" title="This page doesn't exist" text="The link may be old or mistyped. You can search above, or start from one of these.">
      <Link to="/shop" className={buttonClass()}>See all medicines</Link>
      <Link to="/" className={buttonClass({ variant: 'outline' })}>Go to the home page</Link>
    </Notice>
  );
}
