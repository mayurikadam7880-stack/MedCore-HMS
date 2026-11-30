import React from 'react'
import './App.css'
import Navbar from './components/Navbar'
import Hero from './components/Hero'
import Services from './components/Services'
import About from './components/About'
import Appointment from './components/Appointment'
import Footer from './components/Footer'
import Login from './components/Login'
import Register from './components/Register'
import Dashboard from './components/Dashboard'

function Home() {
  return (
    <div className="medcore-site">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />

      <Navbar />

      <main>
        <Hero />
        <Services />
        <About />
        <Appointment />
        <section className="contact-section section" id="contact">
          <span className="eyebrow">STAY CONNECTED</span>
          <h2>
            Healthcare meets <span>technology.</span>
          </h2>
          <p>
            MedCore HMS — a smarter way to organize hospital workflows.
          </p>
        </section>
      </main>

      <Footer />
    </div>
  )
}
function App() {
  const path = window.location.pathname

  if (path === '/login') {
    return <Login />
  }

  if (path === '/register') {
    return <Register />
  }

  if (path === '/dashboard') {
    return <Dashboard />
  }

  return <Home />
}
export default App
