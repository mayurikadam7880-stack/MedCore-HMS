import React from 'react'

function Navbar() {
  return (
    <header className="navbar">
      <a className="logo" href="#home" aria-label="MedCore home">
        <span className="logo-icon">M+</span>
        <span>
          <strong>MedCore <b>HMS</b></strong>
          <small>HEALTHCARE MANAGEMENT</small>
        </span>
      </a>

      <nav className="nav-links" aria-label="Main navigation">
        <a className="active" href="#home">Home</a>
        <a href="#services">Services</a>
        <a href="#about">About</a>
        <a href="#appointment">Appointments</a>
        <a href="/login">Login</a>
      </nav>

      <a className="nav-button" href="#appointment">
        Get Started <span>→</span>
      </a>
    </header>
  )
}

export default Navbar
