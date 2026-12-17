import { Hono } from 'hono';
import { cors } from 'hono/cors';

type Env = { DB: D1Database; JWT_SECRET?: string };
type Role = 'admin' | 'patient';
type AuthUser = { id: number; name: string; email: string; role: Role };
type Vars = { user?: AuthUser };
const app = new Hono<{ Bindings: Env; Variables: Vars }>();

app.use('*', cors({ origin: (o) => o ?? '*', allowMethods: ['GET','POST','PUT','PATCH','DELETE','OPTIONS'], allowHeaders: ['Content-Type','Authorization'] }));
app.use('*', async (c, next) => { await next();
  c.header('X-Content-Type-Options','nosniff'); c.header('X-Frame-Options','DENY');
  c.header('Referrer-Policy','strict-origin-when-cross-origin'); });

/* crypto: PBKDF2-SHA256 (100k, salt) + HMAC JWT — WebCrypto only */
const enc = new TextEncoder();
const b64 = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf as ArrayBuffer)));
const unb64 = (s: string) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0));
const b64url = (s: string) => btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64url = (s: string) => atob(s.replace(/-/g,'+').replace(/_/g,'/'));
async function hashPassword(pw: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name:'PBKDF2', salt, iterations:100_000, hash:'SHA-256' }, key, 256);
  return `pbkdf2$100000$${b64(salt)}$${b64(bits)}`;
}
async function verifyPassword(pw: string, stored: string) {
  const p = stored.split('$'); if (p.length !== 4 || p[0] !== 'pbkdf2') return false;
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name:'PBKDF2', salt:unb64(p[2]), iterations:parseInt(p[1],10), hash:'SHA-256' }, key, 256);
  const exp = unb64(p[3]); const act = new Uint8Array(bits);
  if (exp.length !== act.length) return false;
  let d = 0; for (let i=0;i<exp.length;i++) d |= exp[i]^act[i]; return d === 0;
}
async function signToken(u: AuthUser, secret: string) {
  const h = b64url(JSON.stringify({alg:'HS256',typ:'JWT'}));
  const pl = b64url(JSON.stringify({sub:u.id,name:u.name,email:u.email,role:u.role,exp:Math.floor(Date.now()/1000)+7*24*3600}));
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), {name:'HMAC',hash:'SHA-256'}, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(`${h}.${pl}`));
  return `${h}.${pl}.${b64(sig).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}`;
}
async function verifyToken(token: string, secret: string): Promise<AuthUser|null> {
  const p = token.split('.'); if (p.length !== 3) return null;
  try {
    const key = await crypto.subtle.importKey('raw', enc.encode(secret), {name:'HMAC',hash:'SHA-256'}, false, ['verify']);
    const ok = await crypto.subtle.verify('HMAC', key, unb64(p[2].replace(/-/g,'+').replace(/_/g,'/')), enc.encode(`${p[0]}.${p[1]}`));
    if (!ok) return null;
    const pl = JSON.parse(unb64url(p[1]));
    if (!pl.sub || pl.exp < Math.floor(Date.now()/1000)) return null;
    return { id:pl.sub, name:pl.name, email:pl.email, role:pl.role };
  } catch { return null; }
}
const secret = (c: any): string => { if (!c.env.JWT_SECRET) throw new Error('JWT_SECRET is not configured'); return c.env.JWT_SECRET; };
app.use('/api/*', async (c:any, next:any) => {
  const h = c.req.header('Authorization') || '';
  if (h.startsWith('Bearer ')) {
    const u = await verifyToken(h.slice(7), secret(c));
    if (u) { const row:any = await c.env.DB.prepare('SELECT id,name,email,role,is_active FROM users WHERE id=?').bind(u.id).first();
      if (row && row.is_active===1) c.set('user',{id:row.id,name:row.name,email:row.email,role:row.role}); }
  }
  await next();
});
const requireAuth = async (c:any,next:any)=>{ if(!c.get('user')) return c.json({error:'Please log in to continue.'},401); await next(); };
const requireAdmin = async (c:any,next:any)=>{ const u=c.get('user');
  if(!u) return c.json({error:'Please log in to continue.'},401);
  if(u.role!=='admin') return c.json({error:'Admin access required.'},403); await next(); };
const hits = new Map<string,number[]>();
const rateLimit = async (c:any,next:any)=>{ const ip=c.req.header('CF-Connecting-IP')||'local'; const now=Date.now();
  const arr=(hits.get(ip)||[]).filter(t=>now-t<60_000);
  if(arr.length>=40) return c.json({error:'Too many attempts. Try again in a minute.'},429);
  arr.push(now); hits.set(ip,arr); await next(); };

const emailOk=(e:unknown)=>typeof e==='string'&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)&&e.length<=160;
const str=(v:unknown,min:number,max:number)=>typeof v==='string'&&v.trim().length>=min&&v.trim().length<=max;
const slugify=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80)||'doctor';
async function body(c:any){ try{return await c.req.json();}catch{return {};} }
async function log(db:D1Database,uid:number|null,action:string,entity='',eid:number|null=null){
  try{await db.prepare('INSERT INTO activity_log (user_id,action,entity,entity_id) VALUES (?,?,?,?)').bind(uid,action,entity,eid).run();}catch{} }
