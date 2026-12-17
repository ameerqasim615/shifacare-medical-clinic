import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Search, ShieldCheck, Clock, HeartHandshake, CalendarCheck, Star, MapPin, Phone, Mail, Send, ArrowRight, BadgeCheck } from 'lucide-react';
import { api, qs, fmtFee, fmtTime, DAYS, type Department, type Doctor, type Paged } from '../lib/api';
import { useApp } from '../context/AppContext';
import { PageHero } from '../components/layout';
import { DoctorCard, DeptCard, DeptIcon, Empty, Skeletons, Pagination, Avatar } from '../components/ui';

export function Home(){
  const [depts,setDepts]=useState<Department[]>([]); const [docs,setDocs]=useState<Doctor[]>([]);
  const [stats,setStats]=useState<any>(null); const [q,setQ]=useState(''); const navigate=useNavigate();
  useEffect(()=>{ api<Paged<Department>>('/api/departments?limit=6').then(r=>setDepts(r.data)).catch(()=>{});
    api<Paged<Doctor>>('/api/doctors?limit=4&sort=rating').then(r=>setDocs(r.data)).catch(()=>{});
    api<any>('/api/meta').then(r=>setStats(r.stats)).catch(()=>{}); },[]);
  return <>
    <section className="relative overflow-hidden bg-deep text-white">
      <img src="https://images.unsplash.com/photo-1666214280557-f1b5022eb634?auto=format&fit=crop&w=1800&q=80" alt=""
        className="absolute inset-0 h-full w-full object-cover opacity-25" onError={e=>(e.currentTarget.style.display='none')}/>
      <div className="absolute inset-0 bg-gradient-to-r from-deep via-deep/85 to-teal/40"/>
      <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1.2fr_.8fr] lg:py-28">
        <div className="rise">
          <p className="chip !bg-white/10 !text-mint"><HeartHandshake className="h-4 w-4"/> Care you can trust, close to home</p>
          <h1 className="mt-5 font-display text-5xl font-bold leading-[1.05] sm:text-6xl">
            Your health, in <span className="text-mint">gentle</span> hands.</h1>
          <p className="mt-5 max-w-xl text-lg text-white/80">
            Experienced doctors, clear fees and real appointment slots — book your visit online in under a minute, no phone queues.</p>
          <form className="mt-8 flex max-w-xl gap-2 rounded-full bg-white p-2 shadow-2xl"
            onSubmit={e=>{e.preventDefault();navigate(`/doctors?search=${encodeURIComponent(q)}`);}}>
            <label className="flex flex-1 items-center gap-2 px-3 text-deep">
              <Search className="h-5 w-5 shrink-0 text-teal"/>
              <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search doctor, specialty or department…"
                className="w-full bg-transparent py-2 text-sm outline-none placeholder:text-deep/45"/></label>
            <button className="btn-primary shrink-0">Find Doctor</button>
          </form>
          <div className="mt-8 flex flex-wrap gap-x-8 gap-y-3 text-sm">
            {[['doctors','Expert doctors'],['departments','Departments'],['patients','Registered patients'],['appointments','Visits completed']].map(([k,l])=>
              <div key={k}><p className="font-display text-3xl font-bold text-mint">{stats?stats[k]:'—'}</p><p className="text-white/65">{l}</p></div>)}
          </div>
        </div>
        <div className="card rise hidden p-6 text-deep lg:block" style={{animationDelay:'.15s'}}>
          <h2 className="flex items-center gap-2 font-display text-xl font-semibold"><CalendarCheck className="h-5 w-5 text-teal"/>How booking works</h2>
          <ol className="mt-5 space-y-4">
            {[['1','Choose your doctor','Browse departments and real clinic timings.'],
              ['2','Pick a free slot','Only genuinely available times are shown — no double-booking.'],
              ['3','Get confirmed','The clinic confirms your visit; manage or cancel anytime from your dashboard.']].map(([n,t,d])=>
              <li key={n} className="flex gap-3.5"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-mint font-display font-bold text-tealdark">{n}</span>
              <div><p className="font-semibold">{t}</p><p className="text-sm text-deep/60">{d}</p></div></li>)}
          </ol>
          <Link to="/book" className="btn-coral mt-6 w-full">Book an Appointment <ArrowRight className="h-4 w-4"/></Link>
          <p className="mt-3 text-center text-xs text-deep/50">Demo system — all doctors & patients are fictional.</p>
        </div>
      </div>
    </section>

    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-xs font-bold uppercase tracking-[0.25em] text-teal">Our Departments</p>
        <h2 className="mt-2 font-display text-3xl font-bold sm:text-4xl">Specialist care under one roof</h2></div>
        <Link to="/departments" className="btn-ghost">All departments <ArrowRight className="h-4 w-4"/></Link></div>
      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {depts.length?depts.map(d=><DeptCard key={d.id} dept={d}/>):<Skeletons n={3}/>}</div>
    </section>

    <section className="bg-white py-16"><div className="mx-auto max-w-7xl px-4 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-xs font-bold uppercase tracking-[0.25em] text-teal">Meet the Doctors</p>
        <h2 className="mt-2 font-display text-3xl font-bold sm:text-4xl">Top-rated this month</h2></div>
        <Link to="/doctors" className="btn-ghost">All doctors <ArrowRight className="h-4 w-4"/></Link></div>
      <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {docs.length?docs.map(d=><DoctorCard key={d.id} doctor={d}/>):<Skeletons n={4}/>}</div>
    </div></section>

    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
      <div className="grid gap-5 md:grid-cols-3">
        {[[ShieldCheck,'Honest, upfront fees','Consultation fees are shown before you book. No surprises at the desk.'],
          [Clock,'On-time appointments','Real slot management means your booked time is yours — no double-booking, ever.'],
          [HeartHandshake,'Care that listens','Doctors who explain your condition and treatment in simple, clear words.']].map(([Icon,t,d]:any)=>
          <div key={t} className="card p-7"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-mint text-teal"><Icon className="h-6 w-6"/></span>
            <h3 className="mt-4 font-display text-xl font-semibold">{t}</h3><p className="mt-1.5 text-sm leading-relaxed text-deep/60">{d}</p></div>)}
      </div>
      <div className="relative mt-12 overflow-hidden rounded-[2rem] bg-teal px-6 py-12 text-center text-white sm:px-12">
        <div className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl"/>
        <h2 className="relative font-display text-3xl font-bold sm:text-4xl">Feeling unwell? Don't wait it out.</h2>
        <p className="relative mx-auto mt-3 max-w-xl text-white/85">Book a same-week slot with a doctor you choose, and arrive knowing your time is reserved.</p>
        <Link to="/book" className="btn-coral relative mt-7 !bg-white !text-tealdark">Book Your Visit</Link>
      </div>
    </section>
  </>;
}

