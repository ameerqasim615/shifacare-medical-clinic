import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Star, Clock, CalendarCheck, Stethoscope, HeartPulse, Baby, Sparkles, Bone, Smile, Activity } from 'lucide-react';
import { fmtFee, type Doctor, type Department } from '../lib/api';

export const ICONS: Record<string, any> = { Stethoscope, HeartPulse, Baby, Sparkles, Bone, Smile, Activity };
export function DeptIcon({ name, className='h-6 w-6' }:{name:string;className?:string}){
  const I = ICONS[name] || Stethoscope; return <I className={className}/>;
}
export function StatusBadge({ status }:{status:string}){
  const map:Record<string,string>={pending:'bg-amber-100 text-amber-800',confirmed:'bg-teal/15 text-tealdark',
    completed:'bg-emerald-100 text-emerald-800',cancelled:'bg-red-100 text-red-700',
    new:'bg-amber-100 text-amber-800',contacted:'bg-sky-100 text-sky-800',closed:'bg-deep/10 text-deep/60'};
  return <span className={`badge ${map[status]||'bg-deep/10 text-deep/60'}`}>{status}</span>;
}
export function Avatar({ doctor, size='h-20 w-20' }:{doctor:Doctor;size?:string}){
  const [err,setErr]=useState(false);
  if(!doctor.photo_url||err) return <div className={`${size} flex shrink-0 items-center justify-center rounded-2xl bg-mint font-display text-2xl font-bold text-tealdark`}>
    {doctor.name.replace('Dr. ','').split(' ').map(w=>w[0]).slice(0,2).join('')}</div>;
  return <img src={doctor.photo_url} alt={doctor.name} onError={()=>setErr(true)}
    className={`${size} shrink-0 rounded-2xl object-cover`} loading="lazy"/>;
}
export function DoctorCard({ doctor }:{doctor:Doctor}){
  const days=[...new Set(doctor.availability.map(a=>a.day_name?.slice(0,3)))].join(' · ');
  return <article className="card rise flex flex-col p-5 transition hover:-translate-y-1 hover:shadow-xl">
    <div className="flex gap-4"><Avatar doctor={doctor}/>
      <div className="min-w-0">
        <Link to={`/doctors/${doctor.slug}`} className="font-display text-lg font-semibold leading-tight hover:text-teal">{doctor.name}</Link>
        <p className="text-sm font-medium text-teal">{doctor.specialization}</p>
        <p className="mt-0.5 text-xs text-deep/55">{doctor.qualification}</p>
        <p className="mt-1 flex items-center gap-1 text-xs font-semibold"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400"/>{doctor.rating.toFixed(1)}
          <span className="font-normal text-deep/50">· {doctor.experience_years} yrs experience</span></p>
      </div></div>
    <div className="mt-4 flex flex-wrap gap-2">
      <span className="chip">{doctor.department_name}</span>
      {doctor.room&&<span className="chip">{doctor.room}</span>}
    </div>
    <p className="mt-3 flex items-center gap-1.5 text-xs text-deep/60"><Clock className="h-3.5 w-3.5"/>{days||'Schedule on request'}</p>
    <div className="mt-4 flex items-center justify-between border-t border-deep/8 pt-4">
      <div><p className="text-[11px] uppercase tracking-wide text-deep/45">Consultation</p>
        <p className="font-display text-lg font-bold">{fmtFee(doctor.fee)}</p></div>
      <Link to={`/book?doctor=${doctor.id}`} className="btn-primary !px-4 !py-2.5"><CalendarCheck className="h-4 w-4"/>Book</Link>
    </div>
  </article>;
}
export function DeptCard({ dept }:{dept:Department}){
  return <Link to={`/departments/${dept.slug}`} className="card group block p-6 transition hover:-translate-y-1 hover:shadow-xl">
    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-mint text-teal transition group-hover:bg-teal group-hover:text-white">
      <DeptIcon name={dept.icon}/></div>
    <h3 className="mt-4 font-display text-xl font-semibold">{dept.name}</h3>
    <p className="mt-1.5 line-clamp-3 text-sm leading-relaxed text-deep/60">{dept.description}</p>
    <p className="mt-4 text-xs font-bold uppercase tracking-wide text-teal">
      {dept.doctor_count??0} doctor{(dept.doctor_count??0)===1?'':'s'} · {dept.floor}</p>
  </Link>;
}
export function Empty({ title, text, action }:{title:string;text:string;action?:ReactNode}){
  return <div className="card px-6 py-14 text-center">
    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-mint text-teal"><Activity className="h-7 w-7"/></div>
    <h3 className="mt-4 font-display text-xl font-semibold">{title}</h3>
    <p className="mx-auto mt-1 max-w-sm text-sm text-deep/60">{text}</p>
    {action&&<div className="mt-5">{action}</div>}</div>;
}
export function Skeletons({n=6}:{n?:number}){
  return <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{Array.from({length:n}).map((_,i)=>
    <div key={i} className="card p-5"><div className="skeleton h-20 w-20 rounded-2xl"/><div className="skeleton mt-4 h-4 w-2/3 rounded"/><div className="skeleton mt-2 h-4 w-1/2 rounded"/><div className="skeleton mt-6 h-10 rounded-full"/></div>)}</div>;
}
export function Pagination({page,pages,onPage}:{page:number;pages:number;onPage:(p:number)=>void}){
  if(pages<=1) return null;
  return <div className="mt-8 flex items-center justify-center gap-2">
    <button className="btn-ghost !px-4 !py-2" disabled={page<=1} onClick={()=>onPage(page-1)}>Previous</button>
    <span className="text-sm font-semibold text-deep/60">Page {page} of {pages}</span>
    <button className="btn-ghost !px-4 !py-2" disabled={page>=pages} onClick={()=>onPage(page+1)}>Next</button></div>;
}
export function ConfirmModal({open,title,text,confirmLabel='Delete',onCancel,onConfirm,busy}:
  {open:boolean;title:string;text:string;confirmLabel?:string;onCancel:()=>void;onConfirm:()=>void;busy?:boolean}){
  if(!open) return null;
  return <div className="fixed inset-0 z-[90] flex items-center justify-center bg-deep/60 p-4" role="dialog" aria-modal="true">
    <div className="card w-full max-w-sm p-6">
      <h3 className="font-display text-xl font-semibold">{title}</h3>
      <p className="mt-2 text-sm text-deep/65">{text}</p>
      <div className="mt-6 flex gap-3"><button className="btn-ghost flex-1" onClick={onCancel}>Keep</button>
      <button className="btn-danger flex-1" disabled={busy} onClick={onConfirm}>{busy?'Working…':confirmLabel}</button></div>
    </div></div>;
}
export function Modal({open,title,onClose,children,wide}:
  {open:boolean;title:string;onClose:()=>void;children:ReactNode;wide?:boolean}){
  if(!open) return null;
  return <div className="fixed inset-0 z-[90] overflow-y-auto bg-deep/60 p-4" role="dialog" aria-modal="true">
    <div className={`card mx-auto my-8 w-full ${wide?'max-w-2xl':'max-w-lg'} p-6`}>
      <div className="mb-5 flex items-center justify-between"><h3 className="font-display text-xl font-semibold">{title}</h3>
      <button aria-label="Close" className="rounded-full p-1.5 hover:bg-mint" onClick={onClose}>✕</button></div>
      {children}</div></div>;
}
