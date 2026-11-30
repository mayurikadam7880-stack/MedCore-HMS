import React from 'react'

const navigation = [
  { icon: '⌂', label: 'Dashboard', section: 'dashboard' },
  { icon: '♟', label: 'Patients', section: 'patients' },
  { icon: '⚕', label: 'Doctors', section: 'doctors' },
  { icon: '▦', label: 'Appointments', section: 'appointments' },
  { icon: '▤', label: 'Medical Records', section: 'records' },
  { icon: '◆', label: 'Prescriptions', section: 'prescriptions' },
  { icon: '▱', label: 'Billing', section: 'billing' },
  { icon: '♥', label: 'Blood Bank', section: 'blood' },
  { icon: '♙', label: 'Profile & Settings', section: 'profile' },
]

function Sidebar({ activeSection, onNavigate, onLogout }) {
  return (
    <aside className="dashboard-sidebar">
      <a className="dashboard-brand" href="/" aria-label="MedCore HMS home">
        <span aria-hidden="true">✚</span>
        <strong>MedCore HMS</strong>
      </a>

      <nav className="dashboard-navigation" aria-label="Dashboard navigation">
        {navigation.map((item) => (
          <button
            className={activeSection === item.section ? 'active' : ''}
            type="button"
            key={item.label}
            onClick={() => onNavigate(item.section)}
            aria-current={activeSection === item.section ? 'page' : undefined}
          >
            <span aria-hidden="true">{item.icon}</span>
            {item.label}
          </button>
        ))}
        <button type="button" onClick={onLogout}>
          <span aria-hidden="true">⇥</span>
          Logout
        </button>
      </nav>

      <p className="dashboard-sidebar-footer">♡ Better Care · Healthier Tomorrow</p>
    </aside>
  )
}

export default Sidebar
