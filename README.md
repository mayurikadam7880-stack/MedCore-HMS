# MedCore HMS – Hospital Management System

## 1. Project Overview

MedCore HMS is a web-based Hospital Management System designed to simplify and manage hospital operations through a user-friendly interface. It helps manage patients, doctors, appointments, medical records, prescriptions, billing, and blood bank inventory.

The system provides a centralized platform for organizing hospital information and improving administrative efficiency.

## 2. Objectives

- To simplify hospital management operations.
- To manage patient and doctor information.
- To organize appointments and medical records.
- To manage prescriptions, billing, and blood bank inventory.
- To provide a user-friendly dashboard for hospital administration.

## 3. Features

- **User Authentication:** Registration and login.
- **Dashboard:** Overview of patients, doctors, appointments, and revenue.
- **Patient Management:** Manage patient information.
- **Doctor Management:** Manage doctor details and specializations.
- **Appointment Management:** Schedule and manage appointments.
- **Medical Records:** Maintain patient medical information.
- **Prescription Management:** Organize prescription details.
- **Billing Management:** Manage bills and payment information.
- **Blood Bank Management:** View blood groups and manage available stock.
- **Profile & Settings:** Manage user profile information.

*Note: Include only the features that are implemented and working in your current project.*

## 4. Technologies Used

**Frontend**
- React.js
- HTML
- CSS
- JavaScript

**Backend**
- Python
- Flask
- Flask-CORS

**Database**
- SQLite

## 5. Project Structure

```text
MedCore-HMS/
├── app.py
├── database.db
├── requirements.txt
└── frontend/
    ├── package.json
    ├── index.html
    └── src/
        ├── App.jsx
        ├── components/
        └── ...
```

*The structure above is illustrative. Adjust it to match your actual project folders and files.*

## 6. How to Run the Project

### Step 1: Start the Flask Backend

Open a terminal in the `MedCore-HMS` folder.

```bash
py -m pip install flask flask-cors
py app.py
```

The backend runs at:

`http://127.0.0.1:5000`

### Step 2: Start the React Frontend

Open a second terminal.

```bash
cd frontend
npm install
npm run dev
```

Open the local URL displayed in the terminal, such as `http://localhost:5173`.

## 7. Future Enhancements

- Role-based access for administrators, doctors, and staff.
- Advanced search and filtering.
- PDF reports and invoices.
- Dashboard charts and analytics.
- Cloud deployment and automated database backups.

## 8. Conclusion

MedCore HMS is developed to provide a convenient and organized way to manage hospital operations. The project combines React, Flask, and SQLite to create a web-based hospital management application.



# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.


