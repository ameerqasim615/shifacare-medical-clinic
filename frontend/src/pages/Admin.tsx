import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { LayoutDashboard, Stethoscope, Users, CalendarCheck, Mail, Building2, Plus, Pencil, Trash2, Search } from 'lucide-react';
import { api, qs, fmtDate, fmtFee, fmtTime, DAYS, type Appointment, type Department, type Doctor, type Inquiry, type Paged, type User } from '../lib/api';
import { useApp } from '../context/AppContext';
import { Empty, Pagination, StatusBadge, ConfirmModal, Modal } from '../components/ui';

type Tab='overview'|'doctors'|'departments'|'patients'|'appointments'|'inquiries';
const TABS:[Tab,string,any][]=[['overview','Overview',LayoutDashboard],['doctors','Doctors',Stethoscope],
  ['departments','Departments',Building2],['patients','Patients',Users],
  ['appointments','Appointments',CalendarCheck],['inquiries','Inquiries',Mail]];

export function Admin(){
  const {user,authLoading,toast}=useApp();
  const [tab,setTab]=useState<Tab>('overview');
  if(authLoading) return <p className="py-20 text-center text-deep/55">Loading…</p>;
  if(!user) return <Navigate to="/login" state={{from:'/admin'}} replace/>;
  if(user.role!=='admin') return <section className="mx-auto max-w-3xl px-4 py-16">
    <Empty title="Admin access required" text="This area is for clinic administrators only."/></section>;
  return <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
    <p className="text-xs font-bold uppercase tracking-[0.25em] text-teal">Admin Panel</p>
    <h1 className="mt-2 font-display text-4xl font-bold">Clinic management</h1>
    <p className="mt-1 text-deep/60">Doctors, patients, appointments and inquiries — live from the database.</p>
    <div className="mt-8 flex flex-wrap gap-2" role="tablist">
      {TABS.map(([t,l,Icon])=><button key={t} role="tab" aria-selected={tab===t} onClick={()=>setTab(t)}
        className={`inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition ${tab===t?'bg-deep text-white shadow-lg':'bg-white text-deep/65 hover:text-teal'}`}>
        <Icon className="h-4 w-4"/>{l}</button>)}
    </div>
    <div className="mt-7">
      {tab==='overview'&&<Overview go={setTab}/>}
      {tab==='doctors'&&<DoctorsAdmin toast={toast}/>}
      {tab==='departments'&&<DepartmentsAdmin toast={toast}/>}
      {tab==='patients'&&<PatientsAdmin toast={toast}/>}
      {tab==='appointments'&&<AppointmentsAdmin toast={toast}/>}
      {tab==='inquiries'&&<InquiriesAdmin toast={toast}/>}
    </div>
  </section>;
}
type Toast=(t:string,k?:'success'|'error')=>void;