const pageParams=(q:any,def=9,max=50)=>{const page=Math.max(1,parseInt(q.page||'1',10)||1);
  const limit=Math.min(max,Math.max(1,parseInt(q.limit||String(def),10)||def)); return {page,limit,offset:(page-1)*limit};};
const paged=(data:any[],total:number,page:number,limit:number)=>({data,page,limit,total,pages:Math.max(1,Math.ceil(total/limit))});

const DAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
function slotsFor(avail:any[]): string[] {
  const out:string[]=[];
  for(const a of avail){ let [h,m]=a.start_time.split(':').map(Number); const [eh,em]=a.end_time.split(':').map(Number);
    const step=a.slot_minutes||30;
    while(h*60+m+step<=eh*60+em){ out.push(`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`); m+=step; h+=Math.floor(m/60); m%=60; } }
  return [...new Set(out)].sort();
}
async function doctorWithAvail(db:D1Database, rows:any[]){
  if(!rows.length) return rows;
  const ids=rows.map(r=>r.id); const ph=ids.map(()=>'?').join(',');
  const av=await db.prepare(`SELECT * FROM doctor_availability WHERE doctor_id IN (${ph}) ORDER BY day_of_week,start_time`).bind(...ids).all();
  for(const r of rows){ r.availability=(av.results as any[]).filter(a=>a.doctor_id===r.id)
    .map(a=>({...a,day_name:DAYS[a.day_of_week]})); r.is_active=!!r.is_active; }
  return rows;
}
const DOC_SELECT=`SELECT d.*, dep.name AS department_name, dep.slug AS department_slug
  FROM doctors d JOIN departments dep ON dep.id=d.department_id`;
const APPT_SELECT=`SELECT a.*, doc.name AS doctor_name, doc.specialization, dep.name AS department_name,
  u.name AS patient_name, u.email AS patient_email, u.phone AS patient_phone
  FROM appointments a JOIN doctors doc ON doc.id=a.doctor_id
  JOIN departments dep ON dep.id=a.department_id JOIN users u ON u.id=a.patient_id`;

app.get('/api/health',(c)=>c.json({ok:true,service:'shifacare-api'}));
app.get('/api/meta',async(c)=>{
  const stats:any=await c.env.DB.prepare(`SELECT
    (SELECT COUNT(*) FROM doctors WHERE is_active=1) AS doctors,
    (SELECT COUNT(*) FROM departments WHERE is_active=1) AS departments,
    (SELECT COUNT(*) FROM users WHERE role='patient') AS patients,
    (SELECT COUNT(*) FROM appointments WHERE status IN ('confirmed','completed')) AS appointments`).first();
  return c.json({stats});
});

/* auth */
app.post('/api/auth/register',rateLimit,async(c)=>{
  const b=await body(c);
  if(!str(b.name,2,80)) return c.json({error:'Name must be 2-80 characters.'},400);
  if(!emailOk(b.email)) return c.json({error:'Enter a valid email address.'},400);
  if(typeof b.password!=='string'||b.password.length<8) return c.json({error:'Password must be at least 8 characters.'},400);
  if(b.gender && !['female','male','other'].includes(b.gender)) return c.json({error:'Invalid gender.'},400);
  const email=b.email.trim().toLowerCase();
  if(await c.env.DB.prepare('SELECT id FROM users WHERE email=?').bind(email).first())
    return c.json({error:'An account with this email already exists.'},409);
  const res=await c.env.DB.prepare(`INSERT INTO users (name,email,password_hash,role,phone,gender,date_of_birth,blood_group,address)
    VALUES (?,?,?,'patient',?,?,?,?,?)`).bind(b.name.trim(),email,await hashPassword(b.password),
    b.phone?String(b.phone).slice(0,30):null,b.gender||null,b.date_of_birth||null,
    b.blood_group?String(b.blood_group).slice(0,5):null,b.address?String(b.address).slice(0,300):null).run();
  const user:AuthUser={id:Number(res.meta.last_row_id),name:b.name.trim(),email,role:'patient'};
  await log(c.env.DB,user.id,'register','user',user.id);
  return c.json({token:await signToken(user,secret(c)),user},201);
});
app.post('/api/auth/login',rateLimit,async(c)=>{
  const b=await body(c);
  if(!emailOk(b.email)||typeof b.password!=='string') return c.json({error:'Enter your email and password.'},400);
  const row:any=await c.env.DB.prepare('SELECT * FROM users WHERE email=?').bind(b.email.trim().toLowerCase()).first();
  if(!row||!(await verifyPassword(b.password,row.password_hash))) return c.json({error:'Invalid email or password.'},401);
  if(row.is_active!==1) return c.json({error:'This account has been deactivated. Contact the clinic.'},403);
  const user:AuthUser={id:row.id,name:row.name,email:row.email,role:row.role};
  await log(c.env.DB,user.id,'login','user',user.id);
  return c.json({token:await signToken(user,secret(c)),user});
});
app.post('/api/auth/logout',requireAuth,async(c)=>c.json({ok:true}));
app.get('/api/auth/me',requireAuth,async(c)=>{
  const u=c.get('user') as AuthUser;
  const row:any=await c.env.DB.prepare('SELECT id,name,email,role,phone,gender,date_of_birth,blood_group,address,created_at FROM users WHERE id=?').bind(u.id).first();
  return c.json({user:row});
});
app.patch('/api/auth/me',requireAuth,async(c)=>{
  const u=c.get('user') as AuthUser; const b=await body(c);
  if(b.name!==undefined&&!str(b.name,2,80)) return c.json({error:'Name must be 2-80 characters.'},400);
  if(b.gender&&!['female','male','other'].includes(b.gender)) return c.json({error:'Invalid gender.'},400);
  const row:any=await c.env.DB.prepare('SELECT * FROM users WHERE id=?').bind(u.id).first();
  await c.env.DB.prepare(`UPDATE users SET name=?,phone=?,gender=?,date_of_birth=?,blood_group=?,address=?,updated_at=datetime('now') WHERE id=?`)
    .bind(b.name?.trim()??row.name,b.phone??row.phone,b.gender??row.gender,b.date_of_birth??row.date_of_birth,
      b.blood_group??row.blood_group,b.address??row.address,u.id).run();
  return c.json({ok:true,message:'Profile updated.'});
});