export function Departments(){
  const [params,setParams]=useSearchParams();
  const [data,setData]=useState<Paged<Department>|null>(null); const [err,setErr]=useState('');
  const search=params.get('search')||''; const page=+(params.get('page')||1);
  useEffect(()=>{ api<Paged<Department>>(`/api/departments${qs({search,page,limit:9})}`)
    .then(setData).catch(e=>setErr(e.message)); },[search,page]);
  return <><PageHero eyebrow="Departments" title="Specialist departments"
    text="From everyday family medicine to cardiology and dentistry — find the right department and its doctors."/>
  <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
    <div className="card mb-8 flex max-w-xl items-center gap-2 p-2">
      <Search className="ml-2 h-5 w-5 text-teal"/>
      <input className="w-full bg-transparent py-2 text-sm outline-none" placeholder="Search departments…"
        value={search} onChange={e=>setParams(e.target.value?{search:e.target.value}:{})}/></div>
    {err?<Empty title="Could not load departments" text={err}/>
      :!data?<Skeletons/>
      :data.data.length===0?<Empty title="No departments found" text="Try a different search term."/>
      :<><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{data.data.map(d=><DeptCard key={d.id} dept={d}/>)}</div>
        <Pagination page={data.page} pages={data.pages} onPage={p=>setParams({search,page:String(p)})}/></>}
  </section></>;
}