function Overview({go}:{go:(t:Tab)=>void}){
  const [d,setD]=useState<any>(null);
  useEffect(()=>{api<any>('/api/admin/stats').then(setD).catch(()=>{});},[]);
  if(!d) return <p className="py-10 text-center text-deep/55">Loading clinic statistics…</p>;
  const s=d.stats;
  const cards:[string,number,Tab][]=[['Patients',s.patients,'patients'],['Doctors',s.doctors,'doctors'],
    ['Departments',s.departments,'departments'],['Appointments today',s.today,'appointments'],
    ['Pending confirmation',s.pending,'appointments'],['Confirmed',s.confirmed,'appointments'],
    ['Completed visits',s.completed,'appointments'],['New inquiries',s.new_inquiries,'inquiries']];
  const max=Math.max(1,...d.by_department.map((x:any)=>x.n));
  return <div className="space-y-6">
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map(([l,v,t])=><button key={l} onClick={()=>go(t)} className="card p-5 text-left transition hover:-translate-y-0.5 hover:shadow-xl">
        <p className="font-display text-3xl font-bold">{v}</p>
        <p className="mt-0.5 text-xs font-bold uppercase tracking-wide text-deep/50">{l}</p></button>)}
    </div>
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="card p-6"><h2 className="font-display text-xl font-semibold">Appointments by department</h2>
        <div className="mt-4 space-y-3">{d.by_department.map((x:any)=>
          <div key={x.name}><div className="flex justify-between text-sm"><span className="font-medium">{x.name}</span><strong>{x.n}</strong></div>
          <div className="mt-1 h-2.5 rounded-full bg-mint"><div className="h-full rounded-full bg-teal" style={{width:`${(x.n/max)*100}%`}}/></div></div>)}</div></div>
      <div className="card p-6"><h2 className="font-display text-xl font-semibold">Upcoming appointments</h2>
        {d.upcoming.length?<ul className="mt-4 space-y-3">{d.upcoming.map((a:Appointment)=>
          <li key={a.id} className="flex items-center justify-between gap-3 border-b border-deep/5 pb-3 last:border-0">
            <div><p className="text-sm font-semibold">{a.patient_name} → {a.doctor_name}</p>
            <p className="text-xs text-deep/55">{fmtDate(a.appointment_date)} · {fmtTime(a.time_slot)} · {a.department_name}</p></div>
            <StatusBadge status={a.status}/></li>)}</ul>
          :<p className="mt-4 text-sm text-deep/55">No upcoming appointments.</p>}</div>
    </div>
    <div className="card p-6"><h2 className="font-display text-xl font-semibold">Recent activity</h2>
      <ul className="mt-3 grid gap-2 text-sm text-deep/65 sm:grid-cols-2">
        {d.recent.map((r:any)=><li key={r.id} className="rounded-xl bg-mist px-3.5 py-2.5">
          <strong className="text-deep">{r.action}</strong> {r.entity}{r.entity_id?` #${r.entity_id}`:''}
          {r.user_name?` by ${r.user_name}`:''} <span className="text-deep/40">· {r.created_at}</span></li>)}</ul></div>
  </div>;
}

function Toolbar({search,setSearch,children}:{search:string;setSearch:(s:string)=>void;children?:React.ReactNode}){
  return <div className="card mb-5 flex flex-wrap items-center gap-3 p-4">
    <label className="flex min-w-[220px] flex-1 items-center gap-2 rounded-xl border border-deep/15 px-3">
      <Search className="h-4 w-4 text-teal"/>
      <input className="w-full py-3 text-sm outline-none" placeholder="Search…" value={search} onChange={e=>setSearch(e.target.value)}/></label>
    {children}</div>;
}
function Table({head,children}:{head:string[];children:React.ReactNode}){
  return <div className="card overflow-x-auto"><table className="w-full min-w-[820px]">
    <thead className="border-b border-deep/8 bg-mist"><tr>{head.map(h=><th key={h} className="th">{h}</th>)}</tr></thead>
    <tbody>{children}</tbody></table></div>;
}
const Row=({children}:{children:React.ReactNode})=><tr className="border-b border-deep/5 last:border-0 hover:bg-mist/60">{children}</tr>;

