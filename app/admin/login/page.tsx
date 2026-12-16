'use client';

import { useState, FormEvent } from 'react';
import { useAuth } from '@/lib/auth';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import EsnLogo from '@/components/EsnLogo';
import { Lock, Mail, AlertCircle } from 'lucide-react';

export default function AdminLoginPage() {
  const { signIn } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    // ponytail: try/catch then cleanup (no `finally` — React Compiler can't lower a finalizer)
    try {
      await signIn(email, password);
      router.replace('/admin');
    } catch {
      setError('Invalid email or password.');
    }
    setLoading(false);
  }

  return (
    <div className="admin-login" style={{
      minHeight: '100vh',
      background: 'var(--neg-dark)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 20,
    }}>
      {/* Background accent */}
      <div style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
      }} />

      <div style={{
        position: 'relative',
        width: '100%',
        maxWidth: 420,
      }}>
        {/* Card */}
        <div style={{
          background: 'color-mix(in srgb, var(--neg-white) 5%, transparent)',
          border: '1px solid color-mix(in srgb, var(--neg-white) 10%, transparent)',
          borderRadius: 'var(--radius-lg)',
          padding: '40px 36px',
        }}>
          {/* Logo */}
          <div style={{ textAlign: 'center', marginBottom: 32 }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}><EsnLogo height={40} variant="dark" /></div>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
              <span style={{ display: 'inline-flex', background: 'var(--neg-white)', borderRadius: 'var(--radius-md)', padding: 6 }}>
                <Image src="/logo.png" alt="NEG" width={64} height={64} style={{ objectFit: 'contain' }} />
              </span>
            </div>
            <h1 style={{ fontSize: '1.3rem', color: 'var(--neg-white)', marginBottom: 6 }}>Admin Access</h1>
            <p style={{ fontSize: '0.85rem', color: 'color-mix(in srgb, var(--neg-white) 75%, transparent)', margin: 0 }}>
              National Erasmus Games
            </p>
          </div>

          {/* ESN stripe */}
          <div className="esn-bar" style={{ borderRadius: 2, marginBottom: 32 }} />

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Email */}
            <div className="form-field">
              <label className="form-label" htmlFor="email" style={{ color: 'color-mix(in srgb, var(--neg-white) 70%, transparent)' }}>
                Email
              </label>
              <div style={{ position: 'relative' }}>
                <Mail size={16} style={{
                  position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
                  color: 'color-mix(in srgb, var(--neg-white) 75%, transparent)',
                }} />
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="admin@esncesenatico.org"
                  className="form-input"
                  style={{
                    background: 'color-mix(in srgb, var(--neg-white) 7%, transparent)',
                    border: '1.5px solid color-mix(in srgb, var(--neg-white) 12%, transparent)',
                    color: 'var(--neg-white)',
                    paddingLeft: 38,
                  }}
                />
              </div>
            </div>

            {/* Password */}
            <div className="form-field">
              <label className="form-label" htmlFor="password" style={{ color: 'color-mix(in srgb, var(--neg-white) 70%, transparent)' }}>
                Password
              </label>
              <div style={{ position: 'relative' }}>
                <Lock size={16} style={{
                  position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
                  color: 'color-mix(in srgb, var(--neg-white) 75%, transparent)',
                }} />
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  className="form-input"
                  style={{
                    background: 'color-mix(in srgb, var(--neg-white) 7%, transparent)',
                    border: '1.5px solid color-mix(in srgb, var(--neg-white) 12%, transparent)',
                    color: 'var(--neg-white)',
                    paddingLeft: 38,
                  }}
                />
              </div>
            </div>

            {/* Error */}
            {error && (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '10px 14px',
                background: 'color-mix(in srgb, var(--neg-pink) 12%, transparent)',
                border: '1px solid color-mix(in srgb, var(--neg-pink) 30%, transparent)',
                borderRadius: 'var(--radius-sm)',
                fontSize: '0.85rem',
                color: 'var(--neg-white)',
              }}>
                <AlertCircle size={14} />
                {error}
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="btn-primary"
              style={{ width: '100%', opacity: loading ? 0.7 : 1, marginTop: 4 }}
            >
              {loading ? 'Signing in…' : 'Sign In'}
            </button>
          </form>
        </div>

        {/* Footer note */}
        <p style={{
          textAlign: 'center',
          marginTop: 20,
          fontSize: '0.8125rem',
          color: 'color-mix(in srgb, var(--neg-white) 75%, transparent)',
        }}>
          Restricted access — ESN Italy organisers only
        </p>
      </div>
    </div>
  );
}