/* departments & doctors (public) */
app.get('/api/departments',async(c)=>{
  const q=c.req.query(); const {page,limit,offset}=pageParams(q,12);
  const where=['dep.is_active=1']; const binds:any[]=[];
  if(q.search){where.push('(dep.name LIKE ? OR dep.description LIKE ?)');binds.push(`%${q.search}%`,`%${q.search}%`);}
  const w=where.join(' AND ');
  const total:any=await c.env.DB.prepare(`SELECT COUNT(*) n FROM departments dep WHERE ${w}`).bind(...binds).first();
  const rows=await c.env.DB.prepare(`SELECT dep.*,(SELECT COUNT(*) FROM doctors d WHERE d.department_id=dep.id AND d.is_active=1) AS doctor_count
    FROM departments dep WHERE ${w} ORDER BY dep.name LIMIT ? OFFSET ?`).bind(...binds,limit,offset).all();
  return c.json(paged(rows.results as any[],total.n,page,limit));
});
app.get('/api/departments/:slug',async(c)=>{
  const row:any=await c.env.DB.prepare('SELECT * FROM departments WHERE slug=? AND is_active=1').bind(c.req.param('slug')).first();
  if(!row) return c.json({error:'Department not found.'},404);
  const docs=await c.env.DB.prepare(`${DOC_SELECT} WHERE d.department_id=? AND d.is_active=1 ORDER BY d.rating DESC`).bind(row.id).all();
  row.doctors=await doctorWithAvail(c.env.DB,docs.results as any[]);
  return c.json({data:row});
});
app.get('/api/doctors',async(c)=>{
  const q=c.req.query(); const {page,limit,offset}=pageParams(q,9);
  const where=['d.is_active=1']; const binds:any[]=[];
  if(q.search){where.push('(d.name LIKE ? OR d.specialization LIKE ? OR dep.name LIKE ?)');const s=`%${q.search}%`;binds.push(s,s,s);}
  if(q.department_id){where.push('d.department_id=?');binds.push(+q.department_id);}
  if(q.department){where.push('dep.slug=?');binds.push(q.department);}
  if(q.max_fee){where.push('d.fee<=?');binds.push(+q.max_fee);}
  if(q.min_experience){where.push('d.experience_years>=?');binds.push(+q.min_experience);}
  if(q.day!==undefined&&q.day!==''){where.push('EXISTS (SELECT 1 FROM doctor_availability av WHERE av.doctor_id=d.id AND av.day_of_week=?)');binds.push(+q.day);}
  const sorts:Record<string,string>={rating:'d.rating DESC',fee_asc:'d.fee ASC',fee_desc:'d.fee DESC',experience:'d.experience_years DESC',name:'d.name ASC'};
  const order=sorts[q.sort||'rating']||sorts.rating; const w=where.join(' AND ');
  const total:any=await c.env.DB.prepare(`SELECT COUNT(*) n FROM doctors d JOIN departments dep ON dep.id=d.department_id WHERE ${w}`).bind(...binds).first();
  const rows=await c.env.DB.prepare(`${DOC_SELECT} WHERE ${w} ORDER BY ${order} LIMIT ? OFFSET ?`).bind(...binds,limit,offset).all();
  return c.json(paged(await doctorWithAvail(c.env.DB,rows.results as any[]),total.n,page,limit));
});
app.get('/api/doctors/:slug',async(c)=>{
  const row:any=await c.env.DB.prepare(`${DOC_SELECT} WHERE d.slug=? AND d.is_active=1`).bind(c.req.param('slug')).first();
  if(!row) return c.json({error:'Doctor not found.'},404);
  const [full]=await doctorWithAvail(c.env.DB,[row]);
  const rel=await c.env.DB.prepare(`${DOC_SELECT} WHERE d.department_id=? AND d.id<>? AND d.is_active=1 LIMIT 3`).bind(row.department_id,row.id).all();
  full.related=await doctorWithAvail(c.env.DB,rel.results as any[]);
  return c.json({data:full});
});
app.get('/api/doctors/:id/slots',async(c)=>{
  const id=+c.req.param('id'); const date=c.req.query('date')||'';
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)) return c.json({error:'Provide date as YYYY-MM-DD.'},400);
  const doc:any=await c.env.DB.prepare('SELECT id,name FROM doctors WHERE id=? AND is_active=1').bind(id).first();
  if(!doc) return c.json({error:'Doctor not found.'},404);
  const dow=new Date(date+'T00:00:00Z').getUTCDay();
  const av=await c.env.DB.prepare('SELECT * FROM doctor_availability WHERE doctor_id=? AND day_of_week=?').bind(id,dow).all();
  const booked=await c.env.DB.prepare(`SELECT time_slot FROM appointments WHERE doctor_id=? AND appointment_date=? AND status!='cancelled'`).bind(id,date).all();
  const taken=new Set((booked.results as any[]).map(r=>r.time_slot));
  const today=new Date().toISOString().slice(0,10);
  return c.json({doctor_id:id,date,day_name:DAYS[dow],available:av.results.length>0,
    slots:slotsFor(av.results as any[]).map(t=>({time:t,booked:taken.has(t),past:date<today}))});
});

