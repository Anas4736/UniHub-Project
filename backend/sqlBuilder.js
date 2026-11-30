'use strict';
const COURSES = ['MCA102','MCA103','MCA105','MCA109','MCA207','MCA302'];
const GROUPS = ['1MC1','1MC2','1MC3','1MC4','1MC5'];
const METRICS = {attendance_percentage:100,mst_marks:30,quiz_marks:15,est_marks:40,practical_marks:15,published_percentage:100};
const OPS = {lt:'<',lte:'<=',gt:'>',gte:'>=',eq:'='};
const fail = () => { throw new Error('UNSUPPORTED_PLAN'); };
const oneOf = (v, items) => items.includes(v);
const exact = (o, keys) => o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length === keys.length && keys.every(k => Object.hasOwn(o,k));
function buildQuery(plan,user) {
  const student = user?.role === 'STUDENT';
  if ((!student && user?.role !== 'FACULTY') || !(student ? user.studentId : user.facultyId)) fail();
  const keys=['kind','course','subgroup','filters','pending','sort','direction','limit'];
  const hasSemester=!!plan && Object.hasOwn(plan,'semester');
  if (!exact(plan,hasSemester?[...keys,'semester']:keys)) fail();
  if (hasSemester && (!student || plan.kind!=='courses' || !Number.isInteger(plan.semester) || plan.semester<1 || plan.semester>4)) fail();
  if (!oneOf(plan.kind, student ? ['courses','term'] : ['students','groups'])) fail();
  if (!oneOf(plan.course,['ALL',...COURSES]) || !oneOf(plan.subgroup,['ALL',...GROUPS])) fail();
  if (student && plan.subgroup !== 'ALL') fail();
  if (!Array.isArray(plan.filters) || plan.filters.length > 4) fail();
  if (!oneOf(plan.pending,['none','mst_marks','quiz_marks','est_marks','practical_marks'])) fail();
  if (!oneOf(plan.sort,['default',...Object.keys(METRICS)]) || !oneOf(plan.direction,['asc','desc'])) fail();
  if (!Number.isInteger(plan.limit) || plan.limit < 1 || plan.limit > 100) fail();
  const binds = {scope_id:student ? user.studentId : user.facultyId, row_limit:plan.limit};
  const where = [student ? 'v.student_id = :scope_id' : 'v.faculty_id = :scope_id'];
  if (hasSemester) {where.push('v.curriculum_semester = :semester'); binds.semester=plan.semester;}
  if (plan.course !== 'ALL') {where.push('v.course_code = :course'); binds.course=plan.course;}
  if (plan.subgroup !== 'ALL') {where.push('v.subgroup_code = :subgroup'); binds.subgroup=plan.subgroup;}
  plan.filters.forEach((f,i)=>{
    if (!exact(f,['field','op','value']) || !Object.hasOwn(METRICS,f.field) || !Object.hasOwn(OPS,f.op) || typeof f.value !== 'number' || !Number.isFinite(f.value) || f.value<0 || f.value>METRICS[f.field]) fail();
    where.push(`v.${f.field} ${OPS[f.op]} :f${i}`); binds[`f${i}`]=f.value;
  });
  if (plan.pending !== 'none') where.push(`v.${plan.pending} IS NULL`);
  let select, from, group='', order;
  if (plan.kind === 'term') {
    if (plan.course !== 'ALL' || plan.filters.length || plan.pending !== 'none' || plan.sort !== 'default') fail();
    select='v.term_id, v.course_count, v.registered_credits, v.held_units, v.attended_units, v.overall_attendance, v.sgpa';
    from='v_student_term_summary v'; order='v.term_id DESC';
  } else if (plan.kind === 'groups') {
    if (!['default','attendance_percentage','mst_marks'].includes(plan.sort)) fail();
    select='v.term_id, v.course_code, v.course_name, v.subgroup_code, COUNT(*) AS enrollment_count, ROUND(AVG(v.attendance_percentage),2) AS average_attendance, ROUND(AVG(v.mst_marks),2) AS average_mst_marks';
    from='v_faculty_student_summary v'; group=' GROUP BY v.term_id, v.course_code, v.course_name, v.subgroup_code';
    order=(plan.sort==='default'?'':`${plan.sort==='mst_marks'?'average_mst_marks':'average_attendance'} ${plan.direction.toUpperCase()} NULLS LAST, `)+'v.term_id DESC, v.course_code, v.subgroup_code';
  } else {
    from=student?'v_student_course_summary v':'v_faculty_student_summary v';
    select=(student?'':'v.student_name, v.subgroup_code, ')+'v.term_id, v.course_code, v.course_name, v.attendance_percentage, v.held_units, v.attended_units, v.planned_units, v.mst_marks, v.quiz_marks, v.est_marks, v.practical_marks, v.published_percentage, v.credits';
    if (plan.sort!=='default') where.push(`v.${plan.sort} IS NOT NULL`);
    order=(plan.sort==='default'?'':`v.${plan.sort} ${plan.direction.toUpperCase()} NULLS LAST, `)+'v.term_id DESC, v.course_code, v.enrollment_id';
  }
  const sql=`SELECT * FROM (\n  SELECT ${select}\n  FROM ${from}\n  WHERE ${where.join('\n    AND ')}${group}\n  ORDER BY ${order}\n) WHERE ROWNUM <= :row_limit`;
  const {scope_id,...publicBinds}=binds;
  return {sql,binds,publicBinds,scope:student?'Your own academic records':'Your assigned course offerings'};
}
module.exports={buildQuery,COURSES,GROUPS,METRICS};
