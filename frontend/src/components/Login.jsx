import React, { useState } from 'react'

function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

async function handleLogin(e) {
  e.preventDefault();
  setMessage('');

  if (!email.trim() || !password) {
    setMessage('Please enter email and password.');
    return;
  }

  setLoading(true)
  try {
    const response = await fetch(
      `http://${window.location.hostname}:5000/api/login`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          email: email.trim(),
          password: password,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      setMessage(data.message || 'Login failed.');
      return;
    }

    window.location.href = '/dashboard';

  } catch (error) {
    console.error('Login error:', error);
    setMessage(
      'Backend connect hot nahi. Flask server check kar.'
    );
  } finally {
    setLoading(false)
  }
}

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1>✚ MedCore HMS</h1>
        <p className="auth-subtitle">Welcome back! Please log in.</p>

        {message && (
  <p className="auth-message" role="status">
    {message}
  </p>
)}

        <form onSubmit={handleLogin} noValidate>
          <label>Email Address</label>
          <input
            type="email"
            name="email"
            placeholder="Enter your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <label>Password</label>
          <input
            type="password"
            name="password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <button type="submit" disabled={loading}>
            {loading ? 'Signing in…' : 'Login'}
          </button>
        </form>

        <p className="auth-footer">
          Don't have an account? <a href="/register">Register</a>
        </p>

        <a className="back-home" href="/">
          ← Back to Home
        </a>
       
      </div>
    </div>
  )
}

export default Login
