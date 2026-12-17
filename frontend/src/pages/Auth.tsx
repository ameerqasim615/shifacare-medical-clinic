import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Cross, LogIn, UserPlus } from 'lucide-react';
import { useApp } from '../context/AppContext';

function Shell({title,text,children}:{title:string;text:string;children:React.ReactNode}){
  return <section className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-2">
    <div className="relative hidden overflow-hidden rounded-[2rem] bg-deep p-10 text-white lg:block">
      <img src="https://images.unsplash.com/photo-1631217868264-e5b90bb7e133?auto=format&fit=crop&w=1200&q=80" alt=""
        className="absolute inset-0 h-full w-full object-cover opacity-30" onError={e=>(e.currentTarget.style.display='none')}/>
      <div className="relative flex h-full flex-col justify-end">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal"><Cross className="h-6 w-6 fill-white"/></span>
        <h2 className="mt-5 font-display text-4xl font-bold leading-tight">Care that starts<br/>before you arrive.</h2>
        <p className="mt-3 max-w-sm text-white/80">Book, reschedule and track your appointments from one calm dashboard.</p>
      </div></div>
    <div className="card h-fit p-7 sm:p-9">
      <h1 className="font-display text-3xl font-bold">{title}</h1>
      <p className="mt-1.5 text-sm text-deep/60">{text}</p>{children}
    </div></section>;
}
export function Login(){
  const {login,toast}=useApp(); const navigate=useNavigate(); const loc=useLocation();
  const [email,setEmail]=useState(''); const [password,setPassword]=useState(''); const [busy,setBusy]=useState(false);
  const submit=async(e:FormEvent)=>{e.preventDefault();setBusy(true);
    try{const u=await login(email,password); toast(`Welcome back, ${u.name.split(' ')[0]}.`);
      navigate((loc.state as any)?.from || (u.role==='admin'?'/admin':'/dashboard'));}
    catch(err:any){toast(err.message,'error');}finally{setBusy(false);}};
  return <Shell title="Welcome back" text="Log in to book appointments and view your visit history.">
    <form onSubmit={submit} className="mt-6 space-y-4">
      <div><label className="label" htmlFor="email">Email</label>
        <input id="email" type="email" required className="input" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></div>
      <div><label className="label" htmlFor="password">Password</label>
        <input id="password" type="password" required className="input" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Your password"/></div>
      <button className="btn-primary w-full" disabled={busy}><LogIn className="h-4 w-4"/>{busy?'Logging in…':'Login'}</button>
    </form>
    <p className="mt-5 text-center text-sm text-deep/60">New to ShifaCare? <Link to="/register" className="font-bold text-teal">Create an account</Link></p>
  </Shell>;
}
export function Register(){
  const {register,toast}=useApp(); const navigate=useNavigate(); const [busy,setBusy]=useState(false);
  const [form,setForm]=useState({name:'',email:'',password:'',phone:'',gender:'',date_of_birth:'',blood_group:'',address:''});
  const f=(k:string)=>(e:any)=>setForm({...form,[k]:e.target.value});
  const submit=async(e:FormEvent)=>{e.preventDefault();setBusy(true);
    try{await register(Object.fromEntries(Object.entries(form).filter(([,v])=>v)));
      toast('Account created. Welcome to ShifaCare!'); navigate('/dashboard');}
    catch(err:any){toast(err.message,'error');}finally{setBusy(false);}};
  return <Shell title="Create your account" text="Register as a patient to book appointments online. Takes under a minute.">
    <form onSubmit={submit} className="mt-6 grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2"><label className="label" htmlFor="r-name">Full name *</label>
        <input id="r-name" required className="input" value={form.name} onChange={f('name')} placeholder="Your full name"/></div>
      <div><label className="label" htmlFor="r-email">Email *</label>
        <input id="r-email" type="email" required className="input" value={form.email} onChange={f('email')} placeholder="you@example.com"/></div>
      <div><label className="label" htmlFor="r-pass">Password * (8+ chars)</label>
        <input id="r-pass" type="password" required minLength={8} className="input" value={form.password} onChange={f('password')} placeholder="Choose a password"/></div>
      <div><label className="label" htmlFor="r-phone">Phone</label>
        <input id="r-phone" className="input" value={form.phone} onChange={f('phone')} placeholder="03xx-xxxxxxx"/></div>
      <div><label className="label" htmlFor="r-gender">Gender</label>
        <select id="r-gender" className="input" value={form.gender} onChange={f('gender')}>
          <option value="">Prefer not to say</option><option value="female">Female</option>
          <option value="male">Male</option><option value="other">Other</option></select></div>
      <div><label className="label" htmlFor="r-dob">Date of birth</label>
        <input id="r-dob" type="date" className="input" value={form.date_of_birth} onChange={f('date_of_birth')}/></div>
      <div><label className="label" htmlFor="r-blood">Blood group</label>
        <select id="r-blood" className="input" value={form.blood_group} onChange={f('blood_group')}>
          <option value="">Unknown</option>{['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(b=><option key={b}>{b}</option>)}</select></div>
      <div className="sm:col-span-2"><label className="label" htmlFor="r-addr">Address</label>
        <input id="r-addr" className="input" value={form.address} onChange={f('address')} placeholder="Street, area, city"/></div>
      <button className="btn-primary w-full sm:col-span-2" disabled={busy}><UserPlus className="h-4 w-4"/>{busy?'Creating account…':'Register'}</button>
    </form>
    <p className="mt-5 text-center text-sm text-deep/60">Already registered? <Link to="/login" className="font-bold text-teal">Login</Link></p>
  </Shell>;
}
