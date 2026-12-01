# UniHub

**Academic management portal with attendance planning and an AI SQL Copilot**

[Live application](https://unihub-project.onrender.com/) · [Deployment guide](./DEPLOYMENT.md)

UniHub brings attendance, assessments, timetables, and course resources into one portal. Students can see whether an attendance target is still within reach. Faculty can review performance across the courses they teach. Administrators maintain faculty records and oversee the academic catalog. All three dashboards use the same Oracle database, with access determined by the signed-in user’s role.

## Dashboards

| Role | Capabilities |
| --- | --- |
| **Student** | Track attendance by course, review assessment results, check the timetable, access learning resources, and explore attendance scenarios. |
| **Faculty** | Review assigned courses, class sessions, and assessments. Filter enrolled students by cohort and compare attendance and academic performance. |
| **Administrator** | Browse students, courses, and term-specific offerings. Create, update, and delete faculty records subject to database integrity constraints. |

## Attendance What-If Planner

The planner answers a practical question: **“Can I still reach my attendance target before the term ends?”** It uses recorded attendance, the student’s proposed scenario, and the number of scheduled units remaining.

| Scenario | Attended / held | Attendance |
| --- | ---: | ---: |
| Current record | 14 / 20 | 70.0% |
| Attend the next three units | 17 / 23 | 73.9% |
| Attend the next four units | 18 / 24 | 75.0% |

In this example, reaching 75% requires four more attended units. If only three remain on the timetable, the planner flags the target as unreachable this term. Students can explore different scenarios while preserving their recorded attendance.

## AI SQL Copilot

> “Show my courses with attendance below 75 percent.”

Students and faculty can ask questions about the academic records available to them. Google Gemini interprets the question, Express validates the request, and Oracle supplies the results.

1. **Interpret the question.** Gemini identifies the requested fields, filters, and ordering and returns a structured query plan.
2. **Build the query.** The backend checks the plan against approved reporting views and fields, applies the user’s access scope, and builds parameterized SQL.
3. **Inspect the answer.** The Copilot displays the matching records alongside the query plan and SQL, so users can trace an answer back to the database.

## Architecture

| Layer | Technologies | Responsibility |
| --- | --- | --- |
| **Frontend** | React, Vite, React Router, Axios, Recharts | Role-specific dashboards, navigation, charts, and API requests |
| **Backend** | Node.js, Express, node-oracledb | Session management, role checks, request validation, and database access |
| **Database** | Oracle SQL, PL/SQL | Academic records, reporting views, integrity constraints, and attendance calculations |
| **AI integration** | Google Gemini | Interpretation of natural-language academic questions |

The database contains **16 relational tables, 6 reporting views, and 9 PL/SQL objects**. A course offering connects a course to a specific term and teaching assignment. Enrollments link students to that offering, class sessions provide the basis for attendance, and assessments organize marks. This structure supports both individual student summaries and faculty-level reporting.

## Authentication and access

UniHub verifies passwords with **scrypt** and uses an **HTTP-only session cookie** to identify the signed-in user. Express checks the session and required role before serving protected requests. Student queries are scoped to the student’s own records, and faculty queries are scoped to their teaching assignments.

## Repository

| Path | Contents |
| --- | --- |
| [`frontend/`](./frontend/) | React application, dashboards, charts, and Copilot interface |
| [`backend/`](./backend/) | Express API, authentication, Oracle integration, and Copilot query builder |
| [`DEPLOYMENT.md`](./DEPLOYMENT.md) | Configuration and deployment instructions for Render |

## Project team

**Sudhanshu Singh · Mohd Anas · Sumayah Lateef**

MCA102 · Database Management Systems  
Thapar Institute of Engineering & Technology · Academic Session 2026–27

*UniHub is an academic prototype. Attendance and assessment records are simulated for demonstration.*
