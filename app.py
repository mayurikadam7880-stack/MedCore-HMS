from datetime import datetime
from contextlib import contextmanager
from functools import wraps
import math
import os
import re
import sqlite3

from flask import Flask, g, jsonify, request, session
from flask_cors import CORS
from werkzeug.security import check_password_hash, generate_password_hash

app = Flask(__name__)
app.config["SECRET_KEY"] = os.environ.get(
    "MEDCORE_SECRET_KEY", "change-this-secret-before-deployment"
)

CORS(
    app,
    origins=[
        "http://localhost:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
    ],
    supports_credentials=True,
)

DATABASE = os.path.join(os.path.dirname(__file__), "database.db")
APPOINTMENT_STATUSES = {"Pending", "Confirmed", "Completed", "Cancelled"}
PATIENT_FIELDS = ("name", "email", "phone", "gender", "date_of_birth", "address")
DOCTOR_FIELDS = ("name", "specialization", "phone", "email", "availability")


@contextmanager
def get_db():
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db():
    with get_db() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                phone TEXT NOT NULL,
                password TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS patients (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL DEFAULT '',
                phone TEXT NOT NULL DEFAULT '',
                gender TEXT NOT NULL DEFAULT '',
                date_of_birth TEXT NOT NULL DEFAULT '',
                address TEXT NOT NULL DEFAULT '',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS doctors (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                specialization TEXT NOT NULL,
                phone TEXT NOT NULL DEFAULT '',
                email TEXT NOT NULL DEFAULT '',
                availability TEXT NOT NULL DEFAULT 'Available',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS appointments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                patient_id INTEGER NOT NULL,
                doctor_id INTEGER NOT NULL,
                appointment_date TEXT NOT NULL,
                reason TEXT NOT NULL DEFAULT '',
                status TEXT NOT NULL DEFAULT 'Pending'
                    CHECK (status IN ('Pending', 'Confirmed', 'Completed', 'Cancelled')),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
                FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE RESTRICT
            )
        """)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS medical_records (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                patient_id INTEGER NOT NULL,
                doctor_id INTEGER,
                diagnosis TEXT NOT NULL,
                treatment TEXT NOT NULL DEFAULT '',
                notes TEXT NOT NULL DEFAULT '',
                visit_date TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
                FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE SET NULL
            )
        """)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS prescriptions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                patient_id INTEGER NOT NULL,
                doctor_id INTEGER,
                medicine TEXT NOT NULL,
                dosage TEXT NOT NULL,
                frequency TEXT NOT NULL,
                duration TEXT NOT NULL,
                notes TEXT NOT NULL DEFAULT '',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
                FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE SET NULL
            )
        """)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS bills (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                patient_id INTEGER NOT NULL,
                consultation_charges REAL NOT NULL DEFAULT 0,
                treatment_charges REAL NOT NULL DEFAULT 0,
                total_amount REAL NOT NULL,
                status TEXT NOT NULL DEFAULT 'Pending'
                    CHECK (status IN ('Paid', 'Pending')),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT
            )
        """)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS blood_inventory (
                blood_group TEXT PRIMARY KEY,
                units INTEGER NOT NULL DEFAULT 0 CHECK (units >= 0),
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)