/* appointments (patient) */
async function validateBooking(db:D1Database,b:any){
  const doctorId=+b.doctor_id;
  if(!doctorId) return {error:'Please choose a doctor.'};
  if(!/^\d{4}-\d{2}-\d{2}$/.test(b.appointment_date||'')) return {error:'Choose a valid appointment date.'};
  if(!/^\d{2}:\d{2}$/.test(b.time_slot||'')) return {error:'Choose a time slot.'};
  if(b.reason!==undefined&&!str(b.reason,3,500)) return {error:'Reason must be 3-500 characters.'};
  const today=new Date().toISOString().slice(0,10);
  if(b.appointment_date<today) return {error:'Appointment date cannot be in the past.'};
  const doc:any=await db.prepare('SELECT * FROM doctors WHERE id=? AND is_active=1').bind(doctorId).first();
  if(!doc) return {error:'Doctor not found or unavailable.'};
  if(b.department_id&&+b.department_id!==doc.department_id) return {error:'Selected doctor does not belong to that department.'};
  const dow=new Date(b.appointment_date+'T00:00:00Z').getUTCDay();
  const av=await db.prepare('SELECT * FROM doctor_availability WHERE doctor_id=? AND day_of_week=?').bind(doctorId,dow).all();
  if(!av.results.length) return {error:`Doctor is not available on ${DAYS[dow]}s. Please pick another day.`};
  if(!slotsFor(av.results as any[]).includes(b.time_slot)) return {error:'That time slot is outside the doctor\'s clinic hours.'};
  const clash=await db.prepare(`SELECT id FROM appointments WHERE doctor_id=? AND appointment_date=? AND time_slot=? AND status!='cancelled'`)
    .bind(doctorId,b.appointment_date,b.time_slot).first();
  if(clash) return {error:'That slot is already booked. Please choose another time.',status:409};
  return {doc};
}
app.post('/api/appointments',requireAuth,async(c)=>{
  const u=c.get('user') as AuthUser; const b=await body(c);
  if(!str(b.reason,3,500)) return c.json({error:'Please describe the reason for your visit (3-500 characters).'},400);
  const v:any=await validateBooking(c.env.DB,b);
  if(v.error) return c.json({error:v.error},v.status||400);
  try{
    const res=await c.env.DB.prepare(`INSERT INTO appointments (patient_id,doctor_id,department_id,appointment_date,time_slot,reason,status)
      VALUES (?,?,?,?,?,?,'pending')`).bind(u.id,v.doc.id,v.doc.department_id,b.appointment_date,b.time_slot,b.reason.trim()).run();
    await log(c.env.DB,u.id,'appointment.book','appointment',Number(res.meta.last_row_id));
    return c.json({id:Number(res.meta.last_row_id),status:'pending',message:'Appointment requested. The clinic will confirm it shortly.'},201);
  }catch(e:any){ if(String(e?.message||e).includes('UNIQUE')) return c.json({error:'That slot was just booked. Please choose another time.'},409); throw e; }
});
app.get('/api/me/appointments',requireAuth,async(c)=>{
  const u=c.get('user') as AuthUser; const q=c.req.query(); const {page,limit,offset}=pageParams(q,10);
  const where=['a.patient_id=?']; const binds:any[]=[u.id];
  if(q.status){where.push('a.status=?');binds.push(q.status);}
  if(q.search){where.push('(doc.name LIKE ? OR a.reason LIKE ?)');binds.push(`%${q.search}%`,`%${q.search}%`);}
  const w=where.join(' AND ');
  const total:any=await c.env.DB.prepare(`SELECT COUNT(*) n FROM appointments a JOIN doctors doc ON doc.id=a.doctor_id WHERE ${w}`).bind(...binds).first();
  const rows=await c.env.DB.prepare(`${APPT_SELECT} WHERE ${w} ORDER BY a.appointment_date DESC,a.time_slot DESC LIMIT ? OFFSET ?`).bind(...binds,limit,offset).all();
  return c.json(paged(rows.results as any[],total.n,page,limit));
});
app.get('/api/me/stats',requireAuth,async(c)=>{
  const u=c.get('user') as AuthUser; const today=new Date().toISOString().slice(0,10);
  const s:any=await c.env.DB.prepare(`SELECT COUNT(*) total,
    SUM(CASE WHEN status IN ('pending','confirmed') AND appointment_date>=? THEN 1 ELSE 0 END) upcoming,
    SUM(CASE WHEN status='completed' THEN 1 ELSE 0 END) completed,
    SUM(CASE WHEN status='cancelled' THEN 1 ELSE 0 END) cancelled
    FROM appointments WHERE patient_id=?`).bind(today,u.id).first();
  const next=await c.env.DB.prepare(`${APPT_SELECT} WHERE a.patient_id=? AND a.status IN ('pending','confirmed') AND a.appointment_date>=?
    ORDER BY a.appointment_date,a.time_slot LIMIT 1`).bind(u.id,today).first();
  return c.json({stats:s,next});
});
app.patch('/api/appointments/:id/cancel',requireAuth,async(c)=>{
  const u=c.get('user') as AuthUser; const id=+c.req.param('id');
  const row:any=await c.env.DB.prepare('SELECT * FROM appointments WHERE id=?').bind(id).first();
  if(!row) return c.json({error:'Appointment not found.'},404);
  if(u.role!=='admin'&&row.patient_id!==u.id) return c.json({error:'You can only cancel your own appointments.'},403);
  if(row.status==='cancelled') return c.json({error:'Appointment is already cancelled.'},400);
  if(row.status==='completed') return c.json({error:'A completed appointment cannot be cancelled.'},400);
  await c.env.DB.prepare(`UPDATE appointments SET status='cancelled',updated_at=datetime('now') WHERE id=?`).bind(id).run();
  await log(c.env.DB,u.id,'appointment.cancel','appointment',id);
  return c.json({ok:true,message:'Appointment cancelled. The slot is now free.'});
});

