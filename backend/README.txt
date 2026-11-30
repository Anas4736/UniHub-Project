UniHub Phase 3B - AI SQL Copilot backend

1. Back up server.js. Copy the four .js files here into UniHub/backend.
2. In existing server.js, locate app.use((error, req, res, next) => {
   Immediately ABOVE that line, insert:

require('./copilotRoutes').registerCopilot(app, { requireAuth, requireRole, query });

   Do not insert inside the error handler. Do not replace db.js, .env or the server.
3. In the backend terminal run node test_copilot_local.js (15 offline tests).
4. Stop and restart node server.js. Log in again because sessions are in memory.
5. In a separate PowerShell terminal, log in using your existing demo account:

$secret = Read-Host "Password" -AsSecureString
$password = [System.Net.NetworkCredential]::new("", $secret).Password
$body = @{loginName="f001";password=$password} | ConvertTo-Json
Invoke-RestMethod -Uri "http://localhost:5000/api/auth/login" -Method POST -ContentType "application/json" -Body $body -SessionVariable session
Remove-Variable password, body, secret

$body = @{question="Show students with attendance below 75% and MST marks above 20."} | ConvertTo-Json
Invoke-RestMethod -Uri "http://localhost:5000/api/ai/query" -Method POST -ContentType "application/json" -Body $body -WebSession $session | ConvertTo-Json -Depth 8

API: POST /api/ai/query, JSON {question: string}, cookie authentication. Student and faculty only.
Response: data.model, plan, sql, parameters (without scope identity), scope, columns, rows, rowCount, limit, possiblyTruncated, aiMs, sqlMs, totalMs, simulatedAcademicRecords.
No credentials or database records are sent to Gemini. The question is restricted locally to academic vocabulary, known course/group codes and numeric thresholds. Do not type personal names or identifiers, even if a word coincides with permitted vocabulary. Questions outside this vocabulary are rejected. No AI-generated SQL is executed. Only static SELECT structures with validated predicates and bind parameters are used. Results may contain private data; do not share publicly.
The engine is limited to supported English course/term/student enrollment and subgroup queries, not arbitrary SQL or general chat. AI interpretation may still be incorrect; review the displayed query plan and SQL. Rows are capped at 100. Faculty ranking is by enrollment, not across all students' full programmes. Group averages are means of available course percentages. Only current six seeded course codes and five subgroups are recognized. The rate guard is per server process, not a persistent daily quota. Live Gemini structured output and Oracle SQL execution must be verified locally.
