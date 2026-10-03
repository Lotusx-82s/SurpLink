import React, { useState, useContext } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import Card from '../components/Card';
import Input from '../components/Input';
import Button from '../components/Button';
import Logo from '../components/Logo';

export default function Login() {
  const { login } = useContext(AuthContext);
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const registeredNotice = searchParams.get('registered');
  const sessionExpiredNotice = searchParams.get('sessionExpired');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
    } catch (err) {
      // Secure generic error message to prevent account enumeration
      setError(err.response?.data?.message || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="text-center mb-8 flex flex-col items-center">
        <Logo variant="stacked" size="md" className="mb-4" />
        <h1 className="text-2xl font-bold text-[#0F172A]">Sign in to FoodLink</h1>
        <p className="text-sm text-[#475569] mt-1">Access your donor or recipient organization dashboard</p>
      </div>

      <Card>
        {registeredNotice && (
          <div className="mb-4 p-3 bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-semibold text-[#065F46] rounded-md">
            Registration successful! Please sign in with your credentials.
          </div>
        )}

        {sessionExpiredNotice && (
          <div className="mb-4 p-3 bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800 rounded-md">
            Your session has expired. Please sign in again.
          </div>
        )}

        {error && (
          <div
            className="mb-4 p-3 bg-red-50 border border-red-200 text-xs font-medium text-red-700 rounded-md"
            role="alert"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <Input
            id="email"
            type="email"
            label="Email Address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            placeholder="name@organization.org"
          />

          <Input
            id="password"
            type="password"
            label="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
            placeholder="••••••••"
          />

          <div className="mt-6">
            <Button type="submit" variant="primary" disabled={loading} className="w-full">
              {loading ? 'Signing in...' : 'Sign In'}
            </Button>
          </div>
        </form>

        <div className="mt-6 pt-4 border-t border-slate-100 text-center text-sm text-[#475569]">
          Don't have an account?{' '}
          <Link to="/register" className="text-[#047857] font-semibold hover:underline">
            Register here
          </Link>
        </div>
      </Card>
    </div>
  );
}