export function DepartmentDetail(){
  const {slug}=useParams(); const [dept,setDept]=useState<Department|null>(null); const [err,setErr]=useState('');
  useEffect(()=>{ api<{data:Department}>(`/api/departments/${slug}`).then(r=>setDept(r.data)).catch(e=>setErr(e.message)); },[slug]);
  if(err) return <section className="mx-auto max-w-3xl px-4 py-16"><Empty title="Department not found" text={err}
    action={<Link to="/departments" className="btn-primary">Browse departments</Link>}/></section>;
  if(!dept) return <section className="mx-auto max-w-7xl px-4 py-16"><Skeletons n={3}/></section>;
  return <><PageHero eyebrow={dept.floor} title={dept.name} text={dept.description}>
      <div className="mt-6 flex items-center gap-3 text-mint"><DeptIcon name={dept.icon} className="h-8 w-8"/>
      <span className="font-semibold">{dept.doctors?.length||0} doctors in this department</span></div></PageHero>
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <h2 className="font-display text-3xl font-bold">Doctors in {dept.name}</h2>
      {dept.doctors?.length?<div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {dept.doctors.map(d=><DoctorCard key={d.id} doctor={d}/>)}</div>
        :<div className="mt-7"><Empty title="No doctors listed yet" text="Please check back soon or contact the clinic."/></div>}
    </section></>;
}

export function Doctors(){
  const [params,setParams]=useSearchParams();
  const [data,setData]=useState<Paged<Doctor>|null>(null); const [depts,setDepts]=useState<Department[]>([]);
  const search=params.get('search')||'', department=params.get('department')||'', sort=params.get('sort')||'rating',
        day=params.get('day')||'', maxFee=params.get('max_fee')||'', page=+(params.get('page')||1);
  useEffect(()=>{api<Paged<Department>>('/api/departments?limit=50').then(r=>setDepts(r.data)).catch(()=>{});},[]);
  useEffect(()=>{ setData(null);
    api<Paged<Doctor>>(`/api/doctors${qs({search,department,sort,day,max_fee:maxFee,page,limit:9})}`)
      .then(setData).catch(()=>setData({data:[],page:1,limit:9,total:0,pages:1})); },[search,department,sort,day,maxFee,page]);
  const set=(k:string,v:string)=>{const p=new URLSearchParams(params); v?p.set(k,v):p.delete(k); p.delete('page'); setParams(p);};
  return <><PageHero eyebrow="Our Doctors" title="Find your doctor"
    text="Search by name or specialty, filter by department, available day and fee — then book a real free slot."/>
  <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
    <div className="card mb-8 grid gap-3 p-4 md:grid-cols-[1.4fr_1fr_1fr_1fr_1fr]">
      <label className="flex items-center gap-2 rounded-xl border border-deep/15 px-3">
        <Search className="h-4 w-4 shrink-0 text-teal"/>
        <input className="w-full py-3 text-sm outline-none" placeholder="Search name / specialty…" value={search} onChange={e=>set('search',e.target.value)}/></label>
      <select className="input" value={department} onChange={e=>set('department',e.target.value)} aria-label="Department">
        <option value="">All departments</option>{depts.map(d=><option key={d.id} value={d.slug}>{d.name}</option>)}</select>
      <select className="input" value={day} onChange={e=>set('day',e.target.value)} aria-label="Available day">
        <option value="">Any day</option>{DAYS.map((d,i)=><option key={d} value={i}>{d}</option>)}</select>
      <select className="input" value={maxFee} onChange={e=>set('max_fee',e.target.value)} aria-label="Max fee">
        <option value="">Any fee</option><option value="2000">Up to Rs 2,000</option><option value="3000">Up to Rs 3,000</option><option value="4000">Up to Rs 4,000</option></select>
      <select className="input" value={sort} onChange={e=>set('sort',e.target.value)} aria-label="Sort">
        <option value="rating">Top rated</option><option value="fee_asc">Fee: low to high</option>
        <option value="fee_desc">Fee: high to low</option><option value="experience">Most experienced</option><option value="name">Name A–Z</option></select>
    </div>
    {!data?<Skeletons/>
      :data.data.length===0?<Empty title="No doctors match" text="Try widening your filters — another day or department may have availability."
        action={<button className="btn-primary" onClick={()=>setParams({})}>Clear filters</button>}/>
      :<><p className="mb-5 text-sm font-semibold text-deep/55">{data.total} doctor{data.total===1?'':'s'} found</p>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{data.data.map(d=><DoctorCard key={d.id} doctor={d}/>)}</div>
        <Pagination page={data.page} pages={data.pages} onPage={p=>{const x=new URLSearchParams(params);x.set('page',String(p));setParams(x);}}/></>}
  </section></>;
}

