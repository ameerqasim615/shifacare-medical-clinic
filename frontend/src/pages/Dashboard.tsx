import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { CalendarCheck, CalendarClock, CheckCircle2, XCircle, Search, Save } from 'lucide-react';
import { api, qs, fmtDate, fmtTime, type Appointment, type Paged, type User } from '../lib/api';
import { useApp } from '../context/AppContext';
import { Empty, Pagination, StatusBadge, ConfirmModal } from '../components/ui';

export function Dashboard(){
  const {user,authLoading,toast,setUser}=useApp();
  const [tab,setTab]=useState<'appointments'|'profile'>('appointments');
  const [data,setData]=useState<Paged<Appointment>|null>(null);
  const [stats,setStats]=useState<any>(null); const [next,setNext]=useState<Appointment|null>(null);
  const [status,setStatus]=useState(''); const [search,setSearch]=useState(''); const [page,setPage]=useState(1);
  const [cancelId,setCancelId]=useState<number|null>(null); const [busy,setBusy]=useState(false);
  const [profile,setProfile]=useState<Partial<User>>({});

  const load=useCallback(()=>{ if(!user) return;
    api<Paged<Appointment>>(`/api/me/appointments${qs({status,search,page,limit:8})}`).then(setData).catch(()=>{});
    api<any>('/api/me/stats').then(r=>{setStats(r.stats);setNext(r.next);}).catch(()=>{});
  },[user,status,search,page]);
  useEffect(load,[load]);
  useEffect(()=>{ if(user) setProfile(user); },[user]);
  if(authLoading) return <p className="py-20 text-center text-deep/55">Loading…</p>;
  if(!user) return <Navigate to="/login" state={{from:'/dashboard'}} replace/>;
  if(user.role==='admin') return <Navigate to="/admin" replace/>;

  const cancel=async()=>{ if(!cancelId) return; setBusy(true);
    try{const r=await api<{message:string}>(`/api/appointments/${cancelId}/cancel`,{method:'PATCH'});
      toast(r.message); setCancelId(null); load();}
    catch(e:any){toast(e.message,'error');}finally{setBusy(false);} };
  const saveProfile=async(e:FormEvent)=>{e.preventDefault();setBusy(true);
    try{await api('/api/auth/me',{method:'PATCH',body:JSON.stringify(profile)});
      const r=await api<{user:User}>('/api/auth/me'); setUser(r.user); toast('Profile updated.');}
    catch(err:any){toast(err.message,'error');}finally{setBusy(false);}};
  const pf=(k:string)=>(e:any)=>setProfile({...profile,[k]:e.target.value});

  return <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-xs font-bold uppercase tracking-[0.25em] text-teal">Patient Dashboard</p>
      <h1 className="mt-2 font-display text-4xl font-bold">Assalamualaikum, {user.name.split(' ')[0]}</h1>
      <p className="mt-1 text-deep/60">Your appointments, visit history and profile — all in one place.</p></div>
      <Link to="/book" className="btn-coral"><CalendarCheck className="h-4 w-4"/>Book Appointment</Link>
    </div>

    <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {[[CalendarClock,'Upcoming visits',stats?.upcoming??'—'],[CalendarCheck,'Total appointments',stats?.total??'—'],
        [CheckCircle2,'Completed',stats?.completed??'—'],[XCircle,'Cancelled',stats?.cancelled??'—']].map(([Icon,l,v]:any)=>
        <div key={l} className="card flex items-center gap-4 p-5">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-mint text-teal"><Icon className="h-5 w-5"/></span>
          <div><p className="font-display text-2xl font-bold">{v}</p><p className="text-xs font-semibold uppercase tracking-wide text-deep/50">{l}</p></div></div>)}
    </div>
    {next&&<div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-deep px-6 py-5 text-white">
      <div><p className="text-xs font-bold uppercase tracking-[0.2em] text-mint">Next appointment</p>
      <p className="mt-1 font-display text-xl font-semibold">{next.doctor_name} · {fmtDate(next.appointment_date)} at {fmtTime(next.time_slot)}</p>
      <p className="text-sm text-white/70">{next.department_name} — {next.reason}</p></div>
      <StatusBadge status={next.status}/></div>}

    <div className="mt-10 flex gap-2" role="tablist">
      {(['appointments','profile'] as const).map(t=>
        <button key={t} role="tab" aria-selected={tab===t} onClick={()=>setTab(t)}
          className={`rounded-full px-5 py-2.5 text-sm font-semibold capitalize transition ${tab===t?'bg-teal text-white shadow-lg shadow-teal/25':'bg-white text-deep/65 hover:text-teal'}`}>
          {t==='appointments'?'My Appointments':'My Profile'}</button>)}
    </div>

    {tab==='appointments'?<div className="mt-6">
      <div className="card mb-5 grid gap-3 p-4 sm:grid-cols-[1.4fr_1fr]">
        <label className="flex items-center gap-2 rounded-xl border border-deep/15 px-3">
          <Search className="h-4 w-4 text-teal"/>
          <input className="w-full py-3 text-sm outline-none" placeholder="Search doctor or reason…"
            value={search} onChange={e=>{setSearch(e.target.value);setPage(1);}}/></label>
        <select className="input" value={status} onChange={e=>{setStatus(e.target.value);setPage(1);}} aria-label="Status filter">
          <option value="">All statuses</option><option value="pending">Pending</option>
          <option value="confirmed">Confirmed</option><option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option></select>
      </div>
      {!data?<p className="py-10 text-center text-deep/55">Loading appointments…</p>
      :data.data.length===0?<Empty title="No appointments here yet"
        text="Book your first visit and it will appear here with its confirmation status."
        action={<Link to="/book" className="btn-primary">Book an appointment</Link>}/>
      :<><div className="card overflow-x-auto"><table className="w-full min-w-[760px]">
          <thead className="border-b border-deep/8 bg-mist"><tr>
            <th className="th">Doctor</th><th className="th">Date & time</th><th className="th">Reason</th>
            <th className="th">Status</th><th className="th text-right">Action</th></tr></thead>
          <tbody>{data.data.map(a=><tr key={a.id} className="border-b border-deep/5 last:border-0 hover:bg-mist/60">
            <td className="td"><p className="font-semibold">{a.doctor_name}</p>
              <p className="text-xs text-deep/55">{a.department_name} · {a.specialization}</p></td>
            <td className="td whitespace-nowrap">{fmtDate(a.appointment_date)}<br/><span className="text-deep/55">{fmtTime(a.time_slot)}</span></td>
            <td className="td max-w-[260px]"><span className="line-clamp-2 text-deep/75">{a.reason}</span></td>
            <td className="td"><StatusBadge status={a.status}/></td>
            <td className="td text-right">{['pending','confirmed'].includes(a.status)
              ?<button className="btn-ghost !px-4 !py-2 !text-red-600 hover:!border-red-300" onClick={()=>setCancelId(a.id)}>Cancel</button>
              :<span className="text-xs text-deep/40">—</span>}</td></tr>)}</tbody>
        </table></div>
        <Pagination page={data.page} pages={data.pages} onPage={setPage}/></>}
    </div>
    :<form onSubmit={saveProfile} className="card mt-6 max-w-3xl p-7">
      <h2 className="font-display text-2xl font-semibold">Profile details</h2>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div><label className="label">Full name</label><input className="input" value={profile.name||''} onChange={pf('name')}/></div>
        <div><label className="label">Email (login)</label><input className="input !bg-mist" value={profile.email||''} disabled/></div>
        <div><label className="label">Phone</label><input className="input" value={profile.phone||''} onChange={pf('phone')}/></div>
        <div><label className="label">Gender</label><select className="input" value={profile.gender||''} onChange={pf('gender')}>
          <option value="">Prefer not to say</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option></select></div>
        <div><label className="label">Date of birth</label><input type="date" className="input" value={profile.date_of_birth||''} onChange={pf('date_of_birth')}/></div>
        <div><label className="label">Blood group</label><select className="input" value={profile.blood_group||''} onChange={pf('blood_group')}>
          <option value="">Unknown</option>{['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(b=><option key={b}>{b}</option>)}</select></div>
        <div className="sm:col-span-2"><label className="label">Address</label><input className="input" value={profile.address||''} onChange={pf('address')}/></div>
      </div>
      <button className="btn-primary mt-6" disabled={busy}><Save className="h-4 w-4"/>{busy?'Saving…':'Save profile'}</button>
    </form>}
    <ConfirmModal open={cancelId!==null} title="Cancel this appointment?"
      text="The slot will be released for another patient. You can book again anytime."
      confirmLabel="Yes, cancel" busy={busy} onCancel={()=>setCancelId(null)} onConfirm={cancel}/>
  </section>;
}
