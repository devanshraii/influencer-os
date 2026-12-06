'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase, isSupabaseConfigured } from '@/library/supabase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { InvodeLogo } from '@/components/ui/invode-logo';
import { Eye, EyeOff, AlertTriangle } from 'lucide-react';

export default function AuthPage() {
  const router = useRouter();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [accessCode, setAccessCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    setSuccessMessage('');

    try {
      if (isLogin) {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInError) throw signInError;
        router.push('/dashboard');
      } else {
        const verifyRes = await fetch('/api/invite-code', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: accessCode.trim() }),
        });
        const verifyData = await verifyRes.json();
        if (!verifyRes.ok || !verifyData.valid) {
          throw new Error('Invalid or expired Workspace Invite Code.');
        }

        const { error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { brand_name: 'Invode' },
          },
        });
        if (signUpError) throw signUpError;

        setSuccessMessage('Workspace created! You can now sign in with your credentials.');
        setIsLogin(true);
        setPassword('');
        setAccessCode('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 flex flex-col items-center justify-center p-4 selection:bg-zinc-200">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-zinc-200 p-8">
        <div className="text-center mb-7">
          <Link href="/" className="inline-flex items-center mb-3">
            <InvodeLogo theme="light" size="lg" />
          </Link>
          <p className="text-sm text-zinc-500">
            {isLogin ? 'Sign in to your brand automation workspace.' : 'Create your brand workspace with an invite code.'}
          </p>
        </div>

        {!isSupabaseConfigured && (
          <div className="bg-amber-50 text-amber-800 p-3 rounded-xl border border-amber-200 text-xs mb-4 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <span>
              Supabase keys are not configured in <code className="bg-amber-100 px-1 rounded">.env.local</code>.
            </span>
          </div>
        )}

        {error && (
          <div className="bg-red-50 text-red-600 p-3 rounded-xl border border-red-200 text-sm mb-4">
            {error}
          </div>
        )}

        {successMessage && (
          <div className="bg-emerald-50 text-emerald-700 p-3 rounded-xl border border-emerald-200 text-sm mb-4">
            {successMessage}
          </div>
        )}

        <form onSubmit={handleAuth} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Team Email</Label>
            <Input
              id="email"
              type="email"
              required
              placeholder="team@yourbrand.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-10"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-10 pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {!isLogin && (
            <div className="space-y-1.5 p-4 bg-zinc-50 rounded-xl border border-zinc-200">
              <Label htmlFor="accessCode" className="text-zinc-700">
                Workspace Invite Code
              </Label>
              <Input
                id="accessCode"
                type="text"
                required
                placeholder="Enter invite code"
                value={accessCode}
                onChange={(e) => setAccessCode(e.target.value)}
                className="bg-white h-10"
              />
            </div>
          )}

          <Button
            type="submit"
            className="w-full bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl h-11 text-sm font-bold transition-colors"
            disabled={isLoading}
          >
            {isLoading ? 'Processing...' : isLogin ? 'Sign In' : 'Create Workspace'}
          </Button>
        </form>

        <div className="mt-6 text-center text-sm text-zinc-600">
          {isLogin ? 'Have an invite code? ' : 'Already have an account? '}
          <button
            type="button"
            onClick={() => {
              setIsLogin(!isLogin);
              setError('');
              setSuccessMessage('');
            }}
            className="font-semibold text-zinc-900 hover:underline focus:outline-none"
          >
            {isLogin ? 'Create Workspace' : 'Sign In'}
          </button>
        </div>
      </div>
    </div>
  );
}