export function DoctorDetail(){
  const {slug}=useParams(); const [doc,setDoc]=useState<Doctor|null>(null); const [err,setErr]=useState('');
  useEffect(()=>{api<{data:Doctor}>(`/api/doctors/${slug}`).then(r=>setDoc(r.data)).catch(e=>setErr(e.message));},[slug]);
  if(err) return <section className="mx-auto max-w-3xl px-4 py-16"><Empty title="Doctor not found" text={err}
    action={<Link to="/doctors" className="btn-primary">Browse doctors</Link>}/></section>;
  if(!doc) return <section className="mx-auto max-w-7xl px-4 py-16"><Skeletons n={3}/></section>;
  return <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
    <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr]">
      <div className="card p-7">
        <div className="flex flex-wrap gap-5"><Avatar doctor={doc} size="h-32 w-32"/>
          <div className="min-w-0 flex-1">
            <p className="chip">{doc.department_name}</p>
            <h1 className="mt-2 font-display text-4xl font-bold">{doc.name}</h1>
            <p className="mt-1 text-lg font-medium text-teal">{doc.specialization}</p>
            <p className="text-sm text-deep/60">{doc.qualification}</p>
            <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400"/>{doc.rating.toFixed(1)} patient rating
              <span className="font-normal text-deep/50">· {doc.experience_years} years experience · {doc.room}</span></p>
          </div></div>
        <h2 className="mt-8 font-display text-2xl font-semibold">About</h2>
        <p className="mt-2 leading-relaxed text-deep/70">{doc.bio}</p>
        <h2 className="mt-8 font-display text-2xl font-semibold">Clinic timings</h2>
        <div className="mt-3 overflow-hidden rounded-2xl border border-deep/10">
          {doc.availability.length?doc.availability.map((a,i)=>
            <div key={i} className={`flex items-center justify-between px-4 py-3 text-sm ${i%2?'bg-mist':'bg-white'}`}>
              <span className="font-semibold">{a.day_name}</span>
              <span className="text-deep/65">{fmtTime(a.start_time)} – {fmtTime(a.end_time)} · {a.slot_minutes}-min slots</span></div>)
            :<p className="px-4 py-3 text-sm text-deep/60">Schedule available on request — please contact the clinic.</p>}
        </div>
      </div>
      <aside className="card h-fit p-7 lg:sticky lg:top-32">
        <p className="text-xs font-bold uppercase tracking-wide text-deep/45">Consultation fee</p>
        <p className="mt-1 font-display text-4xl font-bold">{fmtFee(doc.fee)}</p>
        <ul className="mt-5 space-y-2.5 text-sm text-deep/70">
          <li className="flex gap-2"><BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal"/>Verified clinic doctor</li>
          <li className="flex gap-2"><Clock className="mt-0.5 h-4 w-4 shrink-0 text-teal"/>30-minute appointments</li>
          <li className="flex gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-teal"/>{doc.room}, ShifaCare Clinic</li>
        </ul>
        <Link to={`/book?doctor=${doc.id}`} className="btn-coral mt-6 w-full"><CalendarCheck className="h-4 w-4"/>Book Appointment</Link>
        <p className="mt-3 text-center text-xs text-deep/50">Free cancellation from your dashboard.</p>
      </aside>
    </div>
    {!!doc.related?.length&&<><h2 className="mt-14 font-display text-3xl font-bold">More in {doc.department_name}</h2>
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{doc.related.map(d=><DoctorCard key={d.id} doctor={d}/>)}</div></>}
  </section>;
}

