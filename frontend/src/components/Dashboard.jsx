import React, { useCallback, useEffect, useState } from 'react'
import Sidebar from './Sidebar'
import './Dashboard.css'

const API = `http://${window.location.hostname}:5000/api`
const sections = {
  dashboard: 'Dashboard',
  patients: 'Patient Management',
  doctors: 'Doctor Management',
  appointments: 'Appointment Management',
  records: 'Medical Records',
  prescriptions: 'Prescriptions',
  billing: 'Billing & Payments',
  blood: 'Blood Bank',
  profile: 'Profile & Settings',
}
const emptyData = {
  patients: [], doctors: [], appointments: [], medical_records: [],
  prescriptions: [], bills: [], blood_inventory: [],
}

async function request(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    credentials: 'include',
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })
  const data = await response.json()
  if (response.status === 401) {
    window.location.replace('/login')
    throw new Error('Your session has expired. Please sign in again.')
  }
  if (!response.ok) throw new Error(data.message || 'The request could not be completed.')
  return data
}

const today = () => new Date().toISOString().slice(0, 10)
const money = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
const dateText = (value) => value ? new Date(value).toLocaleDateString() : '—'
const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character])

function Dashboard() {
  const [section, setSection] = useState('dashboard')
  const [user, setUser] = useState(null)
  const [overview, setOverview] = useState(null)
  const [data, setData] = useState(emptyData)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [me, dashboard, patients, doctors, appointments, records, prescriptions, bills, blood] =
        await Promise.all([
          request('/me'),
          request('/dashboard'),
          request('/patients'),
          request('/doctors'),
          request('/appointments'),
          request('/medical-records'),
          request('/prescriptions'),
          request('/bills'),
          request('/blood-inventory'),
        ])
      setUser(me.user)
      setOverview(dashboard)
      setData({
        patients: patients.patients,
        doctors: doctors.doctors,
        appointments: appointments.appointments,
        medical_records: records.medical_records,
        prescriptions: prescriptions.prescriptions,
        bills: bills.bills,
        blood_inventory: blood.blood_inventory,
      })
    } catch (loadError) {
      console.error('Dashboard load error:', loadError)
      setError(loadError.message || 'Could not load hospital data.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadData() }, [loadData])

  async function handleLogout() {
    try {
      await request('/logout', { method: 'POST' })
      window.location.replace('/login')
    } catch (logoutError) {
      setError(logoutError.message)
    }
  }

  function startForm(type, record = null) {
    const patientOptions = data.patients.map((patient) => [patient.id, patient.name])
    const doctorOptions = data.doctors.map((doctor) => [doctor.id, `${doctor.name} · ${doctor.specialization}`])
    const forms = {
      patient: {
        title: record ? 'Edit patient' : 'Add new patient',
        path: record ? `/patients/${record.id}` : '/patients',
        method: record ? 'PUT' : 'POST',
        fields: [
          ['name', 'Full name', 'text', true], ['email', 'Email', 'email'],
          ['phone', 'Phone', 'tel'], ['gender', 'Gender', 'select', false, ['Female', 'Male', 'Other']],
          ['date_of_birth', 'Date of birth', 'date'], ['address', 'Address', 'text'],
        ],
      },
      doctor: {
        title: record ? 'Edit doctor' : 'Add doctor',
        path: record ? `/doctors/${record.id}` : '/doctors',
        method: record ? 'PUT' : 'POST',
        fields: [
          ['name', 'Doctor name', 'text', true], ['specialization', 'Specialization', 'text', true],
          ['phone', 'Phone', 'tel'], ['email', 'Email', 'email'],
          ['availability', 'Availability', 'text'],
        ],
      },
      appointment: {
        title: 'Book appointment', path: '/appointments', method: 'POST',
        fields: [
          ['patient_id', 'Patient', 'select', true, patientOptions],
          ['doctor_id', 'Doctor', 'select', true, doctorOptions],
          ['appointment_date', 'Date and time', 'datetime-local', true],
          ['reason', 'Reason for visit', 'text'],
        ],
      },
      record: {
        title: 'Add medical record', path: '/medical-records', method: 'POST',
        fields: [
          ['patient_id', 'Patient', 'select', true, patientOptions],
          ['doctor_id', 'Doctor', 'select', false, doctorOptions],
          ['visit_date', 'Visit date', 'date', true],
          ['diagnosis', 'Diagnosis', 'text', true], ['treatment', 'Treatment', 'text'],
          ['notes', 'Doctor notes', 'textarea'],
        ],
      },
      prescription: {
        title: 'Create prescription', path: '/prescriptions', method: 'POST',
        fields: [
          ['patient_id', 'Patient', 'select', true, patientOptions],
          ['doctor_id', 'Doctor', 'select', false, doctorOptions],
          ['medicine', 'Medicine name', 'text', true], ['dosage', 'Dosage', 'text', true],
          ['frequency', 'Frequency', 'text', true], ['duration', 'Duration', 'text', true],
          ['notes', 'Instructions', 'textarea'],
        ],
      },
      bill: {
        title: 'Generate patient bill', path: '/bills', method: 'POST',
        fields: [
          ['patient_id', 'Patient', 'select', true, patientOptions],
          ['consultation_charges', 'Consultation charges', 'number', true],
          ['treatment_charges', 'Treatment charges', 'number', true],
          ['status', 'Payment status', 'select', true, ['Pending', 'Paid']],
        ],
      },
      blood: {
        title: 'Update blood stock', path: '/blood-inventory', method: 'POST',
        fields: [
          ['blood_group', 'Blood group', 'select', true, ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']],
          ['units', 'Available units', 'number', true],
        ],
      },
      profile: {
        title: 'Update profile', path: '/me', method: 'PUT',
        fields: [
          ['name', 'Full name', 'text', true], ['email', 'Email', 'email', true],
          ['phone', 'Phone', 'tel', true],
        ],
      },
      password: {
        title: 'Change password', path: '/me/password', method: 'PATCH',
        fields: [
          ['current_password', 'Current password', 'password', true],
          ['new_password', 'New password (at least 8 characters)', 'password', true],
        ],
      },
    }
    setModal({ type, record, ...forms[type] })
  }

  async function submitForm(event) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const payload = Object.fromEntries(formData.entries())
    if (modal.type === 'appointment' && payload.appointment_date) {
      payload.appointment_date = new Date(payload.appointment_date).toISOString()
    }
    if (modal.type === 'bill') {
      payload.consultation_charges = Number(payload.consultation_charges)
      payload.treatment_charges = Number(payload.treatment_charges)
    }
    if (modal.type === 'blood') payload.units = Number(payload.units)
    try {
      const result = await request(modal.path, {
        method: modal.method,
        body: JSON.stringify(payload),
      })
      if (modal.type === 'profile') setUser(result.user)
      setModal(null)
      setNotice(result.message || 'Changes saved.')
      await loadData()
    } catch (saveError) {
      setError(saveError.message)
    }
  }

  async function updateAppointment(id, status) {
    try {
      await request(`/appointments/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
      setNotice(`Appointment ${status.toLowerCase()}.`)
      await loadData()
    } catch (actionError) {
      setError(actionError.message)
    }
  }

  async function deleteRecord(kind, id) {
    if (!window.confirm(`Delete this ${kind}?`)) return
    try {
      await request(`/${kind === 'patient' ? 'patients' : 'doctors'}/${id}`, { method: 'DELETE' })
      setNotice(`${kind === 'patient' ? 'Patient' : 'Doctor'} deleted.`)
      await loadData()
    } catch (actionError) {
      setError(actionError.message)
    }
  }

  async function updateBill(id, status) {
    try {
      const result = await request(`/bills/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
      setNotice(result.message)
      await loadData()
    } catch (actionError) {
      setError(actionError.message)
    }
  }

  function printableBill(bill) {
    const invoice = window.open('', '_blank', 'width=720,height=800')
    if (!invoice) {
      setError('Allow pop-ups to print this invoice.')
      return
    }
    invoice.document.write(`<title>MedCore invoice #${bill.id}</title><h1>MedCore HMS</h1><h2>Invoice #${bill.id}</h2><p>Patient: ${escapeHTML(bill.patient_name)}</p><p>Date: ${escapeHTML(dateText(bill.created_at))}</p><hr><p>Consultation: ${escapeHTML(money(bill.consultation_charges))}</p><p>Treatment: ${escapeHTML(money(bill.treatment_charges))}</p><h2>Total: ${escapeHTML(money(bill.total_amount))}</h2><p>Status: ${escapeHTML(bill.status)}</p>`)
    invoice.document.close()
    invoice.focus()
    invoice.print()
  }

  const filteredPatients = data.patients.filter((item) =>
    `${item.name} ${item.email} ${item.phone}`.toLowerCase().includes(search.toLowerCase()))
  const filteredDoctors = data.doctors.filter((item) =>
    `${item.name} ${item.specialization} ${item.email}`.toLowerCase().includes(search.toLowerCase()))
  const filteredBlood = data.blood_inventory.filter((item) =>
    item.blood_group.toLowerCase().includes(search.toLowerCase()))

  return (
    <div className="dashboard-layout">
      <Sidebar activeSection={section} onNavigate={(next) => { setSection(next); setSearch(''); setError(''); setNotice('') }} onLogout={handleLogout} />
      <main className="dashboard-main" id="dashboard">
        <header className="dashboard-topbar">
          <div className="dashboard-page-title">{sections[section]}</div>
          <div className="dashboard-user">
            <span className="dashboard-avatar" aria-hidden="true">{user?.name?.charAt(0) || 'M'}</span>
            <span><strong>{user?.name || 'MedCore User'}</strong><small>Hospital Admin</small></span>
            <button className="dashboard-logout" type="button" onClick={handleLogout}>Logout</button>
          </div>
        </header>
        <div className="dashboard-body">
          {(error || notice) && (
            <div className={error ? 'dashboard-error' : 'dashboard-notice'} role={error ? 'alert' : 'status'}>
              <span>{error || notice}</span>
              {error
                ? <button type="button" onClick={loadData}>Retry</button>
                : <button type="button" onClick={() => setNotice('')} aria-label="Dismiss notification">×</button>}
            </div>
          )}
          {loading && <p className="dashboard-loading">Loading hospital data…</p>}
          {!loading && section === 'dashboard' && (
            <>
              <section className="dashboard-welcome">
                <div className="hospital-icon" aria-hidden="true">✚</div>
                <div><h1>Welcome back{user?.name ? `, ${user.name.split(' ')[0]}` : ''}!</h1><p>Here&apos;s what&apos;s happening with your hospital today.</p></div>
                <time>{new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })}</time>
              </section>
              <section className="dashboard-stats" aria-label="Hospital overview">
                {[
                  ['♟', 'Total Patients', overview?.stats?.total_patients ?? 0, 'blue'],
                  ['⚕', 'Total Doctors', overview?.stats?.total_doctors ?? 0, 'green'],
                  ['▦', 'Total Appointments', data.appointments.length, 'purple'],
                  ['₹', 'Total Revenue', money(overview?.stats?.total_revenue), 'orange'],
                ].map(([icon, label, value, color]) => <article className={`dashboard-stat ${color}`} key={label}><span className="dashboard-stat-icon">{icon}</span><div><p>{label}</p><h2>{value}</h2><small>From hospital records</small></div></article>)}
              </section>
              <div className="dashboard-lower">
                <section className="dashboard-panel appointments-panel">
                  <div className="dashboard-panel-heading"><h2>Recent Appointments</h2><button className="text-action" onClick={() => setSection('appointments')}>View all →</button></div>
                  <AppointmentsTable rows={data.appointments.slice(0, 5)} onStatus={updateAppointment} />
                </section>
                <section className="dashboard-panel quick-actions-panel">
                  <div className="dashboard-panel-heading"><h2>Quick Actions</h2></div>
                  <div className="quick-actions-grid">
                    {[
                      ['Book appointment', 'appointments', '▦'], ['Add patient', 'patients', '♟'],
                      ['Add medical record', 'records', '▤'], ['Generate bill', 'billing', '▱'],
                      ['Check blood bank', 'blood', '♥'], ['Add doctor', 'doctors', '⚕'],
                    ].map(([label, target, icon]) => <button className="quick-action" key={label} onClick={() => target === 'patients' || target === 'doctors' ? (setSection(target), startForm(target === 'patients' ? 'patient' : 'doctor')) : target === 'appointments' ? (setSection(target), startForm('appointment')) : target === 'records' ? (setSection(target), startForm('record')) : target === 'billing' ? (setSection(target), startForm('bill')) : setSection(target)}><span>{icon}</span>{label}</button>)}
                  </div>
                </section>
              </div>
            </>
          )}
          {!loading && section === 'patients' && <section className="dashboard-panel module-panel">
            <PanelHeader title="Patient Management" button="Add New Patient" onClick={() => startForm('patient')} search={search} onSearch={setSearch} />
            <div className="dashboard-table-wrap"><table className="dashboard-table"><thead><tr><th>Patient</th><th>Contact</th><th>Gender</th><th>Date of birth</th><th>Actions</th></tr></thead><tbody>
              {filteredPatients.map((patient) => <tr key={patient.id}><td>{patient.name}<small>Patient #{patient.id}</small></td><td>{patient.email || '—'}<small>{patient.phone || '—'}</small></td><td>{patient.gender || '—'}</td><td>{dateText(patient.date_of_birth)}</td><td className="row-actions"><button onClick={() => setModal({ type: 'patient-details', record: patient })}>View</button><button onClick={() => startForm('patient', patient)}>Edit</button><button onClick={() => deleteRecord('patient', patient.id)}>Delete</button></td></tr>)}
              {!filteredPatients.length && <EmptyRow columns={5} label="No patients found." />}
            </tbody></table></div>
          </section>}
          {!loading && section === 'doctors' && <section className="dashboard-panel module-panel">
            <PanelHeader title="Doctor Management" button="Add Doctor" onClick={() => startForm('doctor')} search={search} onSearch={setSearch} />
            <div className="dashboard-table-wrap"><table className="dashboard-table"><thead><tr><th>Doctor</th><th>Specialization</th><th>Contact</th><th>Availability</th><th>Actions</th></tr></thead><tbody>
              {filteredDoctors.map((doctor) => <tr key={doctor.id}><td>{doctor.name}<small>Doctor #{doctor.id}</small></td><td>{doctor.specialization}</td><td>{doctor.email || '—'}<small>{doctor.phone || '—'}</small></td><td>{doctor.availability}</td><td className="row-actions"><button onClick={() => startForm('doctor', doctor)}>Edit</button><button onClick={() => deleteRecord('doctor', doctor.id)}>Delete</button></td></tr>)}
              {!filteredDoctors.length && <EmptyRow columns={5} label="No doctors found." />}
            </tbody></table></div>
          </section>}
          {!loading && section === 'appointments' && <section className="dashboard-panel module-panel">
            <PanelHeader title="Appointments" button="Book Appointment" onClick={() => startForm('appointment')} />
            <AppointmentsTable rows={data.appointments} onStatus={updateAppointment} />
          </section>}
          {!loading && section === 'records' && <section className="dashboard-panel module-panel">
            <PanelHeader title="Patient Medical History" button="Add Medical Record" onClick={() => startForm('record')} />
            <div className="dashboard-table-wrap"><table className="dashboard-table"><thead><tr><th>Patient / Doctor</th><th>Visit date</th><th>Diagnosis</th><th>Treatment</th><th>Doctor notes</th></tr></thead><tbody>
              {data.medical_records.map((record) => <tr key={record.id}><td>{record.patient_name}<small>{record.doctor_name || 'Doctor not assigned'}</small></td><td>{dateText(record.visit_date)}</td><td>{record.diagnosis}</td><td>{record.treatment || '—'}</td><td>{record.notes || '—'}</td></tr>)}
              {!data.medical_records.length && <EmptyRow columns={5} label="No medical records found." />}
            </tbody></table></div>
          </section>}
          {!loading && section === 'prescriptions' && <section className="dashboard-panel module-panel">
            <PanelHeader title="Prescription History" button="Create Prescription" onClick={() => startForm('prescription')} />
            <div className="dashboard-table-wrap"><table className="dashboard-table"><thead><tr><th>Patient / Doctor</th><th>Medicine</th><th>Dosage</th><th>Frequency</th><th>Duration</th><th>Instructions</th></tr></thead><tbody>
              {data.prescriptions.map((item) => <tr key={item.id}><td>{item.patient_name}<small>{item.doctor_name || 'Doctor not assigned'}</small></td><td>{item.medicine}</td><td>{item.dosage}</td><td>{item.frequency}</td><td>{item.duration}</td><td>{item.notes || '—'}</td></tr>)}
              {!data.prescriptions.length && <EmptyRow columns={6} label="No prescriptions found." />}
            </tbody></table></div>
          </section>}
          {!loading && section === 'billing' && <section className="dashboard-panel module-panel">
            <PanelHeader title="Billing & Payments" button="Generate Patient Bill" onClick={() => startForm('bill')} />
            <div className="dashboard-table-wrap"><table className="dashboard-table"><thead><tr><th>Invoice</th><th>Patient</th><th>Date</th><th>Consultation</th><th>Treatment</th><th>Total</th><th>Status / actions</th></tr></thead><tbody>
              {data.bills.map((bill) => <tr key={bill.id}><td>#{bill.id}</td><td>{bill.patient_name}</td><td>{dateText(bill.created_at)}</td><td>{money(bill.consultation_charges)}</td><td>{money(bill.treatment_charges)}</td><td>{money(bill.total_amount)}</td><td><select aria-label={`Payment status for invoice ${bill.id}`} value={bill.status} onChange={(event) => updateBill(bill.id, event.target.value)}><option>Pending</option><option>Paid</option></select><button className="inline-button" onClick={() => printableBill(bill)}>Print</button></td></tr>)}
              {!data.bills.length && <EmptyRow columns={7} label="No bills generated yet." />}
            </tbody></table></div>
          </section>}
          {!loading && section === 'blood' && <section className="dashboard-panel module-panel">
            <PanelHeader title="Blood Bank Inventory" button="Add / Update Stock" onClick={() => startForm('blood')} search={search} onSearch={setSearch} />
            <div className="blood-cards">{filteredBlood.map((item) => <article className="blood-card" key={item.blood_group}><span>🩸</span><div><strong>{item.blood_group}</strong><small>{item.units} available units</small></div></article>)}</div>
            {!filteredBlood.length && <p className="empty-state">No blood groups match your search.</p>}
          </section>}
          {!loading && section === 'profile' && <section className="dashboard-panel module-panel profile-panel">
            <div className="dashboard-panel-heading"><div><h2>Profile & Settings</h2><p>Manage your account details and password.</p></div></div>
            <dl className="profile-details"><div><dt>Full name</dt><dd>{user?.name}</dd></div><div><dt>Email address</dt><dd>{user?.email}</dd></div><div><dt>Phone</dt><dd>{user?.phone || 'Not provided'}</dd></div></dl>
            <div className="profile-actions"><button className="primary-button" onClick={() => startForm('profile')}>Update personal information</button><button className="secondary-button" onClick={() => startForm('password')}>Change password</button><button className="secondary-button" onClick={handleLogout}>Logout</button></div>
          </section>}
        </div>
      </main>
      {modal && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null) }}>
        <section className="dashboard-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
          <div className="modal-heading"><h2 id="modal-title">{modal.type === 'patient-details' ? 'Patient details' : modal.title}</h2><button type="button" onClick={() => setModal(null)} aria-label="Close">×</button></div>
          {modal.type === 'patient-details' ? <div className="patient-details"><p><strong>Name:</strong> {modal.record.name}</p><p><strong>Email:</strong> {modal.record.email || '—'}</p><p><strong>Phone:</strong> {modal.record.phone || '—'}</p><p><strong>Gender:</strong> {modal.record.gender || '—'}</p><p><strong>Date of birth:</strong> {dateText(modal.record.date_of_birth)}</p><p><strong>Address:</strong> {modal.record.address || '—'}</p><h3>Visit history</h3>{data.medical_records.filter((record) => record.patient_id === modal.record.id).map((record) => <p key={record.id}>{dateText(record.visit_date)} · {record.diagnosis} — {record.treatment || 'No treatment details'}</p>)}{!data.medical_records.some((record) => record.patient_id === modal.record.id) && <p>No visits recorded yet.</p>}</div> : <form className="dashboard-form" onSubmit={submitForm}>
            {modal.fields.map(([name, label, type, required, options]) => <label key={name}>{label}
              {type === 'select' ? <select name={name} defaultValue={modal.record?.[name] ?? ''} required={required}>
                <option value="" disabled>Select {label.toLowerCase()}</option>
                {options.map((item) => Array.isArray(item) ? <option key={item[0]} value={item[0]}>{item[1]}</option> : <option key={item} value={item}>{item}</option>)}
              </select> : type === 'textarea' ? <textarea name={name} defaultValue={modal.record?.[name] || ''} rows="3" /> : <input name={name} type={type} defaultValue={modal.record?.[name] || (modal.type === 'profile' ? user?.[name] || '' : name === 'visit_date' ? today() : '')} required={required} min={type === 'number' ? 0 : undefined} step={type === 'number' ? name === 'units' ? '1' : '0.01' : undefined} autoComplete={type === 'password' ? name === 'new_password' ? 'new-password' : 'current-password' : undefined} />}
            </label>)}
            {modal.type === 'blood' && <p className="form-help">This replaces the available unit count for the selected blood group.</p>}
            <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setModal(null)}>Cancel</button><button className="primary-button" type="submit">Save</button></div>
          </form>}
        </section>
      </div>}
    </div>
  )
}

function PanelHeader({ title, button, onClick, search, onSearch }) {
  return <div className="dashboard-panel-heading module-heading"><h2>{title}</h2><div className="module-tools">
    {onSearch && <input type="search" aria-label={`Search ${title}`} placeholder="Search…" value={search} onChange={(event) => onSearch(event.target.value)} />}
    <button className="primary-button" onClick={onClick}>{button}</button>
  </div></div>
}

function EmptyRow({ columns, label }) {
  return <tr><td className="empty-cell" colSpan={columns}>{label}</td></tr>
}

function AppointmentsTable({ rows, onStatus }) {
  return <div className="dashboard-table-wrap"><table className="dashboard-table"><thead><tr><th>Patient</th><th>Doctor</th><th>Date &amp; time</th><th>Reason</th><th>Status</th><th>Actions</th></tr></thead><tbody>
    {rows.map((appointment) => <tr key={appointment.id}><td>{appointment.patient_name}</td><td>{appointment.doctor_name}<small>{appointment.specialization}</small></td><td>{new Date(appointment.appointment_date).toLocaleDateString()}<small>{new Date(appointment.appointment_date).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</small></td><td>{appointment.reason || '—'}</td><td><span className={`appointment-status ${appointment.status.toLowerCase()}`}>{appointment.status}</span></td><td>{appointment.status !== 'Cancelled' && appointment.status !== 'Completed' && <select aria-label={`Update appointment ${appointment.id}`} value={appointment.status} onChange={(event) => onStatus(appointment.id, event.target.value)}><option>Pending</option><option>Confirmed</option><option>Completed</option><option>Cancelled</option></select>}</td></tr>)}
    {!rows.length && <EmptyRow columns={6} label="No appointments found." />}
  </tbody></table></div>
}

export default Dashboard
