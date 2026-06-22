'use client';

import { useState, FormEvent } from 'react';
import { useAuth } from '@/lib/auth';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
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
    <div style={{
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
        background: 'radial-gradient(ellipse at 30% 20%, rgba(0,174,239,0.12) 0%, transparent 60%), radial-gradient(ellipse at 70% 80%, rgba(236,0,140,0.1) 0%, transparent 60%)',
        pointerEvents: 'none',
      }} />

      <div style={{
        position: 'relative',
        width: '100%',
        maxWidth: 420,
      }}>
        {/* Card */}
        <div style={{
          background: 'rgba(255,255,255,0.05)',
          border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: 'var(--radius-lg)',
          padding: '40px 36px',
          backdropFilter: 'blur(20px)',
        }}>
          {/* Logo */}
          <div style={{ textAlign: 'center', marginBottom: 32 }}>
            <Image src="/logo.png" alt="NEG" width={52} height={52} style={{ objectFit: 'contain', marginBottom: 16 }} />
            <h1 style={{ fontSize: '1.3rem', color: '#fff', marginBottom: 6 }}>Admin Access</h1>
            <p style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.5)', margin: 0 }}>
              National Erasmus Games
            </p>
          </div>

          {/* ESN stripe */}
          <div className="esn-bar" style={{ borderRadius: 2, marginBottom: 32 }} />

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Email */}
            <div className="form-field">
              <label className="form-label" htmlFor="email" style={{ color: 'rgba(255,255,255,0.7)' }}>
                Email
              </label>
              <div style={{ position: 'relative' }}>
                <Mail size={16} style={{
                  position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
                  color: 'rgba(255,255,255,0.3)',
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
                    background: 'rgba(255,255,255,0.07)',
                    border: '1.5px solid rgba(255,255,255,0.12)',
                    color: '#fff',
                    paddingLeft: 38,
                  }}
                />
              </div>
            </div>

            {/* Password */}
            <div className="form-field">
              <label className="form-label" htmlFor="password" style={{ color: 'rgba(255,255,255,0.7)' }}>
                Password
              </label>
              <div style={{ position: 'relative' }}>
                <Lock size={16} style={{
                  position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
                  color: 'rgba(255,255,255,0.3)',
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
                    background: 'rgba(255,255,255,0.07)',
                    border: '1.5px solid rgba(255,255,255,0.12)',
                    color: '#fff',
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
                background: 'rgba(236,0,140,0.12)',
                border: '1px solid rgba(236,0,140,0.3)',
                borderRadius: 'var(--radius-sm)',
                fontSize: '0.85rem',
                color: '#ff80c8',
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
          fontSize: '0.78rem',
          color: 'rgba(255,255,255,0.25)',
        }}>
          Restricted access — ESN Italy organisers only
        </p>
      </div>
    </div>
  );
}