export function Contact(){
  const {toast}=useApp(); const [busy,setBusy]=useState(false);
  const [form,setForm]=useState({name:'',email:'',phone:'',subject:'General inquiry',message:''});
  const submit=async(e:FormEvent)=>{e.preventDefault();setBusy(true);
    try{const r=await api<{message:string}>('/api/contact',{method:'POST',body:JSON.stringify(form)});
      toast(r.message);setForm({name:'',email:'',phone:'',subject:'General inquiry',message:''});}
    catch(err:any){toast(err.message,'error');}finally{setBusy(false);}};
  const f=(k:string)=>(e:any)=>setForm({...form,[k]:e.target.value});
  return <><PageHero eyebrow="Contact" title="Talk to the clinic"
    text="Questions about timings, departments or your appointment? Send a message — it is stored and answered by our front desk."/>
  <section className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[1fr_1.3fr]">
    <div className="space-y-4">
      {[[MapPin,'Visit','12-B Main Boulevard, Gulberg, Lahore (demo address)'],
        [Phone,'Call','0300-1112233 · Mon–Sat 9 AM – 8 PM'],
        [Mail,'Email','care@shifacare.demo'],
        [Clock,'Clinic hours','Mon–Thu 9–8 · Fri 9–12 & 3–8 · Sat 10–4 · Sun closed']].map(([Icon,t,d]:any)=>
        <div key={t} className="card flex gap-4 p-5"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-mint text-teal"><Icon className="h-5 w-5"/></span>
          <div><h3 className="font-semibold">{t}</h3><p className="text-sm text-deep/60">{d}</p></div></div>)}
      <div className="rounded-3xl bg-red-50 p-5 text-sm text-red-800">
        <strong>Medical emergency?</strong> Please call <strong>1122</strong> or go to your nearest emergency department.
        This demo website cannot help in an emergency.</div>
    </div>
    <form onSubmit={submit} className="card h-fit p-7">
      <h2 className="font-display text-2xl font-semibold">Send a message</h2>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="c-name">Your name *</label>
          <input id="c-name" required className="input" value={form.name} onChange={f('name')} placeholder="Full name"/></div>
        <div><label className="label" htmlFor="c-email">Email *</label>
          <input id="c-email" required type="email" className="input" value={form.email} onChange={f('email')} placeholder="you@example.com"/></div>
        <div><label className="label" htmlFor="c-phone">Phone</label>
          <input id="c-phone" className="input" value={form.phone} onChange={f('phone')} placeholder="03xx-xxxxxxx"/></div>
        <div><label className="label" htmlFor="c-subject">Subject</label>
          <select id="c-subject" className="input" value={form.subject} onChange={f('subject')}>
            {['General inquiry','Appointment help','Clinic timings','Fees & billing','Feedback'].map(s=><option key={s}>{s}</option>)}</select></div>
      </div>
      <div className="mt-4"><label className="label" htmlFor="c-msg">Message *</label>
        <textarea id="c-msg" required rows={5} className="input" value={form.message} onChange={f('message')}
          placeholder="How can we help?"/></div>
      <button className="btn-primary mt-5 w-full" disabled={busy}><Send className="h-4 w-4"/>{busy?'Sending…':'Send Message'}</button>
    </form>
  </section></>;
}