def login_required(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        user_id = session.get("user_id")
        if not user_id:
            return jsonify({"message": "Please log in."}), 401

        with get_db() as conn:
            user_exists = conn.execute(
                "SELECT 1 FROM users WHERE id = ?", (user_id,)
            ).fetchone()
        if not user_exists:
            session.clear()
            return jsonify({"message": "Please log in."}), 401

        g.user_id = user_id
        return view(*args, **kwargs)

    return wrapped


def json_body():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return None
    return data


def required_fields(data, fields):
    return [
        field
        for field in fields
        if not isinstance(data.get(field), str) or not data[field].strip()
    ]


def record_or_404(conn, table, record_id):
    # Table names are supplied only by this module's fixed API routes.
    return conn.execute(
        f"SELECT * FROM {table} WHERE id = ?", (record_id,)
    ).fetchone()


@app.route("/")
def home():
    return jsonify({"message": "MedCore HMS API is running"})


@app.route("/api/register", methods=["POST"])
def register():
    data = json_body() or {}

    name = str(data.get("name", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    phone = str(data.get("phone", "")).strip()
    password = str(data.get("password", ""))
    confirm_password = str(data.get("confirmPassword", ""))

    if not all([name, email, phone, password]):
        return jsonify({"message": "All fields are required."}), 400
    if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email):
        return jsonify({"message": "Enter a valid email address."}), 400
    if not re.fullmatch(r"[0-9]{10}", phone):
        return jsonify({"message": "Enter a valid 10-digit phone number."}), 400
    if len(password) < 8:
        return jsonify({"message": "Password must contain at least 8 characters."}), 400
    if password != confirm_password:
        return jsonify({"message": "Passwords do not match."}), 400

    hashed_password = generate_password_hash(password)
    try:
        with get_db() as conn:
            conn.execute(
                """
                INSERT INTO users (name, email, phone, password)
                VALUES (?, ?, ?, ?)
                """,
                (name, email, phone, hashed_password),
            )
    except sqlite3.IntegrityError:
        return jsonify({"message": "This email is already registered."}), 409

    return jsonify({"message": "Registration successful. Please log in."}), 201


@app.route("/api/login", methods=["POST"])
def login():
    data = json_body() or {}
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))

    if not email or not password:
        return jsonify({"message": "Email and password are required."}), 400

    with get_db() as conn:
        user = conn.execute(
            "SELECT * FROM users WHERE email = ?", (email,)
        ).fetchone()

    if not user or not check_password_hash(user["password"], password):
        return jsonify({"message": "Invalid email or password."}), 401

    session.clear()
    session["user_id"] = user["id"]
    return jsonify({
        "message": "Login successful.",
        "user": {"id": user["id"], "name": user["name"], "email": user["email"]},
    })


@app.route("/api/me", methods=["GET"])
@login_required
def current_user():
    with get_db() as conn:
        user = conn.execute(
            "SELECT id, name, email, phone FROM users WHERE id = ?", (g.user_id,)
        ).fetchone()
    return jsonify({"user": dict(user)})


@app.route("/api/me", methods=["PUT"])
@login_required
def update_current_user():
    data = json_body()
    if data is None:
        return jsonify({"message": "A JSON request body is required."}), 400
    updates = {
        field: str(data[field]).strip()
        for field in ("name", "email", "phone")
        if field in data
    }
    if not updates or any(not value for value in updates.values()):
        return jsonify({"message": "Name, email and phone cannot be empty."}), 400
    if "email" in updates:
        updates["email"] = updates["email"].lower()
        if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", updates["email"]):
            return jsonify({"message": "Enter a valid email address."}), 400
    if "phone" in updates and not re.fullmatch(r"[0-9]{10}", updates["phone"]):
        return jsonify({"message": "Enter a valid 10-digit phone number."}), 400
    columns = ", ".join(f"{field} = ?" for field in updates)
    try:
        with get_db() as conn:
            conn.execute(
                f"UPDATE users SET {columns} WHERE id = ?",
                (*updates.values(), g.user_id),
            )
            user = conn.execute(
                "SELECT id, name, email, phone FROM users WHERE id = ?",
                (g.user_id,),
            ).fetchone()
    except sqlite3.IntegrityError:
        return jsonify({"message": "This email is already registered."}), 409
    return jsonify({"message": "Profile updated successfully.", "user": dict(user)})


@app.route("/api/me/password", methods=["PATCH"])
@login_required
def update_password():
    data = json_body() or {}
    current_password = str(data.get("current_password", ""))
    new_password = str(data.get("new_password", ""))
    if not current_password or len(new_password) < 8:
        return jsonify({
            "message": "Enter your current password and a new password of at least 8 characters."
        }), 400
    with get_db() as conn:
        user = conn.execute(
            "SELECT password FROM users WHERE id = ?", (g.user_id,)
        ).fetchone()
        if not check_password_hash(user["password"], current_password):
            return jsonify({"message": "Current password is incorrect."}), 400
        conn.execute(
            "UPDATE users SET password = ? WHERE id = ?",
            (generate_password_hash(new_password), g.user_id),
        )
    return jsonify({"message": "Password changed successfully."})


