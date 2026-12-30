import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Button from '@/components/Button';
import { t } from '@/i18n/language';
import { useAuth } from './authContext';
import { AuthCard, AuthField } from './AuthForm';

export default function LoginPage() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    const { error: signInError } = await signIn(email, password);
    setSubmitting(false);
    if (signInError) setError(signInError.message);
    else navigate('/');
  }

  return (
    <AuthCard
      title={t('Log in')}
      subtitle={t('See your details and saved addresses.')}
      error={t(error)}
      footer={
        <>
          {t('New to Vedmeet?')}{' '}
          <Link to="/signup" className="font-semibold text-sage-900 underline underline-offset-4">{t('Create an account')}</Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <AuthField label={t('Email')} type="email" value={email} onChange={setEmail} autoComplete="email" />
        <AuthField label={t('Password')} type="password" value={password} onChange={setPassword} autoComplete="current-password" />
        <Button type="submit" size="lg" className="w-full" disabled={submitting}>
          {submitting ? t('Logging in…') : t('Log in')}
        </Button>
      </form>
    </AuthCard>
  );
}
