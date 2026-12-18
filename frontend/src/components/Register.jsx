
import React, { useState } from 'react'

function Register() {
  const [showPassword, setShowPassword] = useState(false)
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  })
  const [message, setMessage] = useState('')
  const [success, setSuccess] = useState(false)
  const [loading, setLoading] = useState(false)

  function handleChange(e) {
    setMessage('')
    setSuccess(false)
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    })
  }

  async function handleRegister(e) {
    e.preventDefault()
    setMessage('')
    setSuccess(false)

    setLoading(true)
    try {
      const response = await fetch(
        `http://${window.location.hostname}:5000/api/register`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          credentials: 'include',
          body: JSON.stringify(formData),
        },
      )
      const data = await response.json()

      if (!response.ok) {
        setMessage(data.message || 'Registration failed.')
        return
      }

      setSuccess(true)
      setMessage(data.message || 'Registration successful. Please log in.')
    } catch (error) {
      console.error('Registration error:', error)
      setMessage('Cannot connect to the backend. Check that Flask is running.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page register-page">
      <div className="login-glow login-glow-one" />
      <div className="login-glow login-glow-two" />

      <a href="/" className="login-brand">
        <span className="brand-icon">✚</span>
        <span>MedCore <small>HMS</small></span>
      </a>

      <div className="register-card">
        <div className="login-form-heading">
          <span className="welcome-label">JOIN MEDCORE HMS</span>
          <h2>Create your account</h2>
          <p>Enter your details to get started.</p>
        </div>

        {message && (
          <p className={success ? 'auth-message auth-success' : 'auth-message'} role={success ? 'status' : 'alert'}>
            {message}
          </p>
        )}

        <form onSubmit={handleRegister}>
          <label htmlFor="register-name">Full Name</label>
          <input
            id="register-name"
            type="text"
            name="name"
            placeholder="Enter your full name"
            value={formData.name}
            onChange={handleChange}
            autoComplete="name"
            required
          />

          <label htmlFor="register-email">Email Address</label>
          <input
            id="register-email"
            type="email"
            name="email"
            placeholder="you@example.com"
            value={formData.email}
            onChange={handleChange}
            autoComplete="email"
            required
          />

          <label htmlFor="register-phone">Phone Number</label>
          <input
            id="register-phone"
            type="tel"
            name="phone"
            placeholder="Enter your phone number"
            value={formData.phone}
            onChange={handleChange}
            autoComplete="tel"
            pattern="[0-9]{10}"
            maxLength={10}
            title="Enter a 10-digit phone number"
            required
          />

          <label htmlFor="register-password">Password</label>
          <div className="password-input-wrap">
            <input
              id="register-password"
              type={showPassword ? 'text' : 'password'}
              name="password"
              placeholder="Create a password (min. 8 characters)"
              value={formData.password}
              onChange={handleChange}
              minLength={8}
              autoComplete="new-password"
              required
            />
            <button
              type="button"
              className="show-password"
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>

          <label htmlFor="confirm-password">Confirm Password</label>
          <input
            id="confirm-password"
            type={showPassword ? 'text' : 'password'}
            name="confirmPassword"
            placeholder="Re-enter your password"
            value={formData.confirmPassword}
            onChange={handleChange}
            minLength={8}
            autoComplete="new-password"
            required
          />

          <button type="submit" className="login-submit" disabled={loading}>
            {loading ? 'Creating account…' : <>Create Account <span>→</span></>}
          </button>
        </form>

        <p className="login-back-home">
          Already have an account? <a href="/login">Sign in</a>
        </p>
        {success && (
          <p className="login-back-home">
            <a href="/login">Continue to sign in →</a>
          </p>
        )}

        <p className="login-back-home">
          <a href="/">← Back to Home</a>
        </p>
      </div>

      <footer className="login-footer">
        © 2026 MedCore HMS · Healthcare management, simplified.
      </footer>
    </div>
  )
}

export default Register