@app.route("/api/logout", methods=["POST"])
def logout():
    session.clear()
    return jsonify({"message": "Logged out successfully."})


@app.route("/api/patients", methods=["GET", "POST"])
@login_required
def patients():
    if request.method == "GET":
        query = request.args.get("q", "").strip()
        with get_db() as conn:
            records = conn.execute(
                """
                SELECT * FROM patients
                WHERE name LIKE ? OR email LIKE ? OR phone LIKE ?
                ORDER BY created_at DESC, id DESC
                """,
                (f"%{query}%", f"%{query}%", f"%{query}%"),
            ).fetchall()
        return jsonify({"patients": [dict(row) for row in records]})

    data = json_body()
    if data is None:
        return jsonify({"message": "A JSON request body is required."}), 400
    missing = required_fields(data, ("name",))
    if missing:
        return jsonify({"message": "Patient name is required."}), 400

    values = [str(data.get(field, "")).strip() for field in PATIENT_FIELDS]
    with get_db() as conn:
        cursor = conn.execute(
            """
            INSERT INTO patients
                (name, email, phone, gender, date_of_birth, address)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            values,
        )
        patient = record_or_404(conn, "patients", cursor.lastrowid)
    return jsonify({"message": "Patient created successfully.", "patient": dict(patient)}), 201


@app.route("/api/patients/<int:patient_id>", methods=["GET", "PUT", "DELETE"])
@login_required
def patient_detail(patient_id):
    with get_db() as conn:
        patient = record_or_404(conn, "patients", patient_id)
        if not patient:
            return jsonify({"message": "Patient not found."}), 404

        if request.method == "GET":
            return jsonify({"patient": dict(patient)})
        if request.method == "DELETE":
            try:
                conn.execute("DELETE FROM patients WHERE id = ?", (patient_id,))
            except sqlite3.IntegrityError:
                return jsonify({
                    "message": "Patient has appointments or bills and cannot be deleted."
                }), 409
            return jsonify({"message": "Patient deleted successfully."})

        data = json_body()
        if data is None:
            return jsonify({"message": "A JSON request body is required."}), 400
        updates = {key: str(data[key]).strip() for key in PATIENT_FIELDS if key in data}
        if not updates:
            return jsonify({"message": "Provide at least one patient field to update."}), 400
        if "name" in updates and not updates["name"]:
            return jsonify({"message": "Patient name cannot be empty."}), 400
        columns = ", ".join(f"{field} = ?" for field in updates)
        conn.execute(
            f"UPDATE patients SET {columns} WHERE id = ?",
            (*updates.values(), patient_id),
        )
        updated = record_or_404(conn, "patients", patient_id)
    return jsonify({"message": "Patient updated successfully.", "patient": dict(updated)})


@app.route("/api/doctors", methods=["GET", "POST"])
@login_required
def doctors():
    if request.method == "GET":
        with get_db() as conn:
            records = conn.execute(
                "SELECT * FROM doctors ORDER BY name COLLATE NOCASE"
            ).fetchall()
        return jsonify({"doctors": [dict(row) for row in records]})

    data = json_body()
    if data is None:
        return jsonify({"message": "A JSON request body is required."}), 400
    if required_fields(data, ("name", "specialization")):
        return jsonify({"message": "Doctor name and specialization are required."}), 400

    values = [str(data.get(field, "Available" if field == "availability" else "")).strip()
              for field in DOCTOR_FIELDS]
    with get_db() as conn:
        cursor = conn.execute(
            """
            INSERT INTO doctors (name, specialization, phone, email, availability)
            VALUES (?, ?, ?, ?, ?)
            """,
            values,
        )
        doctor = record_or_404(conn, "doctors", cursor.lastrowid)
    return jsonify({"message": "Doctor created successfully.", "doctor": dict(doctor)}), 201


@app.route("/api/doctors/<int:doctor_id>", methods=["GET", "PUT", "DELETE"])
@login_required
def doctor_detail(doctor_id):
    with get_db() as conn:
        doctor = record_or_404(conn, "doctors", doctor_id)
        if not doctor:
            return jsonify({"message": "Doctor not found."}), 404
        if request.method == "GET":
            return jsonify({"doctor": dict(doctor)})
        if request.method == "DELETE":
            try:
                conn.execute("DELETE FROM doctors WHERE id = ?", (doctor_id,))
            except sqlite3.IntegrityError:
                return jsonify({
                    "message": "Doctor has appointments and cannot be deleted."
                }), 409
            return jsonify({"message": "Doctor deleted successfully."})

        data = json_body()
        if data is None:
            return jsonify({"message": "A JSON request body is required."}), 400
        updates = {key: str(data[key]).strip() for key in DOCTOR_FIELDS if key in data}
        if not updates:
            return jsonify({"message": "Provide at least one doctor field to update."}), 400
        if any(not updates[field] for field in ("name", "specialization") if field in updates):
            return jsonify({"message": "Doctor name and specialization cannot be empty."}), 400
        columns = ", ".join(f"{field} = ?" for field in updates)
        conn.execute(
            f"UPDATE doctors SET {columns} WHERE id = ?",
            (*updates.values(), doctor_id),
        )
        updated = record_or_404(conn, "doctors", doctor_id)
    return jsonify({"message": "Doctor updated successfully.", "doctor": dict(updated)})


@app.route("/api/appointments", methods=["GET", "POST"])
@login_required
def appointments():
    if request.method == "GET":
        status = request.args.get("status")
        if status and status not in APPOINTMENT_STATUSES:
            return jsonify({"message": "Invalid appointment status."}), 400
        query = """
            SELECT a.id, a.patient_id, a.doctor_id, a.appointment_date, a.reason,
                   a.status, a.created_at, p.name AS patient_name,
                   d.name AS doctor_name, d.specialization
            FROM appointments a
            JOIN patients p ON p.id = a.patient_id
            JOIN doctors d ON d.id = a.doctor_id
        """
        params = ()
        if status:
            query += " WHERE a.status = ?"
            params = (status,)
        query += " ORDER BY a.appointment_date DESC, a.id DESC"
        with get_db() as conn:
            records = conn.execute(query, params).fetchall()
        return jsonify({"appointments": [dict(row) for row in records]})

    data = json_body()
    if data is None:
        return jsonify({"message": "A JSON request body is required."}), 400
    missing = [
        field for field in ("patient_id", "doctor_id", "appointment_date")
        if data.get(field) in (None, "")
    ]
    if missing:
        return jsonify({"message": "Patient, doctor and appointment date are required."}), 400
    try:
        patient_id = int(data["patient_id"])
        doctor_id = int(data["doctor_id"])
    except (TypeError, ValueError):
        return jsonify({"message": "Patient and doctor IDs must be integers."}), 400

    appointment_date = str(data["appointment_date"]).strip()
    try:
        datetime.fromisoformat(appointment_date.replace("Z", "+00:00"))
    except ValueError:
        return jsonify({"message": "Appointment date must be a valid ISO date or datetime."}), 400

    status = str(data.get("status", "Pending"))
    if status not in APPOINTMENT_STATUSES:
        return jsonify({"message": "Invalid appointment status."}), 400
    with get_db() as conn:
        if not record_or_404(conn, "patients", patient_id):
            return jsonify({"message": "Patient not found."}), 404
        if not record_or_404(conn, "doctors", doctor_id):
            return jsonify({"message": "Doctor not found."}), 404
        cursor = conn.execute(
            """
            INSERT INTO appointments
                (patient_id, doctor_id, appointment_date, reason, status)
            VALUES (?, ?, ?, ?, ?)
            """,
            (patient_id, doctor_id, appointment_date,
             str(data.get("reason", "")).strip(), status),
        )
        appointment = conn.execute(
            """
            SELECT a.id, a.patient_id, a.doctor_id, a.appointment_date, a.reason,
                   a.status, a.created_at, p.name AS patient_name,
                   d.name AS doctor_name, d.specialization
            FROM appointments a
            JOIN patients p ON p.id = a.patient_id
            JOIN doctors d ON d.id = a.doctor_id
            WHERE a.id = ?
            """,
            (cursor.lastrowid,),
        ).fetchone()
    return jsonify({
        "message": "Appointment booked successfully.",
        "appointment": dict(appointment),
    }), 201


@app.route("/api/appointments/<int:appointment_id>", methods=["GET", "PATCH", "DELETE"])
@login_required
def appointment_detail(appointment_id):
    with get_db() as conn:
        appointment = conn.execute(
            """
            SELECT a.id, a.patient_id, a.doctor_id, a.appointment_date, a.reason,
                   a.status, a.created_at, p.name AS patient_name,
                   d.name AS doctor_name, d.specialization
            FROM appointments a
            JOIN patients p ON p.id = a.patient_id
            JOIN doctors d ON d.id = a.doctor_id
            WHERE a.id = ?
            """,
            (appointment_id,),
        ).fetchone()
        if not appointment:
            return jsonify({"message": "Appointment not found."}), 404
        if request.method == "GET":
            return jsonify({"appointment": dict(appointment)})
        if request.method == "DELETE":
            conn.execute(
                "UPDATE appointments SET status = 'Cancelled' WHERE id = ?",
                (appointment_id,),
            )
            return jsonify({"message": "Appointment cancelled successfully."})

        data = json_body()
        if data is None or data.get("status") not in APPOINTMENT_STATUSES:
            return jsonify({"message": "Provide a valid appointment status."}), 400
        conn.execute(
            "UPDATE appointments SET status = ? WHERE id = ?",
            (data["status"], appointment_id),
        )
        updated = dict(appointment)
        updated["status"] = data["status"]
    return jsonify({"message": "Appointment status updated.", "appointment": updated})


@app.route("/api/medical-records", methods=["GET", "POST"])
@login_required
def medical_records():
    if request.method == "GET":
        query = """
            SELECT r.*, p.name AS patient_name, d.name AS doctor_name
            FROM medical_records r
            JOIN patients p ON p.id = r.patient_id
            LEFT JOIN doctors d ON d.id = r.doctor_id
            ORDER BY r.visit_date DESC, r.id DESC
        """
        with get_db() as conn:
            records = conn.execute(query).fetchall()
        return jsonify({"medical_records": [dict(row) for row in records]})

    data = json_body() or {}
    if not data.get("patient_id") or not str(data.get("diagnosis", "")).strip():
        return jsonify({"message": "Patient and diagnosis are required."}), 400
    try:
        patient_id = int(data["patient_id"])
        doctor_id = int(data["doctor_id"]) if data.get("doctor_id") else None
    except (TypeError, ValueError):
        return jsonify({"message": "Patient and doctor IDs must be integers."}), 400
    visit_date = str(data.get("visit_date") or datetime.now().date().isoformat()).strip()
    try:
        datetime.fromisoformat(visit_date)
    except ValueError:
        return jsonify({"message": "Visit date must be a valid ISO date."}), 400
    with get_db() as conn:
        if not record_or_404(conn, "patients", patient_id):
            return jsonify({"message": "Patient not found."}), 404
        if doctor_id and not record_or_404(conn, "doctors", doctor_id):
            return jsonify({"message": "Doctor not found."}), 404
        cursor = conn.execute(
            """
            INSERT INTO medical_records
                (patient_id, doctor_id, diagnosis, treatment, notes, visit_date)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                patient_id, doctor_id, str(data["diagnosis"]).strip(),
                str(data.get("treatment", "")).strip(),
                str(data.get("notes", "")).strip(), visit_date,
            ),
        )
        record = conn.execute(
            """
            SELECT r.*, p.name AS patient_name, d.name AS doctor_name
            FROM medical_records r
            JOIN patients p ON p.id = r.patient_id
            LEFT JOIN doctors d ON d.id = r.doctor_id
            WHERE r.id = ?
            """,
            (cursor.lastrowid,),
        ).fetchone()
    return jsonify({"message": "Medical record created.", "medical_record": dict(record)}), 201


