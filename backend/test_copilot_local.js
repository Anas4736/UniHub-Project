'use strict';
const assert=require('node:assert/strict');
const {buildQuery}=require('./sqlBuilder');
const {sanitizeQuestion,semesterFromQuestion}=require('./aiService');
const faculty={role:'FACULTY',facultyId:'F001'};
const student={role:'STUDENT',studentId:'ST001'};
const base={kind:'students',course:'ALL',subgroup:'ALL',filters:[],pending:'none',sort:'default',direction:'asc',limit:100};
const checks=[
 ['Faculty compound filter uses binds and role scope',()=>{const r=buildQuery({...base,filters:[{field:'attendance_percentage',op:'lt',value:75},{field:'mst_marks',op:'gt',value:20}]},faculty);assert.match(r.sql,/v.faculty_id = :scope_id/);assert.match(r.sql,/v.attendance_percentage < :f0/);assert.match(r.sql,/v.mst_marks > :f1/);assert.equal(r.binds.f0,75);assert.equal(r.binds.scope_id,'F001');assert.equal(r.publicBinds.scope_id,undefined);}],
 ['Student cannot select faculty report',()=>assert.throws(()=>buildQuery(base,student))],
 ['Student own-course scope',()=>assert.match(buildQuery({...base,kind:'courses',course:'MCA102'},student).sql,/v.student_id = :scope_id/)],
 ['Admin blocked',()=>assert.throws(()=>buildQuery(base,{role:'ADMIN'}))],
 ['Injected field blocked',()=>assert.throws(()=>buildQuery({...base,filters:[{field:'x; DELETE',op:'eq',value:1}]},faculty))],
 ['Injected course blocked',()=>assert.throws(()=>buildQuery({...base,course:"MCA102' OR 1=1"},faculty))],
 ['Invalid limits blocked',()=>assert.throws(()=>buildQuery({...base,limit:1000},faculty))],
 ['Out-of-range MST blocked',()=>assert.throws(()=>buildQuery({...base,filters:[{field:'mst_marks',op:'gt',value:90}]},faculty))],
 ['Academic question passes',()=>assert.equal(sanitizeQuestion('Show students with attendance below 75% and MST marks above 20.'),'show students with attendance below 75 percent and mst marks above 20')],
 ['Enrollment identifier blocked',()=>assert.throws(()=>sanitizeQuestion('show student 2026010122'))],
 ['Unrecognized name blocked',()=>assert.throws(()=>sanitizeQuestion('show student Exampleperson'))],
 ['Subgroup summary scoped',()=>assert.match(buildQuery({...base,kind:'groups'},faculty).sql,/GROUP BY v.term_id/)],
 ['Term summary scoped',()=>assert.match(buildQuery({...base,kind:'term'},student).sql,/v_student_term_summary/)],
 ['Pending results use IS NULL',()=>assert.match(buildQuery({...base,kind:'courses',pending:'est_marks'},student).sql,/v.est_marks IS NULL/)],
 ['Extra model property rejected',()=>assert.throws(()=>buildQuery({...base,sql:'DELETE FROM students'},faculty))]
];
checks.push(
 ['sem1 DSF normalized',()=>assert.equal(sanitizeQuestion('show my sem1 DSF MST marks'),'show my semester 1 dsf mst marks')],
 ['First semester normalized',()=>assert.equal(semesterFromQuestion(sanitizeQuestion('How much did I score in DSF in first semester?')),1)],
 ['Spoken semester normalized',()=>assert.equal(semesterFromQuestion(sanitizeQuestion('Show my semester one DSF MST marks')),1)],
 ['Spoken thresholds normalized',()=>assert.equal(sanitizeQuestion('Show students with attendance below seventy-five percent and MST marks above twenty'),'show students with attendance below 75 percent and mst marks above 20')],
 ['Spaced course acronym',()=>assert.equal(sanitizeQuestion('What is my D S F attendance?'),'what is my dsf attendance')],
 ['Spaced course code',()=>assert.equal(sanitizeQuestion('Show my M C A 109 marks'),'show my MCA109 marks')],
 ['Semester is an actual SQL bind',()=>{const r=buildQuery({...base,kind:'courses',course:'MCA109',semester:1},student);assert.match(r.sql,/v.curriculum_semester = :semester/);assert.equal(r.binds.semester,1);assert.equal(r.binds.course,'MCA109');assert.equal(r.binds.scope_id,'ST001');}],
 ['Faculty semester rejected',()=>assert.throws(()=>buildQuery({...base,semester:1},faculty))],
 ['Term aggregate semester rejected',()=>assert.throws(()=>buildQuery({...base,kind:'term',semester:1},student))],
 ['Invalid semester rejected',()=>assert.throws(()=>sanitizeQuestion('show my sem9 marks'))],
 ['Multiple semester constraints rejected',()=>assert.throws(()=>sanitizeQuestion('show my sem1 and sem2 marks'))],
 ['Semester range rejected',()=>assert.throws(()=>sanitizeQuestion('show my semester 1 to 2 marks'))],
 ['Raw SQL still rejected',()=>assert.throws(()=>sanitizeQuestion('SELECT * FROM students'))],
 ['Email still rejected',()=>assert.throws(()=>sanitizeQuestion('show marks for example@example.com'))],
 ['Internal student ID blocked',()=>assert.throws(()=>sanitizeQuestion('show marks for ST001'))],
 ['Spoken digit sequence blocked',()=>assert.throws(()=>sanitizeQuestion('show marks for two zero two six zero one zero one two two'))]
);
for(const [name,test] of checks){test();console.log('PASS:',name);}console.log(`${checks.length} local tests passed (no Gemini or Oracle calls).`);
