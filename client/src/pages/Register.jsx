import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import AuthLayout from '../components/AuthLayout';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '', role: 'customer' });
  const [error, setError] = useState('');

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      await register(form);
      navigate('/');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <AuthLayout active="register" title="Create your account">
      {error && <p className="error">{error}</p>}
      <form onSubmit={handleSubmit}>
        <label>Full name</label>
        <input value={form.fullName} onChange={update('fullName')} required />
        <label>Email</label>
        <input type="email" value={form.email} onChange={update('email')} required />
        <label>Phone number</label>
        <input value={form.phone} onChange={update('phone')} required />
        <label>Password (at least 8 characters)</label>
        <input type="password" value={form.password} onChange={update('password')} required />

        <label>I want to</label>
        <div className="role-toggle" data-role={form.role} role="radiogroup" aria-label="Account type">
          <span className="role-thumb" />
          <button
            type="button"
            role="radio"
            aria-checked={form.role === 'customer'}
            onClick={() => setForm({ ...form, role: 'customer' })}
          >
            Rent a car
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={form.role === 'host'}
            onClick={() => setForm({ ...form, role: 'host' })}
          >
            List my car
          </button>
        </div>
        <p className="auth-note" style={{ textAlign: 'left', marginTop: 8 }}>
          You are signing up as a {form.role === 'host' ? 'host (car owner)' : 'customer (renter)'}.
        </p>

        <button type="submit">Create account</button>
      </form>
      <p className="auth-note">By registering you agree to upload your ID, licence and a live selfie for verification.</p>
      <p className="auth-note">Already registered? <Link to="/login">Log in</Link></p>
    </AuthLayout>
  );
}