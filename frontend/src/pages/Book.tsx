import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarCheck, CheckCircle2 } from 'lucide-react';
import { api, fmtFee, fmtDate, fmtTime, type Department, type Doctor, type Paged, type Slot } from '../lib/api';
import { useApp } from '../context/AppContext';
import { PageHero } from '../components/layout';
import { Avatar, Empty } from '../components/ui';

export function Book(){
  const {user,authLoading,toast}=useApp(); const navigate=useNavigate(); const [params]=useSearchParams();
  const [depts,setDepts]=useState<Department[]>([]); const [docs,setDocs]=useState<Doctor[]>([]);
  const [deptId,setDeptId]=useState(''); const [doctorId,setDoctorId]=useState(params.get('doctor')||'');
  const [date,setDate]=useState(''); const [slot,setSlot]=useState(''); const [reason,setReason]=useState('');
  const [slots,setSlots]=useState<Slot[]|null>(null); const [slotMsg,setSlotMsg]=useState('');
  const [busy,setBusy]=useState(false); const [done,setDone]=useState<number|null>(null);
  const today=new Date().toISOString().slice(0,10);
  const maxDate=new Date(Date.now()+60*864e5).toISOString().slice(0,10);

  useEffect(()=>{ api<Paged<Department>>('/api/departments?limit=50').then(r=>setDepts(r.data)).catch(()=>{});
    api<Paged<Doctor>>('/api/doctors?limit=50&sort=name').then(r=>{setDocs(r.data);
      const pre=r.data.find(d=>String(d.id)===params.get('doctor'));
      if(pre) setDeptId(String(pre.department_id));}).catch(()=>{}); },[]);
  const visibleDocs=useMemo(()=>deptId?docs.filter(d=>String(d.department_id)===deptId):docs,[docs,deptId]);
  const doctor=docs.find(d=>String(d.id)===doctorId);

  useEffect(()=>{ setSlot(''); setSlots(null); setSlotMsg('');
    if(!doctorId||!date) return;
    api<{slots:Slot[];available:boolean;day_name:string}>(`/api/doctors/${doctorId}/slots?date=${date}`)
      .then(r=>{ setSlots(r.slots);
        if(!r.available) setSlotMsg(`This doctor has no clinic on ${r.day_name}s. Please choose another date.`);
        else if(r.slots.every(s=>s.booked)) setSlotMsg('All slots are booked for this date. Please choose another date.'); })
      .catch(e=>setSlotMsg(e.message)); },[doctorId,date]);

  if(!authLoading&&!user) return <><PageHero eyebrow="Book Appointment" title="Book your visit"
    text="Please log in or create a free patient account so we can reserve your slot and keep your visit history."/>
    <section className="mx-auto max-w-3xl px-4 py-12"><Empty title="Login required to book"
      text="Your appointment is saved to your account, where you can track, confirm or cancel it anytime."
      action={<div className="flex justify-center gap-3">
        <Link to="/login" state={{from:'/book'}} className="btn-primary">Login</Link>
        <Link to="/register" className="btn-ghost">Create account</Link></div>}/></section></>;

  const submit=async(e:FormEvent)=>{e.preventDefault();
    if(!doctorId||!date||!slot){toast('Please choose a doctor, date and time slot.','error');return;}
    setBusy(true);
    try{const r=await api<{id:number;message:string}>('/api/appointments',{method:'POST',
      body:JSON.stringify({doctor_id:+doctorId,department_id:deptId?+deptId:undefined,
        appointment_date:date,time_slot:slot,reason})});
      setDone(r.id); toast(r.message);}
    catch(err:any){toast(err.message,'error');
      if(err.status===409){setSlot('');const d=date;setDate('');setTimeout(()=>setDate(d),50);}}
    finally{setBusy(false);}};

  if(done) return <section className="mx-auto max-w-2xl px-4 py-16">
    <div className="card p-9 text-center">
      <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-mint text-teal"><CheckCircle2 className="h-9 w-9"/></span>
      <h1 className="mt-5 font-display text-3xl font-bold">Appointment requested!</h1>
      <p className="mt-2 text-deep/65">Booking #{done} with <strong>{doctor?.name}</strong> on <strong>{fmtDate(date)}</strong> at <strong>{fmtTime(slot)}</strong>.
        Status: <strong>pending</strong> — the clinic will confirm it shortly.</p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link to="/dashboard" className="btn-primary">View my appointments</Link>
        <button className="btn-ghost" onClick={()=>{setDone(null);setSlot('');setReason('');}}>Book another</button>
      </div></div></section>;

  return <><PageHero eyebrow="Book Appointment" title="Reserve your slot"
    text="Choose a department and doctor, pick a date, and select a genuinely free time slot. Booked slots are blocked automatically."/>
  <section className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[1.5fr_1fr]">
    <form onSubmit={submit} className="card h-fit p-7">
      <div className="grid gap-5 sm:grid-cols-2">
        <div><label className="label" htmlFor="b-dept">1 · Department</label>
          <select id="b-dept" className="input" value={deptId}
            onChange={e=>{setDeptId(e.target.value);setDoctorId('');}}>
            <option value="">All departments</option>
            {depts.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
        <div><label className="label" htmlFor="b-doc">2 · Doctor *</label>
          <select id="b-doc" required className="input" value={doctorId} onChange={e=>setDoctorId(e.target.value)}>
            <option value="">Select a doctor…</option>
            {visibleDocs.map(d=><option key={d.id} value={d.id}>{d.name} — {d.specialization}</option>)}</select></div>
        <div><label className="label" htmlFor="b-date">3 · Date *</label>
          <input id="b-date" type="date" required min={today} max={maxDate} className="input"
            value={date} onChange={e=>setDate(e.target.value)}/></div>
        <div><label className="label">Patient</label>
          <p className="input !bg-mist text-deep/70">{user?.name} ({user?.email})</p></div>
      </div>
      <div className="mt-6"><span className="label">4 · Available time slots *</span>
        {!doctorId||!date?<p className="rounded-2xl bg-mist px-4 py-4 text-sm text-deep/55">Select a doctor and date to see free slots.</p>
        :slots===null?<p className="rounded-2xl bg-mist px-4 py-4 text-sm text-deep/55">Checking availability…</p>
        :<>{slotMsg&&<p className="mb-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">{slotMsg}</p>}
          <div className="flex flex-wrap gap-2">
            {slots.map(s=><button type="button" key={s.time} disabled={s.booked}
              onClick={()=>setSlot(s.time)} aria-pressed={slot===s.time}
              className={`rounded-full px-4 py-2.5 text-sm font-semibold transition ${s.booked
                ?'cursor-not-allowed bg-deep/5 text-deep/30 line-through'
                :slot===s.time?'bg-teal text-white shadow-lg shadow-teal/30':'bg-mint text-tealdark hover:bg-teal hover:text-white'}`}>
              {fmtTime(s.time)}{s.booked?' · booked':''}</button>)}
          </div></>}
      </div>
      <div className="mt-6"><label className="label" htmlFor="b-reason">5 · Reason for visit *</label>
        <textarea id="b-reason" required rows={3} className="input" value={reason} onChange={e=>setReason(e.target.value)}
          placeholder="e.g. Fever and cough for two days, need a check-up"/></div>
      <button className="btn-coral mt-6 w-full" disabled={busy||!slot}>
        <CalendarCheck className="h-4 w-4"/>{busy?'Booking…':slot?`Confirm booking · ${fmtDate(date)} at ${fmtTime(slot)}`:'Select a slot to continue'}</button>
      <p className="mt-3 text-center text-xs text-deep/50">No payment now — pay the consultation fee at the clinic desk.</p>
    </form>
    <aside className="h-fit space-y-5">
      {doctor?<div className="card p-6">
        <div className="flex gap-4"><Avatar doctor={doctor}/>
          <div><h2 className="font-display text-xl font-semibold">{doctor.name}</h2>
          <p className="text-sm font-medium text-teal">{doctor.specialization}</p>
          <p className="text-xs text-deep/55">{doctor.department_name} · {doctor.room}</p></div></div>
        <div className="mt-5 space-y-2 border-t border-deep/8 pt-4 text-sm">
          <p className="flex justify-between"><span className="text-deep/55">Consultation fee</span><strong>{fmtFee(doctor.fee)}</strong></p>
          <p className="flex justify-between"><span className="text-deep/55">Clinic days</span>
            <strong>{[...new Set(doctor.availability.map(a=>a.day_name?.slice(0,3)))].join(', ')||'—'}</strong></p>
          {date&&<p className="flex justify-between"><span className="text-deep/55">Selected date</span><strong>{fmtDate(date)}</strong></p>}
          {slot&&<p className="flex justify-between"><span className="text-deep/55">Selected slot</span><strong>{fmtTime(slot)}</strong></p>}
        </div>
        <Link to={`/doctors/${doctor.slug}`} className="btn-ghost mt-5 w-full">View doctor profile</Link>
      </div>:<div className="card p-6 text-sm text-deep/60">
        <h2 className="font-display text-xl font-semibold text-deep">Need help choosing?</h2>
        <p className="mt-2">Not sure which department fits your symptoms? Start with General Medicine — the doctor will guide you.</p>
        <button className="btn-ghost mt-4" onClick={()=>navigate('/doctors')}>Browse all doctors</button></div>}
      <div className="rounded-3xl bg-mint/70 p-6 text-sm text-tealdark">
        <strong>Good to know:</strong> appointments start as <em>pending</em> and are confirmed by the clinic.
        You can cancel free of charge from your dashboard — the slot then opens for another patient.</div>
    </aside>
  </section></>;
}