function DoctorsAdmin({toast}:{toast:Toast}){
  const [data,setData]=useState<Paged<Doctor>|null>(null); const [depts,setDepts]=useState<Department[]>([]);
  const [search,setSearch]=useState(''); const [page,setPage]=useState(1);
  const [editing,setEditing]=useState<Doctor|null>(null); const [creating,setCreating]=useState(false);
  const [del,setDel]=useState<Doctor|null>(null); const [busy,setBusy]=useState(false);
  const load=useCallback(()=>{api<Paged<Doctor>>(`/api/admin/doctors${qs({search,page,limit:8})}`).then(setData).catch(()=>{});},[search,page]);
  useEffect(load,[load]);
  useEffect(()=>{api<Paged<Department>>('/api/departments?limit=50').then(r=>setDepts(r.data)).catch(()=>{});},[]);
  const remove=async()=>{if(!del)return;setBusy(true);
    try{const r=await api<{message:string}>(`/api/admin/doctors/${del.id}`,{method:'DELETE'});toast(r.message);setDel(null);load();}
    catch(e:any){toast(e.message,'error');}finally{setBusy(false);}};
  return <div>
    <Toolbar search={search} setSearch={s=>{setSearch(s);setPage(1);}}>
      <button className="btn-primary" onClick={()=>setCreating(true)}><Plus className="h-4 w-4"/>Add Doctor</button></Toolbar>
    {!data?<p className="py-10 text-center text-deep/55">Loading doctors…</p>
    :data.data.length===0?<Empty title="No doctors found" text="Add your first doctor to start taking appointments."/>
    :<><Table head={['Doctor','Department','Fee','Experience','Clinic days','Status','Actions']}>
      {data.data.map(d=><Row key={d.id}>
        <td className="td"><p className="font-semibold">{d.name}</p><p className="text-xs text-deep/55">{d.specialization} · {d.room}</p></td>
        <td className="td">{d.department_name}</td><td className="td whitespace-nowrap">{fmtFee(d.fee)}</td>
        <td className="td">{d.experience_years} yrs</td>
        <td className="td text-xs">{[...new Set(d.availability.map(a=>a.day_name?.slice(0,3)))].join(', ')||'—'}</td>
        <td className="td"><span className={`badge ${d.is_active?'bg-emerald-100 text-emerald-800':'bg-deep/10 text-deep/55'}`}>{d.is_active?'Active':'Inactive'}</span></td>
        <td className="td whitespace-nowrap"><button className="btn-ghost !px-3 !py-2" onClick={()=>setEditing(d)}><Pencil className="h-3.5 w-3.5"/>Edit</button>{' '}
          <button className="btn-ghost !px-3 !py-2 !text-red-600" onClick={()=>setDel(d)}><Trash2 className="h-3.5 w-3.5"/></button></td>
      </Row>)}</Table>
      <Pagination page={data.page} pages={data.pages} onPage={setPage}/></>}
    {(creating||editing)&&<DoctorForm doctor={editing} depts={depts} toast={toast}
      onClose={()=>{setCreating(false);setEditing(null);}} onSaved={()=>{setCreating(false);setEditing(null);load();}}/>}
    <ConfirmModal open={!!del} title={`Delete ${del?.name}?`}
      text="The doctor, their availability and their appointments will be removed. This cannot be undone."
      busy={busy} onCancel={()=>setDel(null)} onConfirm={remove}/>
  </div>;
}
function DoctorForm({doctor,depts,toast,onClose,onSaved}:
  {doctor:Doctor|null;depts:Department[];toast:Toast;onClose:()=>void;onSaved:()=>void}){
  const [form,setForm]=useState<any>(doctor?{...doctor}:{
    name:'',department_id:depts[0]?.id||'',specialization:'',qualification:'',experience_years:5,
    fee:2000,bio:'',room:'',photo_url:'',rating:4.8,is_active:1});
  const [avail,setAvail]=useState<Record<number,{on:boolean;start:string;end:string}>>(()=>{
    const init:Record<number,any>={};
    DAYS.forEach((_,i)=>{const a=doctor?.availability.find(x=>x.day_of_week===i);
      init[i]={on:!!a,start:a?.start_time||'09:00',end:a?.end_time||'13:00'};}); return init;});
  const [busy,setBusy]=useState(false);
  const f=(k:string)=>(e:any)=>setForm({...form,[k]:e.target.value});
  const submit=async(e:FormEvent)=>{e.preventDefault();setBusy(true);
    const payload={...form,department_id:+form.department_id,fee:+form.fee,
      experience_years:+form.experience_years,rating:+form.rating,is_active:+form.is_active,
      availability:Object.entries(avail).filter(([,v])=>v.on)
        .map(([day,v])=>({day_of_week:+day,start_time:v.start,end_time:v.end,slot_minutes:30}))};
    try{const r=await api<{message:string}>(doctor?`/api/admin/doctors/${doctor.id}`:'/api/admin/doctors',
      {method:doctor?'PUT':'POST',body:JSON.stringify(payload)}); toast(r.message); onSaved();}
    catch(err:any){toast(err.message,'error');}finally{setBusy(false);}};
  return <Modal open wide title={doctor?`Edit ${doctor.name}`:'Add a doctor'} onClose={onClose}>
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <div><label className="label">Name *</label><input required className="input" value={form.name} onChange={f('name')} placeholder="Dr. …"/></div>
      <div><label className="label">Department *</label><select className="input" value={form.department_id} onChange={f('department_id')}>
        {depts.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
      <div><label className="label">Specialization *</label><input required className="input" value={form.specialization} onChange={f('specialization')}/></div>
      <div><label className="label">Qualification</label><input className="input" value={form.qualification||''} onChange={f('qualification')} placeholder="MBBS, FCPS…"/></div>
      <div><label className="label">Fee (Rs)</label><input type="number" min={0} className="input" value={form.fee} onChange={f('fee')}/></div>
      <div><label className="label">Experience (years)</label><input type="number" min={0} max={60} className="input" value={form.experience_years} onChange={f('experience_years')}/></div>
      <div><label className="label">Room</label><input className="input" value={form.room||''} onChange={f('room')} placeholder="Room G-01"/></div>
      <div><label className="label">Status</label><select className="input" value={form.is_active} onChange={f('is_active')}>
        <option value={1}>Active (bookable)</option><option value={0}>Inactive (hidden)</option></select></div>
      <div className="sm:col-span-2"><label className="label">Photo URL</label><input className="input" value={form.photo_url||''} onChange={f('photo_url')} placeholder="https://…"/></div>
      <div className="sm:col-span-2"><label className="label">Bio</label><textarea rows={3} className="input" value={form.bio||''} onChange={f('bio')}/></div>
      <fieldset className="sm:col-span-2"><legend className="label">Weekly availability (30-min slots)</legend>
        <div className="space-y-2">{DAYS.map((day,i)=>
          <div key={day} className="flex flex-wrap items-center gap-3 rounded-xl bg-mist px-3.5 py-2.5">
            <label className="flex w-32 items-center gap-2 text-sm font-semibold">
              <input type="checkbox" checked={avail[i].on} className="h-4 w-4 accent-teal"
                onChange={e=>setAvail({...avail,[i]:{...avail[i],on:e.target.checked}})}/>{day}</label>
            <input type="time" className="input !w-auto !py-2" disabled={!avail[i].on} value={avail[i].start}
              onChange={e=>setAvail({...avail,[i]:{...avail[i],start:e.target.value}})}/>
            <span className="text-deep/40">to</span>
            <input type="time" className="input !w-auto !py-2" disabled={!avail[i].on} value={avail[i].end}
              onChange={e=>setAvail({...avail,[i]:{...avail[i],end:e.target.value}})}/>
          </div>)}</div></fieldset>
      <div className="flex gap-3 sm:col-span-2"><button type="button" className="btn-ghost flex-1" onClick={onClose}>Cancel</button>
        <button className="btn-primary flex-1" disabled={busy}>{busy?'Saving…':doctor?'Save changes':'Add doctor'}</button></div>
    </form></Modal>;
}

function DepartmentsAdmin({toast}:{toast:Toast}){
  const [data,setData]=useState<Paged<Department>|null>(null); const [search,setSearch]=useState('');
  const [editing,setEditing]=useState<Department|null>(null); const [creating,setCreating]=useState(false);
  const [del,setDel]=useState<Department|null>(null); const [busy,setBusy]=useState(false);
  const [form,setForm]=useState<any>({});
  const load=useCallback(()=>{api<Paged<Department>>(`/api/departments${qs({search,limit:50})}`).then(setData).catch(()=>{});},[search]);
  useEffect(load,[load]);
  const open=(d:Department|null)=>{setForm(d?{...d}:{name:'',description:'',icon:'Stethoscope',floor:'',is_active:1});
    d?setEditing(d):setCreating(true);};
  const submit=async(e:FormEvent)=>{e.preventDefault();setBusy(true);
    try{const r=await api<{message:string}>(editing?`/api/admin/departments/${editing.id}`:'/api/admin/departments',
      {method:editing?'PUT':'POST',body:JSON.stringify(form)});toast(r.message);
      setEditing(null);setCreating(false);load();}
    catch(err:any){toast(err.message,'error');}finally{setBusy(false);}};
  const remove=async()=>{if(!del)return;setBusy(true);
    try{const r=await api<{message:string}>(`/api/admin/departments/${del.id}`,{method:'DELETE'});toast(r.message);setDel(null);load();}
    catch(e:any){toast(e.message,'error');}finally{setBusy(false);}};
  const f=(k:string)=>(e:any)=>setForm({...form,[k]:e.target.value});
  return <div><Toolbar search={search} setSearch={setSearch}>
      <button className="btn-primary" onClick={()=>open(null)}><Plus className="h-4 w-4"/>Add Department</button></Toolbar>
    {!data?<p className="py-10 text-center text-deep/55">Loading…</p>
    :<Table head={['Department','Floor','Doctors','Description','Actions']}>
      {data.data.map(d=><Row key={d.id}><td className="td font-semibold">{d.name}</td><td className="td">{d.floor}</td>
        <td className="td">{d.doctor_count??0}</td>
        <td className="td max-w-[340px]"><span className="line-clamp-2 text-deep/65">{d.description}</span></td>
        <td className="td whitespace-nowrap"><button className="btn-ghost !px-3 !py-2" onClick={()=>open(d)}><Pencil className="h-3.5 w-3.5"/>Edit</button>{' '}
        <button className="btn-ghost !px-3 !py-2 !text-red-600" onClick={()=>setDel(d)}><Trash2 className="h-3.5 w-3.5"/></button></td></Row>)}</Table>}
    {(creating||editing)&&<Modal open title={editing?'Edit department':'Add department'} onClose={()=>{setCreating(false);setEditing(null);}}>
      <form onSubmit={submit} className="space-y-4">
        <div><label className="label">Name *</label><input required className="input" value={form.name||''} onChange={f('name')}/></div>
        <div><label className="label">Description</label><textarea rows={3} className="input" value={form.description||''} onChange={f('description')}/></div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Floor</label><input className="input" value={form.floor||''} onChange={f('floor')} placeholder="Ground Floor"/></div>
          <div><label className="label">Icon</label><select className="input" value={form.icon||'Stethoscope'} onChange={f('icon')}>
            {['Stethoscope','HeartPulse','Baby','Sparkles','Bone','Smile','Activity'].map(i=><option key={i}>{i}</option>)}</select></div></div>
        <div className="flex gap-3"><button type="button" className="btn-ghost flex-1" onClick={()=>{setCreating(false);setEditing(null);}}>Cancel</button>
        <button className="btn-primary flex-1" disabled={busy}>{busy?'Saving…':'Save'}</button></div>
      </form></Modal>}
    <ConfirmModal open={!!del} title={`Delete ${del?.name}?`}
      text="Its doctors and appointments will also be removed. This cannot be undone."
      busy={busy} onCancel={()=>setDel(null)} onConfirm={remove}/>
  </div>;
}

function PatientsAdmin({toast}:{toast:Toast}){
  const [data,setData]=useState<Paged<User>|null>(null); const [search,setSearch]=useState(''); const [page,setPage]=useState(1);
  const load=useCallback(()=>{api<Paged<User>>(`/api/admin/patients${qs({search,page,limit:8})}`).then(setData).catch(()=>{});},[search,page]);
  useEffect(load,[load]);
  const toggle=async(u:User)=>{try{await api(`/api/admin/patients/${u.id}`,{method:'PATCH',
      body:JSON.stringify({is_active:u.is_active?0:1})});
    toast(u.is_active?`${u.name} deactivated.`:`${u.name} reactivated.`);load();}
    catch(e:any){toast(e.message,'error');}};
  return <div><Toolbar search={search} setSearch={s=>{setSearch(s);setPage(1);}}/>
    {!data?<p className="py-10 text-center text-deep/55">Loading patients…</p>
    :data.data.length===0?<Empty title="No patients found" text="Registered patients will appear here."/>
    :<><Table head={['Patient','Contact','Blood group','Appointments','Joined','Status','Action']}>
      {data.data.map(u=><Row key={u.id}>
        <td className="td"><p className="font-semibold">{u.name}</p><p className="text-xs text-deep/55">{u.gender||''}{u.date_of_birth?` · DOB ${u.date_of_birth}`:''}</p></td>
        <td className="td"><p>{u.email}</p><p className="text-xs text-deep/55">{u.phone||'—'}</p></td>
        <td className="td">{u.blood_group||'—'}</td><td className="td">{u.appointment_count??0}</td>
        <td className="td whitespace-nowrap">{u.created_at?.slice(0,10)}</td>
        <td className="td"><span className={`badge ${u.is_active?'bg-emerald-100 text-emerald-800':'bg-red-100 text-red-700'}`}>{u.is_active?'Active':'Inactive'}</span></td>
        <td className="td"><button className="btn-ghost !px-3.5 !py-2" onClick={()=>toggle(u)}>{u.is_active?'Deactivate':'Activate'}</button></td>
      </Row>)}</Table><Pagination page={data.page} pages={data.pages} onPage={setPage}/></>}
  </div>;
}

function AppointmentsAdmin({toast}:{toast:Toast}){
  const [data,setData]=useState<Paged<Appointment>|null>(null);
  const [search,setSearch]=useState(''); const [status,setStatus]=useState(''); const [page,setPage]=useState(1);
  const [del,setDel]=useState<Appointment|null>(null); const [busy,setBusy]=useState(false);
  const [creating,setCreating]=useState(false);
  const load=useCallback(()=>{api<Paged<Appointment>>(`/api/admin/appointments${qs({search,status,page,limit:8,sort:'date_desc'})}`)
    .then(setData).catch(()=>{});},[search,status,page]);
  useEffect(load,[load]);
  const setSt=async(a:Appointment,st:string)=>{try{const r=await api<{message:string}>(
      `/api/admin/appointments/${a.id}/status`,{method:'PATCH',body:JSON.stringify({status:st})});
    toast(r.message);load();}catch(e:any){toast(e.message,'error');}};
  const remove=async()=>{if(!del)return;setBusy(true);
    try{const r=await api<{message:string}>(`/api/admin/appointments/${del.id}`,{method:'DELETE'});toast(r.message);setDel(null);load();}
    catch(e:any){toast(e.message,'error');}finally{setBusy(false);}};
  return <div><Toolbar search={search} setSearch={s=>{setSearch(s);setPage(1);}}>
      <select className="input !w-auto" value={status} onChange={e=>{setStatus(e.target.value);setPage(1);}} aria-label="Status">
        <option value="">All statuses</option><option value="pending">Pending</option><option value="confirmed">Confirmed</option>
        <option value="completed">Completed</option><option value="cancelled">Cancelled</option></select>
      <button className="btn-primary" onClick={()=>setCreating(true)}><Plus className="h-4 w-4"/>New Appointment</button></Toolbar>
    {!data?<p className="py-10 text-center text-deep/55">Loading appointments…</p>
    :data.data.length===0?<Empty title="No appointments found" text="Try another filter, or create an appointment for a patient."/>
    :<><Table head={['Patient','Doctor','Date & time','Reason','Status','Update status','']}>
      {data.data.map(a=><Row key={a.id}>
        <td className="td"><p className="font-semibold">{a.patient_name}</p><p className="text-xs text-deep/55">{a.patient_phone||a.patient_email}</p></td>
        <td className="td"><p className="font-medium">{a.doctor_name}</p><p className="text-xs text-deep/55">{a.department_name}</p></td>
        <td className="td whitespace-nowrap">{fmtDate(a.appointment_date)}<br/><span className="text-deep/55">{fmtTime(a.time_slot)}</span></td>
        <td className="td max-w-[220px]"><span className="line-clamp-2 text-deep/70">{a.reason}</span></td>
        <td className="td"><StatusBadge status={a.status}/></td>
        <td className="td"><select className="input !w-auto !py-2" value={a.status} aria-label="Change status"
          onChange={e=>setSt(a,e.target.value)}>
          {['pending','confirmed','completed','cancelled'].map(s=><option key={s} value={s}>{s}</option>)}</select></td>
        <td className="td"><button className="btn-ghost !px-3 !py-2 !text-red-600" onClick={()=>setDel(a)}><Trash2 className="h-3.5 w-3.5"/></button></td>
      </Row>)}</Table><Pagination page={data.page} pages={data.pages} onPage={setPage}/></>}
    {creating&&<AdminBook toast={toast} onClose={()=>setCreating(false)} onSaved={()=>{setCreating(false);load();}}/>}
    <ConfirmModal open={!!del} title="Delete this appointment?" text="The record will be permanently removed."
      busy={busy} onCancel={()=>setDel(null)} onConfirm={remove}/>
  </div>;
}
function AdminBook({toast,onClose,onSaved}:{toast:Toast;onClose:()=>void;onSaved:()=>void}){
  const [patients,setPatients]=useState<User[]>([]); const [docs,setDocs]=useState<Doctor[]>([]);
  const [form,setForm]=useState({patient_id:'',doctor_id:'',appointment_date:'',time_slot:'',reason:'',status:'confirmed'});
  const [slots,setSlots]=useState<any[]>([]); const [busy,setBusy]=useState(false);
  useEffect(()=>{api<Paged<User>>('/api/admin/patients?limit=50').then(r=>setPatients(r.data)).catch(()=>{});
    api<Paged<Doctor>>('/api/doctors?limit=50&sort=name').then(r=>setDocs(r.data)).catch(()=>{});},[]);
  useEffect(()=>{ if(!form.doctor_id||!form.appointment_date){setSlots([]);return;}
    api<any>(`/api/doctors/${form.doctor_id}/slots?date=${form.appointment_date}`)
      .then(r=>setSlots(r.slots.filter((s:any)=>!s.booked))).catch(()=>setSlots([])); },[form.doctor_id,form.appointment_date]);
  const f=(k:string)=>(e:any)=>setForm({...form,[k]:e.target.value});
  const submit=async(e:FormEvent)=>{e.preventDefault();setBusy(true);
    try{const r=await api<{message:string}>('/api/admin/appointments',{method:'POST',
      body:JSON.stringify({...form,patient_id:+form.patient_id,doctor_id:+form.doctor_id})});
      toast(r.message);onSaved();}
    catch(err:any){toast(err.message,'error');}finally{setBusy(false);}};
  return <Modal open title="Book for a patient" onClose={onClose}>
    <form onSubmit={submit} className="space-y-4">
      <div><label className="label">Patient *</label><select required className="input" value={form.patient_id} onChange={f('patient_id')}>
        <option value="">Select patient…</option>{patients.map(p=><option key={p.id} value={p.id}>{p.name} ({p.email})</option>)}</select></div>
      <div><label className="label">Doctor *</label><select required className="input" value={form.doctor_id} onChange={f('doctor_id')}>
        <option value="">Select doctor…</option>{docs.map(d=><option key={d.id} value={d.id}>{d.name} — {d.department_name}</option>)}</select></div>
      <div className="grid grid-cols-2 gap-4">
        <div><label className="label">Date *</label><input required type="date" className="input" value={form.appointment_date} onChange={f('appointment_date')}/></div>
        <div><label className="label">Free slot *</label><select required className="input" value={form.time_slot} onChange={f('time_slot')}>
          <option value="">Select slot…</option>{slots.map(s=><option key={s.time} value={s.time}>{fmtTime(s.time)}</option>)}</select></div></div>
      <div><label className="label">Reason *</label><textarea required rows={2} className="input" value={form.reason} onChange={f('reason')}/></div>
      <div><label className="label">Status</label><select className="input" value={form.status} onChange={f('status')}>
        {['pending','confirmed','completed','cancelled'].map(s=><option key={s} value={s}>{s}</option>)}</select></div>
      <div className="flex gap-3"><button type="button" className="btn-ghost flex-1" onClick={onClose}>Cancel</button>
      <button className="btn-primary flex-1" disabled={busy}>{busy?'Booking…':'Create appointment'}</button></div>
    </form></Modal>;
}

function InquiriesAdmin({toast}:{toast:Toast}){
  const [data,setData]=useState<Paged<Inquiry>|null>(null);
  const [search,setSearch]=useState(''); const [status,setStatus]=useState(''); const [page,setPage]=useState(1);
  const [del,setDel]=useState<Inquiry|null>(null); const [busy,setBusy]=useState(false);
  const load=useCallback(()=>{api<Paged<Inquiry>>(`/api/admin/inquiries${qs({search,status,page,limit:8})}`).then(setData).catch(()=>{});},[search,status,page]);
  useEffect(load,[load]);
  const setSt=async(i:Inquiry,st:string)=>{try{await api(`/api/admin/inquiries/${i.id}`,
      {method:'PATCH',body:JSON.stringify({status:st})});toast('Inquiry updated.');load();}
    catch(e:any){toast(e.message,'error');}};
  const remove=async()=>{if(!del)return;setBusy(true);
    try{const r=await api<{message:string}>(`/api/admin/inquiries/${del.id}`,{method:'DELETE'});toast(r.message);setDel(null);load();}
    catch(e:any){toast(e.message,'error');}finally{setBusy(false);}};
  return <div><Toolbar search={search} setSearch={s=>{setSearch(s);setPage(1);}}>
      <select className="input !w-auto" value={status} onChange={e=>{setStatus(e.target.value);setPage(1);}} aria-label="Status">
        <option value="">All statuses</option><option value="new">New</option>
        <option value="contacted">Contacted</option><option value="closed">Closed</option></select></Toolbar>
    {!data?<p className="py-10 text-center text-deep/55">Loading inquiries…</p>
    :data.data.length===0?<Empty title="No inquiries" text="Messages from the contact form will appear here."/>
    :<><Table head={['From','Subject & message','Received','Status','Update','']}>
      {data.data.map(i=><Row key={i.id}>
        <td className="td"><p className="font-semibold">{i.name}</p><p className="text-xs text-deep/55">{i.email}{i.phone?` · ${i.phone}`:''}</p></td>
        <td className="td max-w-[360px]"><p className="font-medium">{i.subject}</p>
          <span className="line-clamp-2 text-deep/65">{i.message}</span></td>
        <td className="td whitespace-nowrap">{i.created_at?.slice(0,10)}</td>
        <td className="td"><StatusBadge status={i.status}/></td>
        <td className="td"><select className="input !w-auto !py-2" value={i.status} aria-label="Change status"
          onChange={e=>setSt(i,e.target.value)}>
          {['new','contacted','closed'].map(s=><option key={s} value={s}>{s}</option>)}</select></td>
        <td className="td"><button className="btn-ghost !px-3 !py-2 !text-red-600" onClick={()=>setDel(i)}><Trash2 className="h-3.5 w-3.5"/></button></td>
      </Row>)}</Table><Pagination page={data.page} pages={data.pages} onPage={setPage}/></>}
    <ConfirmModal open={!!del} title="Delete this inquiry?" text="The message will be permanently removed."
      busy={busy} onCancel={()=>setDel(null)} onConfirm={remove}/>
  </div>;
}
