import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Button from '@/components/Button';
import { buttonClass } from '@/components/buttonStyles';
import { useAuth } from './authContext';
import { AuthCard, AuthField } from './AuthForm';

export default function SignupPage() {
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [emailSent, setEmailSent] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (password !== confirmation) {
      setError('The two passwords are different. Type them again.');
      return;
    }
    setSubmitting(true);
    setError(null);
    const { data, error: signUpError } = await signUp(email, password);
    setSubmitting(false);

    if (signUpError) setError(signUpError.message);
    // A user without a session means the project requires email confirmation.
    else if (data?.user && !data.session) setEmailSent(true);
    else navigate('/complete-profile');
  }

  if (emailSent) return <CheckYourEmail email={email} onBack={() => setEmailSent(false)} />;

  return (
    <AuthCard
      title="Create an account"
      subtitle="Save your details and delivery addresses for next time."
      error={error}
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-sage-900 underline underline-offset-4">Log in</Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <AuthField label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" />
        <AuthField label="Password" type="password" value={password} onChange={setPassword} autoComplete="new-password" />
        <AuthField label="Type the password again" type="password" value={confirmation} onChange={setConfirmation} autoComplete="new-password" />
        <Button type="submit" size="lg" className="w-full" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
    </AuthCard>
  );
}

function CheckYourEmail({ email, onBack }) {
  return (
    <AuthCard title="Check your email" subtitle="One more step to finish your account.">
      <p className="text-base leading-relaxed text-stone-700">
        We sent a link to <span className="break-words font-semibold text-sage-900">{email}</span>. Open it to confirm your
        address, then log in to complete your profile.
      </p>
      <div className="mt-6 grid gap-2">
        <Link to="/login" className={buttonClass({ size: 'lg' })}>Log in</Link>
        <Button variant="ghost" onClick={onBack}>Use a different email</Button>
      </div>
    </AuthCard>
  );
}
