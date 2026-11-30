
/*import { useState } from 'react'
import './Auth.css'

export default function Auth({ onLogin }) {
  const [page, setPage] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [message, setMessage] = useState('')

  function handleSubmit(e) {
    e.preventDefault()
    setMessage('')

    const normalizedEmail = email.trim().toLowerCase()
    const users = JSON.parse(
      localStorage.getItem('medcore_demo_users') || '[]'
    )

    if (page === 'register') {
      if (!name.trim()) {
        setMessage('Please enter your full name.')
        return
      }

      if (password.length < 6) {
        setMessage('Password must contain at least 6 characters.')
        return
      }

      if (password !== confirmPassword) {
        setMessage('Passwords do not match.')
        return
      }

      if (users.some(user => user.email === normalizedEmail)) {
        setMessage('This email is already registered.')
        return
      }

      users.push({
        name: name.trim(),
        email: normalizedEmail,
        password
      })

      localStorage.setItem('medcore_demo_users', JSON.stringify(users))
      setMessage('Registration successful! Please log in.')
      setPage('login')
      setPassword('')
      setConfirmPassword('')
      return
    }

    const user = users.find(
      item => item.email === normalizedEmail && item.password === password
    )

    if (!user) {
      setMessage('Invalid email or password. Please register first.')
      return
    }

    onLogin({ name: user.name, email: user.email })
  }

  function switchPage(nextPage) {
    setPage(nextPage)
    setMessage('')
    setPassword('')
    setConfirmPassword('')
  }

  return (
    <main className="auth-page">
      <section className="auth-brand">
        <div className="auth-brand-content">
          <div className="auth-logo">✚ MedCore</div>
          <span className="auth-eyebrow">HEALTHCARE MANAGEMENT</span>
          <h1>Better care starts with better management.</h1>
          <p>
            A unified workspace for hospital teams to manage
            healthcare operations.
          </p>
          <div className="auth-feature">
            <span>✓</span> Simple hospital administration
          </div>
          <div className="auth-feature">
            <span>✓</span> Organized healthcare workflows
          </div>
          <div className="auth-feature">
            <span>✓</span> One connected workspace
          </div>
        </div>
        <div className="auth-brand-footer">MedCore HMS · Demo Portal</div>
      </section>

      <section className="auth-form-side">
        <div className="auth-mobile-logo">✚ MedCore</div>

        <form className="auth-card" onSubmit={handleSubmit}>
          <span className="auth-eyebrow">
            {page === 'login' ? 'WELCOME BACK' : 'GET STARTED'}
          </span>

          <h2>
            {page === 'login' ? 'Sign in to MedCore' : 'Create your account'}
          </h2>

          <p className="auth-subtitle">
            {page === 'login'
              ? 'Enter your details to access your workspace.'
              : 'Fill in your details to create a demo account.'}
          </p>

          {page === 'register' && (
            <label className="auth-field">
              Full name
              <input
                type="text"
                placeholder="Enter your full name"
                value={name}
                onChange={e => setName(e.target.value)}
                autoComplete="name"
                required
              />
            </label>
          )}

          <label className="auth-field">
            Email address
            <input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </label>

          <label className="auth-field">
            Password
            <div className="auth-password-wrap">
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter your password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                autoComplete={
                  page === 'login' ? 'current-password' : 'new-password'
                }
                required
              />
              <button
                type="button"
                className="auth-show-password"
                onClick={() => setShowPassword(value => !value)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </label>

          {page === 'register' && (
            <label className="auth-field">
              Confirm password
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Re-enter your password"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                required
              />
            </label>
          )}

          {message && (
            <p className="auth-message" role="status">
              {message}
            </p>
          )}

          <button className="auth-submit" type="submit">
            {page === 'login' ? 'Sign In →' : 'Create Account →'}
          </button>

          <p className="auth-switch">
            {page === 'login'
              ? "Don't have an account?"
              : 'Already have an account?'}
            {' '}
            <button
              type="button"
              onClick={() =>
                switchPage(page === 'login' ? 'register' : 'login')
              }
            >
              {page === 'login' ? 'Register' : 'Sign in'}
            </button>
          </p>

          <p className="auth-demo-note">
            Frontend demo only. Do not use real passwords or patient data.
          </p>
        </form>
      </section>
    </main>
  )
}*/
