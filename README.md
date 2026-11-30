# 🎓 UniHub

**A centralized academic management system with an AI SQL Copilot**

UniHub helps students answer questions like *“How many classes do I need to attend to reach 75%?”* Faculty can explore attendance and results across the courses they teach, while administrators manage faculty records and browse the academic catalog. All three dashboards draw from the same Oracle database.

[Explore the dashboards](#three-dashboards) · [Try the planner](#attendance-what-if-planner) · [Run locally](#run-locally) · [Deploy on Render](./DEPLOYMENT.md)

## Three dashboards

| Role | What you can do |
| --- | --- |
| 🎒 **Student** | View your timetable, course resources, attendance and assessment results. Test an attendance scenario or ask the Copilot about your courses. |
| 📊 **Faculty** | Explore assigned courses, enrolled students, assessments and class sessions. Compare attendance and performance across a selected cohort, or query your teaching data with the Copilot. |
| 🗂️ **Admin** | Browse students, courses and term-specific course offerings. Create, edit and delete faculty records, subject to database constraints. |

## Attendance What-If Planner

Suppose you have attended **14 of 20** class units. Your attendance is **70%**. Attending the next three brings you to **17/23 (73.9%)**. Attending four brings you to **18/24 (75%)**.

The planner performs this calculation for an enrolled course. Enter a target percentage and the future units you expect to attend or miss. Oracle functions calculate the projected percentage, how many more units you need and how many you can miss. UniHub also checks the remaining timetable. If only three units remain in the example above, it flags 75% as unreachable this term. Trying a scenario leaves your attendance record intact.

## AI SQL Copilot

> Show my courses with attendance below 75 percent.

1. **Interpret** — Gemini translates the question into a structured plan with the requested fields, filters and ordering.
2. **Validate** — Express checks the plan against the allowed reporting views and fields, then builds a parameterized query scoped to the signed-in student or faculty member.
3. **Inspect** — Oracle returns matching records. The interface displays the rows alongside the query plan and SQL, so you can see how the answer was obtained.

## How the pieces fit together

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Web interface | React, Vite, React Router, Axios, Recharts | Role-specific navigation, API requests and academic charts |
| API and sessions | Node.js, Express, node-oracledb | Verify passwords with scrypt, issue an HTTP-only session cookie, enforce role checks and manage pooled Oracle connections |
| Academic records | Oracle SQL and PL/SQL | **16 tables**, **6 reporting views** and **9 PL/SQL objects** connect enrollments, teaching sessions, attendance, assessments and marks |
| Question interpretation | Google Gemini | Convert supported academic questions into plans for the API to validate |

A course offering ties a course to a particular teaching context. Enrollments identify its students, dated sessions supply attendance units, and assessments supply marks. That shared structure lets the same attendance records support both a student's course summary and a faculty member's cohort analysis.

## Run locally

**Prerequisites** — Install Node.js and npm, and have access to an Oracle schema initialized for UniHub. The SQL setup scripts are supplied with the academic project package. For a fresh demo schema, run scripts **01 through 06** in numerical order to create the tables, seed demonstration records, build reporting views and install the PL/SQL objects.

Clone the repository:

```bash
git clone https://github.com/Anas4736/UniHub-Project.git
cd UniHub-Project
```

Create `backend/.env` using your own connection details. The last two settings enable the SQL Copilot.

```dotenv
DB_USER=your_oracle_username
DB_PASSWORD=your_oracle_password
DB_CONNECTION_STRING=your_oracle_connect_string
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=your_enabled_gemini_model
```

**Terminal 1 · Start the API** from the repository root.

```bash
cd backend
npm install
node server.js
```

**Terminal 2 · Start the frontend** from the repository root.

```bash
cd frontend
npm install
npm run dev
```

Open [localhost:3000](http://localhost:3000) and sign in with a UniHub account provisioned in your Oracle schema. During development, Vite forwards requests under `/api` to Express on port `5000`. To check the backend separately, open the [API health endpoint](http://localhost:5000/api/health).

## Project team

**Mohd Anas · Sudhanshu Singh · Sumayah Lateef**  
MCA102 — Database Management Systems, Thapar Institute of Engineering & Technology

*UniHub is an academic prototype. Attendance and marks are simulated for demonstration.*