@app.route("/api/prescriptions", methods=["GET", "POST"])
@login_required
def prescriptions():
    if request.method == "GET":
        with get_db() as conn:
            records = conn.execute(
                """
                SELECT r.*, p.name AS patient_name, d.name AS doctor_name
                FROM prescriptions r
                JOIN patients p ON p.id = r.patient_id
                LEFT JOIN doctors d ON d.id = r.doctor_id
                ORDER BY r.created_at DESC, r.id DESC
                """
            ).fetchall()
        return jsonify({"prescriptions": [dict(row) for row in records]})

    data = json_body() or {}
    fields = ("medicine", "dosage", "frequency", "duration")
    if not data.get("patient_id") or required_fields(data, fields):
        return jsonify({"message": "Patient, medicine, dosage, frequency and duration are required."}), 400
    try:
        patient_id = int(data["patient_id"])
        doctor_id = int(data["doctor_id"]) if data.get("doctor_id") else None
    except (TypeError, ValueError):
        return jsonify({"message": "Patient and doctor IDs must be integers."}), 400
    with get_db() as conn:
        if not record_or_404(conn, "patients", patient_id):
            return jsonify({"message": "Patient not found."}), 404
        if doctor_id and not record_or_404(conn, "doctors", doctor_id):
            return jsonify({"message": "Doctor not found."}), 404
        cursor = conn.execute(
            """
            INSERT INTO prescriptions
                (patient_id, doctor_id, medicine, dosage, frequency, duration, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                patient_id, doctor_id,
                *(str(data[field]).strip() for field in fields),
                str(data.get("notes", "")).strip(),
            ),
        )
        prescription = conn.execute(
            """
            SELECT r.*, p.name AS patient_name, d.name AS doctor_name
            FROM prescriptions r
            JOIN patients p ON p.id = r.patient_id
            LEFT JOIN doctors d ON d.id = r.doctor_id
            WHERE r.id = ?
            """,
            (cursor.lastrowid,),
        ).fetchone()
    return jsonify({"message": "Prescription created.", "prescription": dict(prescription)}), 201


@app.route("/api/bills", methods=["GET", "POST"])
@login_required
def bills():
    if request.method == "GET":
        with get_db() as conn:
            records = conn.execute(
                """
                SELECT b.*, p.name AS patient_name
                FROM bills b JOIN patients p ON p.id = b.patient_id
                ORDER BY b.created_at DESC, b.id DESC
                """
            ).fetchall()
        return jsonify({"bills": [dict(row) for row in records]})

    data = json_body() or {}
    try:
        patient_id = int(data.get("patient_id"))
        consultation = float(data.get("consultation_charges", 0))
        treatment = float(data.get("treatment_charges", 0))
    except (TypeError, ValueError):
        return jsonify({"message": "Patient and valid charge amounts are required."}), 400
    if (
        not math.isfinite(consultation)
        or not math.isfinite(treatment)
        or min(consultation, treatment) < 0
    ):
        return jsonify({"message": "Charges cannot be negative."}), 400
    status = str(data.get("status", "Pending"))
    if status not in ("Paid", "Pending"):
        return jsonify({"message": "Bill status must be Paid or Pending."}), 400
    with get_db() as conn:
        if not record_or_404(conn, "patients", patient_id):
            return jsonify({"message": "Patient not found."}), 404
        cursor = conn.execute(
            """
            INSERT INTO bills
                (patient_id, consultation_charges, treatment_charges, total_amount, status)
            VALUES (?, ?, ?, ?, ?)
            """,
            (patient_id, consultation, treatment, consultation + treatment, status),
        )
        bill = conn.execute(
            """
            SELECT b.*, p.name AS patient_name
            FROM bills b JOIN patients p ON p.id = b.patient_id
            WHERE b.id = ?
            """,
            (cursor.lastrowid,),
        ).fetchone()
    return jsonify({"message": "Bill generated.", "bill": dict(bill)}), 201


@app.route("/api/bills/<int:bill_id>", methods=["PATCH"])
@login_required
def bill_detail(bill_id):
    data = json_body() or {}
    status = data.get("status")
    if status not in ("Paid", "Pending"):
        return jsonify({"message": "Bill status must be Paid or Pending."}), 400
    with get_db() as conn:
        if not record_or_404(conn, "bills", bill_id):
            return jsonify({"message": "Bill not found."}), 404
        conn.execute("UPDATE bills SET status = ? WHERE id = ?", (status, bill_id))
    return jsonify({"message": "Bill status updated."})


@app.route("/api/blood-inventory", methods=["GET", "POST"])
@login_required
def blood_inventory():
    groups = ("A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-")
    with get_db() as conn:
        conn.executemany(
            "INSERT OR IGNORE INTO blood_inventory (blood_group, units) VALUES (?, 0)",
            ((group,) for group in groups),
        )
        if request.method == "GET":
            query = request.args.get("q", "").strip().upper()
            records = conn.execute(
                """
                SELECT blood_group, units, updated_at FROM blood_inventory
                WHERE blood_group LIKE ? ORDER BY blood_group
                """,
                (f"%{query}%",),
            ).fetchall()
            return jsonify({"blood_inventory": [dict(row) for row in records]})

        data = json_body() or {}
        blood_group = str(data.get("blood_group", "")).strip().upper()
        try:
            units = int(data.get("units"))
        except (TypeError, ValueError):
            return jsonify({"message": "Blood group and a non-negative unit count are required."}), 400
        if blood_group not in groups or units < 0:
            return jsonify({"message": "Choose a valid blood group and non-negative unit count."}), 400
        conn.execute(
            """
            INSERT INTO blood_inventory (blood_group, units, updated_at)
            VALUES (?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(blood_group) DO UPDATE SET
                units = excluded.units, updated_at = CURRENT_TIMESTAMP
            """,
            (blood_group, units),
        )
        record = conn.execute(
            "SELECT blood_group, units, updated_at FROM blood_inventory WHERE blood_group = ?",
            (blood_group,),
        ).fetchone()
    return jsonify({"message": "Blood stock updated.", "blood_inventory": dict(record)})


@app.route("/api/dashboard", methods=["GET"])
@login_required
def dashboard():
    today = datetime.now().date().isoformat()
    with get_db() as conn:
        stats = {
            "total_patients": conn.execute(
                "SELECT COUNT(*) FROM patients"
            ).fetchone()[0],
            "total_doctors": conn.execute(
                "SELECT COUNT(*) FROM doctors"
            ).fetchone()[0],
            "today_appointments": conn.execute(
                """
                SELECT COUNT(*) FROM appointments
                WHERE date(appointment_date) = ? AND status != 'Cancelled'
                """,
                (today,),
            ).fetchone()[0],
            "pending_appointments": conn.execute(
                "SELECT COUNT(*) FROM appointments WHERE status = 'Pending'"
            ).fetchone()[0],
            "total_revenue": conn.execute(
                "SELECT COALESCE(SUM(total_amount), 0) FROM bills WHERE status = 'Paid'"
            ).fetchone()[0],
        }
        recent = conn.execute(
            """
            SELECT a.id, a.appointment_date, a.status, p.name AS patient_name,
                   d.name AS doctor_name, d.specialization
            FROM appointments a
            JOIN patients p ON p.id = a.patient_id
            JOIN doctors d ON d.id = a.doctor_id
            ORDER BY a.created_at DESC, a.id DESC
            LIMIT 5
            """
        ).fetchall()
    return jsonify({
        "stats": stats,
        "recent_appointments": [dict(row) for row in recent],
    })


init_db()

if __name__ == "__main__":
    app.run(debug=True, port=5000)
