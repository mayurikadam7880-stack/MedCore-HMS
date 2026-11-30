import os
import tempfile
import unittest

import app as medcore


class MedCoreApiTests(unittest.TestCase):
    def setUp(self):
        self.database_dir = tempfile.TemporaryDirectory()
        medcore.DATABASE = os.path.join(self.database_dir.name, "test.db")
        medcore.app.config.update(TESTING=True, SECRET_KEY="test-secret")
        medcore.init_db()
        self.client = medcore.app.test_client()

    def tearDown(self):
        self.database_dir.cleanup()

    def register_and_login(self):
        response = self.client.post(
            "/api/register",
            json={
                "name": "Test User",
                "email": "test@example.com",
                "phone": "1234567890",
                "password": "password123",
                "confirmPassword": "password123",
            },
        )
        self.assertEqual(response.status_code, 201)
        response = self.client.post(
            "/api/login",
            json={"email": "test@example.com", "password": "password123"},
        )
        self.assertEqual(response.status_code, 200)

    def test_register_login_session_and_logout(self):
        response = self.client.get("/api/dashboard")
        self.assertEqual(response.status_code, 401)

        self.register_and_login()
        self.assertEqual(self.client.get("/api/me").status_code, 200)
        self.assertEqual(self.client.get("/api/dashboard").status_code, 200)

        self.client.post("/api/logout")
        self.assertEqual(self.client.get("/api/dashboard").status_code, 401)

    def test_patient_doctor_appointment_and_dashboard_flow(self):
        self.register_and_login()

        patient_response = self.client.post(
            "/api/patients",
            json={
                "name": "Asha Patil",
                "email": "asha@example.com",
                "phone": "9876543210",
                "gender": "Female",
                "date_of_birth": "1990-05-10",
                "address": "Pune",
            },
        )
        self.assertEqual(patient_response.status_code, 201)
        patient = patient_response.get_json()["patient"]
        self.assertEqual(patient["name"], "Asha Patil")

        doctor_response = self.client.post(
            "/api/doctors",
            json={
                "name": "Dr. Rao",
                "specialization": "Cardiology",
                "availability": "Mon-Fri",
            },
        )
        self.assertEqual(doctor_response.status_code, 201)
        doctor = doctor_response.get_json()["doctor"]

        appointment_response = self.client.post(
            "/api/appointments",
            json={
                "patient_id": patient["id"],
                "doctor_id": doctor["id"],
                "appointment_date": "2026-10-25T10:30:00",
                "reason": "Checkup",
            },
        )
        self.assertEqual(appointment_response.status_code, 201)
        appointment = appointment_response.get_json()["appointment"]
        self.assertEqual(appointment["status"], "Pending")
        self.assertEqual(appointment["patient_name"], "Asha Patil")

        dashboard = self.client.get("/api/dashboard").get_json()
        self.assertEqual(dashboard["stats"]["total_patients"], 1)
        self.assertEqual(dashboard["stats"]["total_doctors"], 1)
        self.assertEqual(dashboard["stats"]["pending_appointments"], 1)
        self.assertEqual(len(dashboard["recent_appointments"]), 1)

        response = self.client.patch(
            f"/api/appointments/{appointment['id']}",
            json={"status": "Confirmed"},
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            self.client.get("/api/appointments").get_json()["appointments"][0]["status"],
            "Confirmed",
        )

        self.assertEqual(
            self.client.get("/api/patients", query_string={"q": "Asha"}).get_json()[
                "patients"
            ][0]["name"],
            "Asha Patil",
        )
        self.assertEqual(
            self.client.delete(f"/api/appointments/{appointment['id']}").status_code,
            200,
        )

    def test_invalid_appointment_references_are_rejected(self):
        self.register_and_login()
        response = self.client.post(
            "/api/appointments",
            json={
                "patient_id": 999,
                "doctor_id": 999,
                "appointment_date": "2026-10-25",
            },
        )
        self.assertEqual(response.status_code, 404)

    def test_clinical_billing_blood_and_profile_workflows(self):
        self.register_and_login()
        patient = self.client.post(
            "/api/patients", json={"name": "Maya Shah"}
        ).get_json()["patient"]
        doctor = self.client.post(
            "/api/doctors",
            json={"name": "Dr. Iyer", "specialization": "Cardiology"},
        ).get_json()["doctor"]

        record_response = self.client.post(
            "/api/medical-records",
            json={
                "patient_id": patient["id"],
                "doctor_id": doctor["id"],
                "diagnosis": "Hypertension",
                "treatment": "Lifestyle changes",
                "notes": "Follow up in four weeks",
                "visit_date": "2026-10-25",
            },
        )
        self.assertEqual(record_response.status_code, 201)
        self.assertEqual(
            self.client.get("/api/medical-records").get_json()
            ["medical_records"][0]["patient_name"],
            "Maya Shah",
        )

        prescription_response = self.client.post(
            "/api/prescriptions",
            json={
                "patient_id": patient["id"],
                "doctor_id": doctor["id"],
                "medicine": "Medicine A",
                "dosage": "10 mg",
                "frequency": "Once daily",
                "duration": "30 days",
            },
        )
        self.assertEqual(prescription_response.status_code, 201)
        self.assertEqual(
            self.client.get("/api/prescriptions").get_json()
            ["prescriptions"][0]["medicine"],
            "Medicine A",
        )

        bill_response = self.client.post(
            "/api/bills",
            json={
                "patient_id": patient["id"],
                "consultation_charges": 500,
                "treatment_charges": 250,
                "status": "Paid",
            },
        )
        self.assertEqual(bill_response.status_code, 201)
        self.assertEqual(bill_response.get_json()["bill"]["total_amount"], 750)
        self.assertEqual(
            self.client.get("/api/dashboard").get_json()["stats"]["total_revenue"],
            750,
        )
        self.assertEqual(
            self.client.delete(f"/api/patients/{patient['id']}").status_code,
            409,
        )
        self.assertEqual(
            self.client.post(
                "/api/bills",
                json={"patient_id": patient["id"], "consultation_charges": -1},
            ).status_code,
            400,
        )

        stock_response = self.client.post(
            "/api/blood-inventory",
            json={"blood_group": "O+", "units": 8},
        )
        self.assertEqual(stock_response.status_code, 200)
        self.assertEqual(
            self.client.get("/api/blood-inventory", query_string={"q": "O+"})
            .get_json()["blood_inventory"][0]["units"],
            8,
        )

        profile_response = self.client.put(
            "/api/me",
            json={
                "name": "Updated User",
                "email": "updated@example.com",
                "phone": "1112223333",
            },
        )
        self.assertEqual(profile_response.status_code, 200)
        self.assertEqual(
            self.client.get("/api/me").get_json()["user"]["phone"],
            "1112223333",
        )
        self.assertEqual(
            self.client.patch(
                "/api/me/password",
                json={"current_password": "password123", "new_password": "newpass123"},
            ).status_code,
            200,
        )


if __name__ == "__main__":
    unittest.main()
