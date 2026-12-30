import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import logo from '@/assets/logo-full.svg';
import Button from '@/components/Button';
import { AuthCard, AuthField } from '@/features/auth/AuthForm';
import { signIn } from '@/services/auth';

export default function AdminLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setError('');
    const { error: signInError } = await signIn(email, password);
    setLoading(false);
    if (signInError) setError('That email and password do not match. Check them and try again.');
    else navigate('/admin/dashboard');
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-sage-200">
        <div className="page-width flex h-14 items-center md:h-20">
          <Link to="/" className="focus-ring rounded"><img src={logo} alt="Vedmeet, go to the shop" className="logo h-[30px] w-auto md:h-10" /></Link>
        </div>
      </header>
      <AuthCard title="Staff sign in" subtitle="Orders, stock and products for the Vedmeet shop." error={error}>
        <form onSubmit={handleSubmit} className="space-y-5">
          <AuthField label="Email" type="email" autoComplete="username" value={email} onChange={setEmail} />
          <AuthField label="Password" type="password" autoComplete="current-password" value={password} onChange={setPassword} />
          <Button type="submit" size="lg" disabled={loading} className="w-full">{loading ? 'Signing in…' : 'Sign in'}</Button>
        </form>
      </AuthCard>
    </div>
  );
}
