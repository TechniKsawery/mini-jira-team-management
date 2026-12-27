import React, { useState } from 'react';
import { IS_DEMO, supabase } from '../supabaseClient';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '../demo/data';
import { useNavigate, Link } from 'react-router-dom';
import { errorText } from '../services/errors';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      navigate('/projects');
    } catch (err) {
      setError(errorText(err) || 'Błąd logowania');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: '400px', marginTop: '10vh' }}>
      <div className="card fade-in">
        <h2 style={{ textAlign: 'center' }}>Zaloguj się</h2>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleLogin}>
          <div className="input-group">
            <label className="input-label">E-mail</label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} required />
          </div>
          <div className="input-group">
            <label className="input-label">Hasło</label>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} required />
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
            {loading ? 'Logowanie...' : 'Zaloguj się'}
          </button>
        </form>
        {IS_DEMO && (
          <div style={{ marginTop: '1.5rem' }}>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '0.5rem' }}>Konta demo (kliknij, aby uzupełnić):</p>
            {DEMO_ACCOUNTS.map((account) => (
              <button
                key={account.email}
                type="button"
                className="btn btn-secondary"
                style={{ display: 'block', width: '100%', marginBottom: '0.5rem', textAlign: 'left' }}
                onClick={() => { setEmail(account.email); setPassword(DEMO_PASSWORD); }}
              >
                <strong>{account.label}</strong>
                <span style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)' }}>{account.hint}</span>
              </button>
            ))}
          </div>
        )}
        <p style={{ textAlign: 'center', marginTop: '1rem' }}>
          Nie masz konta? <Link to="/register">Zarejestruj się</Link>
        </p>
      </div>
    </div>
  );
}
