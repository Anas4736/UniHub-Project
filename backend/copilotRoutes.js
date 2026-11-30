'use strict';
const {sanitizeQuestion,interpretQuestion,semesterFromQuestion}=require('./aiService');
const {buildQuery}=require('./sqlBuilder');
const {performance}=require('node:perf_hooks');
// In-memory demo guard: at most 10 AI calls per rolling minute across this server;
// no automatic retries. Oracle role checks are performed on every request.
function registerCopilot(app,{requireAuth,requireRole,query}){
  let calls=[]; const busy=new Set();
  app.post('/api/ai/query',requireAuth,requireRole('STUDENT','FACULTY'),async(req,res)=>{
    let safe;
    try{safe=sanitizeQuestion(req.body?.question);}catch{return res.status(400).json({success:false,message:'Use a short academic question without names, IDs or unsupported words. Try a course code and attendance or marks thresholds.'});}
    const now=Date.now(); calls=calls.filter(t=>now-t<60000);
    const uid=req.user.userId;
    if(calls.length>=10||busy.has(uid)) return res.status(429).json({success:false,message:'AI request limit reached or another search is running. Try again shortly.'});
    calls.push(now); busy.add(uid);
    const started=performance.now();
    try{
      const interpreted=await interpretQuestion(safe,req.user.role);
      // Semester is taken from locally normalized input, never from model output.
      const semester=semesterFromQuestion(safe);
      if (!interpreted || Object.hasOwn(interpreted,'semester')) return res.status(422).json({success:false,message:'Unsupported query interpretation. Try a more specific question.'});
      const plan=semester===null?interpreted:{...interpreted,semester};
      let built;
      try{built=buildQuery(plan,req.user);}catch{return res.status(422).json({success:false,message:'This question could not be represented as a supported academic query. Try a more specific question.'});}
      const aiMs=Math.round(performance.now()-started);
      const dbStarted=performance.now();
      const rows=await query(built.sql,built.binds);
      const sqlMs=Math.round(performance.now()-dbStarted);
      return res.json({success:true,data:{model:process.env.GEMINI_MODEL,plan,sql:built.sql,parameters:built.publicBinds,scope:built.scope,columns:rows.length?Object.keys(rows[0]):[],rows,rowCount:rows.length,limit:plan.limit,possiblyTruncated:rows.length===plan.limit,aiMs,sqlMs,totalMs:Math.round(performance.now()-started),simulatedAcademicRecords:true}});
    }catch(error){
      const status=Number(error.status||error.code);
      console.error('Copilot operation failed:',status||error.name);
      if(status===429)return res.status(429).json({success:false,message:'Gemini quota reached. Try again later.'});
      return res.status(502).json({success:false,message:'AI interpretation or database execution failed. Please retry.'});
    }finally{busy.delete(uid);}
  });
}
module.exports={registerCopilot};