/* contact */
app.post('/api/contact',rateLimit,async(c)=>{
  const b=await body(c);
  if(!str(b.name,2,80)) return c.json({error:'Please enter your name.'},400);
  if(!emailOk(b.email)) return c.json({error:'Enter a valid email address.'},400);
  if(!str(b.message,5,2000)) return c.json({error:'Message must be 5-2000 characters.'},400);
  const res=await c.env.DB.prepare('INSERT INTO contact_inquiries (name,email,phone,subject,message) VALUES (?,?,?,?,?)')
    .bind(b.name.trim(),b.email.trim().toLowerCase(),b.phone?String(b.phone).slice(0,30):null,
      str(b.subject,1,120)?b.subject.trim():'General inquiry',b.message.trim()).run();
  return c.json({id:Number(res.meta.last_row_id),message:'Thank you. Your message has been received.'},201);
});

/* admin */
app.get('/api/admin/stats',requireAdmin,async(c)=>{
  const today=new Date().toISOString().slice(0,10);
  const stats:any=await c.env.DB.prepare(`SELECT
    (SELECT COUNT(*) FROM users WHERE role='patient') patients,
    (SELECT COUNT(*) FROM doctors) doctors,(SELECT COUNT(*) FROM departments) departments,
    (SELECT COUNT(*) FROM appointments) appointments,
    (SELECT COUNT(*) FROM appointments WHERE status='pending') pending,
    (SELECT COUNT(*) FROM appointments WHERE status='confirmed') confirmed,
    (SELECT COUNT(*) FROM appointments WHERE status='completed') completed,
    (SELECT COUNT(*) FROM appointments WHERE status='cancelled') cancelled,
    (SELECT COUNT(*) FROM appointments WHERE appointment_date=?) today,
    (SELECT COUNT(*) FROM contact_inquiries WHERE status='new') new_inquiries`).bind(today).first();
  const byDept=await c.env.DB.prepare(`SELECT dep.name,COUNT(a.id) n FROM departments dep LEFT JOIN appointments a ON a.department_id=dep.id GROUP BY dep.id ORDER BY n DESC`).all();
  const recent=await c.env.DB.prepare(`SELECT a.*,u.name user_name FROM activity_log a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT 10`).all();
  const upcoming=await c.env.DB.prepare(`${APPT_SELECT} WHERE a.appointment_date>=? AND a.status IN ('pending','confirmed') ORDER BY a.appointment_date,a.time_slot LIMIT 6`).bind(today).all();
  return c.json({stats,by_department:byDept.results,recent:recent.results,upcoming:upcoming.results});
});
function validateDoctor(b:any):string|null{
  if(!str(b.name,3,100)) return 'Doctor name must be 3-100 characters.';
  if(!+b.department_id) return 'Please choose a department.';
  if(!str(b.specialization,2,120)) return 'Specialization is required.';
  if(b.fee!==undefined&&(!Number.isFinite(+b.fee)||+b.fee<0||+b.fee>1000000)) return 'Enter a valid consultation fee.';
  if(b.experience_years!==undefined&&(!Number.isInteger(+b.experience_years)||+b.experience_years<0||+b.experience_years>60)) return 'Invalid experience years.';
  if(b.photo_url&&!/^https?:\/\//.test(b.photo_url)) return 'Photo must be an http(s) URL.';
  if(b.availability!==undefined){ if(!Array.isArray(b.availability)) return 'Availability must be a list.';
    for(const a of b.availability){ if(!(a.day_of_week>=0&&a.day_of_week<=6)||!/^\d{2}:\d{2}$/.test(a.start_time||'')||!/^\d{2}:\d{2}$/.test(a.end_time||'')||a.start_time>=a.end_time)
      return 'Each availability entry needs a valid day and start before end time.'; } }
  return null;
}
async function saveAvail(db:D1Database,doctorId:number,avail:any){
  if(!Array.isArray(avail)) return;
  await db.prepare('DELETE FROM doctor_availability WHERE doctor_id=?').bind(doctorId).run();
  for(const a of avail.slice(0,14))
    await db.prepare('INSERT OR IGNORE INTO doctor_availability (doctor_id,day_of_week,start_time,end_time,slot_minutes) VALUES (?,?,?,?,?)')
      .bind(doctorId,+a.day_of_week,a.start_time,a.end_time,+a.slot_minutes||30).run();
}
app.get('/api/admin/doctors',requireAdmin,async(c)=>{
  const q=c.req.query(); const {page,limit,offset}=pageParams(q,10);
  const where=['1=1']; const binds:any[]=[];
  if(q.search){where.push('(d.name LIKE ? OR d.specialization LIKE ?)');binds.push(`%${q.search}%`,`%${q.search}%`);}
  if(q.department_id){where.push('d.department_id=?');binds.push(+q.department_id);}
  const w=where.join(' AND ');
  const total:any=await c.env.DB.prepare(`SELECT COUNT(*) n FROM doctors d WHERE ${w}`).bind(...binds).first();
  const rows=await c.env.DB.prepare(`${DOC_SELECT} WHERE ${w} ORDER BY d.name LIMIT ? OFFSET ?`).bind(...binds,limit,offset).all();
  return c.json(paged(await doctorWithAvail(c.env.DB,rows.results as any[]),total.n,page,limit));
});
app.post('/api/admin/doctors',requireAdmin,async(c)=>{
  const b=await body(c); const err=validateDoctor(b); if(err) return c.json({error:err},400);
  if(!await c.env.DB.prepare('SELECT id FROM departments WHERE id=?').bind(+b.department_id).first())
    return c.json({error:'Department not found.'},404);
  let slug=slugify(b.name); let n=2; const base=slug;
  while(await c.env.DB.prepare('SELECT id FROM doctors WHERE slug=?').bind(slug).first()) slug=`${base}-${n++}`;
  const res=await c.env.DB.prepare(`INSERT INTO doctors (department_id,name,slug,specialization,qualification,experience_years,fee,bio,room,photo_url,rating,is_active)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).bind(+b.department_id,b.name.trim(),slug,b.specialization.trim(),(b.qualification||'').trim(),
    +b.experience_years||0,Math.round(+b.fee||0),(b.bio||'').trim(),(b.room||'').trim(),b.photo_url||null,
    Math.min(5,Math.max(0,+b.rating||4.8)),b.is_active===false||b.is_active===0?0:1).run();
  const id=Number(res.meta.last_row_id); await saveAvail(c.env.DB,id,b.availability);
  await log(c.env.DB,(c.get('user') as AuthUser).id,'doctor.create','doctor',id);
  return c.json({id,slug,message:'Doctor added.'},201);
});
app.put('/api/admin/doctors/:id',requireAdmin,async(c)=>{
  const id=+c.req.param('id'); const row:any=await c.env.DB.prepare('SELECT * FROM doctors WHERE id=?').bind(id).first();
  if(!row) return c.json({error:'Doctor not found.'},404);
  const b={...row,...await body(c)}; const err=validateDoctor(b); if(err) return c.json({error:err},400);
  await c.env.DB.prepare(`UPDATE doctors SET department_id=?,name=?,specialization=?,qualification=?,experience_years=?,fee=?,bio=?,room=?,photo_url=?,rating=?,is_active=?,updated_at=datetime('now') WHERE id=?`)
    .bind(+b.department_id,b.name.trim(),b.specialization.trim(),(b.qualification||'').trim(),+b.experience_years||0,
      Math.round(+b.fee||0),(b.bio||'').trim(),(b.room||'').trim(),b.photo_url||null,
      Math.min(5,Math.max(0,+b.rating||4.8)),b.is_active===false||b.is_active===0?0:1,id).run();
  await saveAvail(c.env.DB,id,b.availability);
  await log(c.env.DB,(c.get('user') as AuthUser).id,'doctor.update','doctor',id);
  return c.json({ok:true,message:'Doctor updated.'});
});
app.delete('/api/admin/doctors/:id',requireAdmin,async(c)=>{
  const id=+c.req.param('id');
  const res=await c.env.DB.prepare('DELETE FROM doctors WHERE id=?').bind(id).run();
  if(!res.meta.changes) return c.json({error:'Doctor not found.'},404);
  await log(c.env.DB,(c.get('user') as AuthUser).id,'doctor.delete','doctor',id);
  return c.json({ok:true,message:'Doctor deleted.'});
});
app.post('/api/admin/departments',requireAdmin,async(c)=>{
  const b=await body(c);
  if(!str(b.name,2,80)) return c.json({error:'Department name is required.'},400);
  let slug=slugify(b.name); let n=2; const base=slug;
  while(await c.env.DB.prepare('SELECT id FROM departments WHERE slug=?').bind(slug).first()) slug=`${base}-${n++}`;
  const res=await c.env.DB.prepare('INSERT INTO departments (name,slug,description,icon,floor) VALUES (?,?,?,?,?)')
    .bind(b.name.trim(),slug,(b.description||'').trim(),b.icon||'Stethoscope',(b.floor||'').trim()).run();
  return c.json({id:Number(res.meta.last_row_id),slug,message:'Department added.'},201);
});
app.put('/api/admin/departments/:id',requireAdmin,async(c)=>{
  const id=+c.req.param('id'); const row:any=await c.env.DB.prepare('SELECT * FROM departments WHERE id=?').bind(id).first();
  if(!row) return c.json({error:'Department not found.'},404);
  const b={...row,...await body(c)};
  if(!str(b.name,2,80)) return c.json({error:'Department name is required.'},400);
  await c.env.DB.prepare('UPDATE departments SET name=?,description=?,icon=?,floor=?,is_active=? WHERE id=?')
    .bind(b.name.trim(),(b.description||'').trim(),b.icon||'Stethoscope',(b.floor||'').trim(),b.is_active===false||b.is_active===0?0:1,id).run();
  return c.json({ok:true,message:'Department updated.'});
});
app.delete('/api/admin/departments/:id',requireAdmin,async(c)=>{
  const res=await c.env.DB.prepare('DELETE FROM departments WHERE id=?').bind(+c.req.param('id')).run();
  if(!res.meta.changes) return c.json({error:'Department not found.'},404);
  return c.json({ok:true,message:'Department deleted.'});
});
app.get('/api/admin/patients',requireAdmin,async(c)=>{
  const q=c.req.query(); const {page,limit,offset}=pageParams(q,10);
  const where=["role='patient'"]; const binds:any[]=[];
  if(q.search){where.push('(name LIKE ? OR email LIKE ? OR phone LIKE ?)');const s=`%${q.search}%`;binds.push(s,s,s);}
  const w=where.join(' AND ');
  const total:any=await c.env.DB.prepare(`SELECT COUNT(*) n FROM users WHERE ${w}`).bind(...binds).first();
  const rows=await c.env.DB.prepare(`SELECT id,name,email,phone,gender,date_of_birth,blood_group,address,is_active,created_at,
    (SELECT COUNT(*) FROM appointments WHERE patient_id=users.id) AS appointment_count
    FROM users WHERE ${w} ORDER BY created_at DESC LIMIT ? OFFSET ?`).bind(...binds,limit,offset).all();
  return c.json(paged(rows.results as any[],total.n,page,limit));
});
app.patch('/api/admin/patients/:id',requireAdmin,async(c)=>{
  const id=+c.req.param('id'); const b=await body(c);
  const row:any=await c.env.DB.prepare("SELECT * FROM users WHERE id=? AND role='patient'").bind(id).first();
  if(!row) return c.json({error:'Patient not found.'},404);
  await c.env.DB.prepare(`UPDATE users SET is_active=?,updated_at=datetime('now') WHERE id=?`)
    .bind(b.is_active===undefined?row.is_active:(b.is_active?1:0),id).run();
  return c.json({ok:true,message:'Patient updated.'});
});
app.get('/api/admin/appointments',requireAdmin,async(c)=>{
  const q=c.req.query(); const {page,limit,offset}=pageParams(q,10);
  const where=['1=1']; const binds:any[]=[];
  if(q.status){where.push('a.status=?');binds.push(q.status);}
  if(q.doctor_id){where.push('a.doctor_id=?');binds.push(+q.doctor_id);}
  if(q.date){where.push('a.appointment_date=?');binds.push(q.date);}
  if(q.search){where.push('(u.name LIKE ? OR doc.name LIKE ? OR a.reason LIKE ?)');const s=`%${q.search}%`;binds.push(s,s,s);}
  const sorts:Record<string,string>={date_asc:'a.appointment_date ASC,a.time_slot ASC',date_desc:'a.appointment_date DESC,a.time_slot DESC',newest:'a.created_at DESC'};
  const w=where.join(' AND ');
  const total:any=await c.env.DB.prepare(`SELECT COUNT(*) n FROM appointments a JOIN users u ON u.id=a.patient_id JOIN doctors doc ON doc.id=a.doctor_id WHERE ${w}`).bind(...binds).first();
  const rows=await c.env.DB.prepare(`${APPT_SELECT} WHERE ${w} ORDER BY ${sorts[q.sort||'date_asc']||sorts.date_asc} LIMIT ? OFFSET ?`).bind(...binds,limit,offset).all();
  return c.json(paged(rows.results as any[],total.n,page,limit));
});
app.post('/api/admin/appointments',requireAdmin,async(c)=>{
  const b=await body(c);
  const patient:any=await c.env.DB.prepare("SELECT id FROM users WHERE id=? AND role='patient'").bind(+b.patient_id).first();
  if(!patient) return c.json({error:'Patient not found.'},404);
  if(!str(b.reason,3,500)) return c.json({error:'Reason must be 3-500 characters.'},400);
  const v:any=await validateBooking(c.env.DB,b); if(v.error) return c.json({error:v.error},v.status||400);
  const status=['pending','confirmed','completed','cancelled'].includes(b.status)?b.status:'confirmed';
  try{
    const res=await c.env.DB.prepare(`INSERT INTO appointments (patient_id,doctor_id,department_id,appointment_date,time_slot,reason,notes,status) VALUES (?,?,?,?,?,?,?,?)`)
      .bind(+b.patient_id,v.doc.id,v.doc.department_id,b.appointment_date,b.time_slot,b.reason.trim(),(b.notes||'').trim(),status).run();
    return c.json({id:Number(res.meta.last_row_id),message:'Appointment created.'},201);
  }catch(e:any){ if(String(e?.message||e).includes('UNIQUE')) return c.json({error:'That slot is already booked.'},409); throw e; }
});
app.patch('/api/admin/appointments/:id/status',requireAdmin,async(c)=>{
  const b=await body(c);
  if(!['pending','confirmed','completed','cancelled'].includes(b.status)) return c.json({error:'Invalid status.'},400);
  const id=+c.req.param('id');
  // un-cancelling must not collide with a re-booked slot
  if(b.status!=='cancelled'){
    const row:any=await c.env.DB.prepare('SELECT * FROM appointments WHERE id=?').bind(id).first();
    if(!row) return c.json({error:'Appointment not found.'},404);
    const clash=await c.env.DB.prepare(`SELECT id FROM appointments WHERE doctor_id=? AND appointment_date=? AND time_slot=? AND status!='cancelled' AND id<>?`)
      .bind(row.doctor_id,row.appointment_date,row.time_slot,id).first();
    if(clash) return c.json({error:'That slot has been re-booked by another patient.'},409);
  }
  const res=await c.env.DB.prepare(`UPDATE appointments SET status=?,notes=COALESCE(?,notes),updated_at=datetime('now') WHERE id=?`)
    .bind(b.status,b.notes??null,id).run();
  if(!res.meta.changes) return c.json({error:'Appointment not found.'},404);
  await log(c.env.DB,(c.get('user') as AuthUser).id,`appointment.${b.status}`,'appointment',id);
  return c.json({ok:true,message:`Appointment marked ${b.status}.`});
});
app.put('/api/admin/appointments/:id',requireAdmin,async(c)=>{
  const id=+c.req.param('id'); const row:any=await c.env.DB.prepare('SELECT * FROM appointments WHERE id=?').bind(id).first();
  if(!row) return c.json({error:'Appointment not found.'},404);
  const b={...row,...await body(c)};
  if(b.appointment_date!==row.appointment_date||b.time_slot!==row.time_slot||+b.doctor_id!==row.doctor_id){
    // temporarily exclude self from clash check by validating then checking manually
    const v:any=await validateBooking(c.env.DB,{...b});
    if(v.error&&!(v.status===409)) return c.json({error:v.error},400);
    const clash=await c.env.DB.prepare(`SELECT id FROM appointments WHERE doctor_id=? AND appointment_date=? AND time_slot=? AND status!='cancelled' AND id<>?`)
      .bind(+b.doctor_id,b.appointment_date,b.time_slot,id).first();
    if(clash) return c.json({error:'That slot is already booked.'},409);
  }
  if(!['pending','confirmed','completed','cancelled'].includes(b.status)) return c.json({error:'Invalid status.'},400);
  const doc:any=await c.env.DB.prepare('SELECT department_id FROM doctors WHERE id=?').bind(+b.doctor_id).first();
  if(!doc) return c.json({error:'Doctor not found.'},404);
  await c.env.DB.prepare(`UPDATE appointments SET doctor_id=?,department_id=?,appointment_date=?,time_slot=?,reason=?,notes=?,status=?,updated_at=datetime('now') WHERE id=?`)
    .bind(+b.doctor_id,doc.department_id,b.appointment_date,b.time_slot,(b.reason||'').trim(),(b.notes||'').trim(),b.status,id).run();
  return c.json({ok:true,message:'Appointment updated.'});
});
app.delete('/api/admin/appointments/:id',requireAdmin,async(c)=>{
  const res=await c.env.DB.prepare('DELETE FROM appointments WHERE id=?').bind(+c.req.param('id')).run();
  if(!res.meta.changes) return c.json({error:'Appointment not found.'},404);
  return c.json({ok:true,message:'Appointment deleted.'});
});
app.get('/api/admin/inquiries',requireAdmin,async(c)=>{
  const q=c.req.query(); const {page,limit,offset}=pageParams(q,10);
  const where=['1=1']; const binds:any[]=[];
  if(q.status){where.push('status=?');binds.push(q.status);}
  if(q.search){where.push('(name LIKE ? OR email LIKE ? OR message LIKE ?)');const s=`%${q.search}%`;binds.push(s,s,s);}
  const w=where.join(' AND ');
  const total:any=await c.env.DB.prepare(`SELECT COUNT(*) n FROM contact_inquiries WHERE ${w}`).bind(...binds).first();
  const rows=await c.env.DB.prepare(`SELECT * FROM contact_inquiries WHERE ${w} ORDER BY created_at DESC LIMIT ? OFFSET ?`).bind(...binds,limit,offset).all();
  return c.json(paged(rows.results as any[],total.n,page,limit));
});
app.patch('/api/admin/inquiries/:id',requireAdmin,async(c)=>{
  const b=await body(c);
  if(!['new','contacted','closed'].includes(b.status)) return c.json({error:'Invalid status.'},400);
  const res=await c.env.DB.prepare('UPDATE contact_inquiries SET status=? WHERE id=?').bind(b.status,+c.req.param('id')).run();
  if(!res.meta.changes) return c.json({error:'Inquiry not found.'},404);
  return c.json({ok:true,message:'Inquiry updated.'});
});
app.delete('/api/admin/inquiries/:id',requireAdmin,async(c)=>{
  const res=await c.env.DB.prepare('DELETE FROM contact_inquiries WHERE id=?').bind(+c.req.param('id')).run();
  if(!res.meta.changes) return c.json({error:'Inquiry not found.'},404);
  return c.json({ok:true,message:'Inquiry deleted.'});
});

app.notFound((c)=>c.json({error:'Not found.'},404));
app.onError((err,c)=>{console.error(err);return c.json({error:'Internal server error.'},500);});
export default app;
