import { useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Cross, Menu, X, Phone, Mail, MapPin, Clock, CalendarCheck, LayoutDashboard, ShieldCheck, LogOut } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function Logo({ light }:{light?:boolean}){
  return <Link to="/" className="flex items-center gap-2.5">
    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal text-white shadow-lg shadow-teal/30"><Cross className="h-5 w-5 fill-white"/></span>
    <span className={`leading-none ${light?'text-white':'text-deep'}`}>
      <span className="font-display text-xl font-bold">ShifaCare</span>
      <span className={`block text-[10px] font-bold uppercase tracking-[0.22em] ${light?'text-mint':'text-teal'}`}>Medical Clinic</span>
    </span></Link>;
}
const nav=[['/','Home'],['/departments','Departments'],['/doctors','Doctors'],['/contact','Contact']] as const;
export function Layout(){
  const {user,logout}=useApp(); const navigate=useNavigate(); const [open,setOpen]=useState(false);
  const linkCls=({isActive}:{isActive:boolean})=>`rounded-full px-3.5 py-2 text-sm font-semibold transition ${isActive?'bg-mint text-tealdark':'text-deep/70 hover:text-teal'}`;
  return <div className="flex min-h-screen flex-col">
    <div className="bg-deep text-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs sm:px-6">
        <p className="flex items-center gap-4"><span className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5"/>0300-1112233</span>
        <span className="hidden items-center gap-1.5 sm:flex"><Clock className="h-3.5 w-3.5"/>Mon–Sat · 9 AM – 8 PM</span></p>
        <p className="font-semibold text-mint">Emergency? Call 1122 — this demo is not for emergencies.</p>
      </div></div>
    <header className="sticky top-0 z-50 border-b border-deep/8 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Logo/>
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {nav.map(([to,label])=><NavLink key={to} to={to} end={to==='/'} className={linkCls}>{label}</NavLink>)}
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          {user ? <>
            <Link to={user.role==='admin'?'/admin':'/dashboard'} className="btn-ghost !py-2.5">
              {user.role==='admin'?<ShieldCheck className="h-4 w-4"/>:<LayoutDashboard className="h-4 w-4"/>}
              {user.role==='admin'?'Admin':'My Dashboard'}</Link>
            <button className="btn-ghost !py-2.5" onClick={()=>{logout();navigate('/');}}><LogOut className="h-4 w-4"/>Logout</button>
          </> : <>
            <Link to="/login" className="btn-ghost !py-2.5">Login</Link>
            <Link to="/register" className="btn-ghost !py-2.5">Register</Link>
          </>}
          <Link to="/book" className="btn-coral !px-5 !py-2.5"><CalendarCheck className="h-4 w-4"/>Book Appointment</Link>
        </div>
        <button className="rounded-xl p-2 hover:bg-mint lg:hidden" aria-label="Menu" onClick={()=>setOpen(!open)}>
          {open?<X className="h-6 w-6"/>:<Menu className="h-6 w-6"/>}</button>
      </div>
      {open&&<nav className="border-t border-deep/8 px-4 py-3 lg:hidden" aria-label="Mobile">
        <div className="flex flex-col gap-1" onClick={()=>setOpen(false)}>
          {nav.map(([to,label])=><NavLink key={to} to={to} end={to==='/'} className={linkCls}>{label}</NavLink>)}
          <Link to="/book" className="btn-coral mt-2"><CalendarCheck className="h-4 w-4"/>Book Appointment</Link>
          {user?<>
            <Link to={user.role==='admin'?'/admin':'/dashboard'} className="btn-ghost mt-2">{user.role==='admin'?'Admin Panel':'My Dashboard'}</Link>
            <button className="btn-ghost mt-2" onClick={()=>{logout();navigate('/');}}>Logout ({user.name})</button>
          </>:<div className="mt-2 grid grid-cols-2 gap-2">
            <Link to="/login" className="btn-ghost">Login</Link><Link to="/register" className="btn-ghost">Register</Link></div>}
        </div></nav>}
    </header>
    <main className="flex-1"><Outlet/></main>
    <footer className="bg-deep text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-4">
        <div><Logo light/><p className="mt-4 text-sm leading-relaxed text-white/65">
          Calm, trusted family healthcare — experienced doctors, honest fees and appointments that respect your time.</p></div>
        <div><h4 className="font-display text-lg font-semibold">Quick Links</h4>
          <ul className="mt-3 space-y-2 text-sm text-white/70">
            <li><Link className="hover:text-mint" to="/departments">Departments</Link></li>
            <li><Link className="hover:text-mint" to="/doctors">Find a Doctor</Link></li>
            <li><Link className="hover:text-mint" to="/book">Book Appointment</Link></li>
            <li><Link className="hover:text-mint" to="/contact">Contact Us</Link></li></ul></div>
        <div><h4 className="font-display text-lg font-semibold">Clinic Hours</h4>
          <ul className="mt-3 space-y-2 text-sm text-white/70">
            <li>Mon – Thu · 9 AM – 8 PM</li><li>Friday · 9 AM – 12 PM, 3 – 8 PM</li>
            <li>Saturday · 10 AM – 4 PM</li><li>Sunday · Closed</li></ul></div>
        <div><h4 className="font-display text-lg font-semibold">Visit Us</h4>
          <ul className="mt-3 space-y-2.5 text-sm text-white/70">
            <li className="flex gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-mint"/>12-B Main Boulevard, Gulberg, Lahore (demo address)</li>
            <li className="flex gap-2"><Phone className="mt-0.5 h-4 w-4 shrink-0 text-mint"/>0300-1112233</li>
            <li className="flex gap-2"><Mail className="mt-0.5 h-4 w-4 shrink-0 text-mint"/>care@shifacare.demo</li></ul></div>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-white/50">
        © {new Date().getFullYear()} ShifaCare Clinic — portfolio demo with fictional data. Not a real medical service.</div>
    </footer>
  </div>;
}
export function PageHero({eyebrow,title,text,children}:{eyebrow:string;title:string;text:string;children?:ReactNode}){
  return <section className="relative overflow-hidden bg-deep text-white">
    <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-teal/40 blur-3xl"/>
    <div className="pointer-events-none absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-coral/25 blur-3xl"/>
    <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6">
      <p className="text-xs font-bold uppercase tracking-[0.25em] text-mint">{eyebrow}</p>
      <h1 className="mt-3 max-w-2xl font-display text-4xl font-bold leading-tight sm:text-5xl">{title}</h1>
      <p className="mt-4 max-w-2xl text-white/75">{text}</p>{children}
    </div></section>;
}
