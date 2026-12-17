export type Role = 'admin' | 'patient';
export interface User { id:number; name:string; email:string; role:Role; phone?:string|null; gender?:string|null;
  date_of_birth?:string|null; blood_group?:string|null; address?:string|null; is_active?:number; created_at?:string; appointment_count?:number }
export interface Availability { id?:number; doctor_id?:number; day_of_week:number; day_name?:string; start_time:string; end_time:string; slot_minutes:number }
export interface Department { id:number; name:string; slug:string; description:string; icon:string; floor:string; is_active?:number; doctor_count?:number; doctors?:Doctor[] }
export interface Doctor { id:number; department_id:number; department_name?:string; department_slug?:string; name:string; slug:string;
  specialization:string; qualification:string; experience_years:number; fee:number; bio:string; room:string;
  photo_url?:string|null; rating:number; is_active?:boolean|number; availability:Availability[]; related?:Doctor[] }
export type ApptStatus = 'pending'|'confirmed'|'completed'|'cancelled';
export interface Appointment { id:number; patient_id:number; doctor_id:number; department_id:number;
  appointment_date:string; time_slot:string; reason:string; notes?:string; status:ApptStatus;
  doctor_name?:string; specialization?:string; department_name?:string;
  patient_name?:string; patient_email?:string; patient_phone?:string; created_at?:string }
export interface Inquiry { id:number; name:string; email:string; phone?:string|null; subject:string; message:string; status:string; created_at:string }
export interface Paged<T> { data:T[]; page:number; limit:number; total:number; pages:number }
export interface Slot { time:string; booked:boolean; past:boolean }

const BASE = (import.meta.env.VITE_API_URL as string|undefined) || '';
export const getToken = () => localStorage.getItem('shifacare_token');
export const setToken = (t:string|null) => t ? localStorage.setItem('shifacare_token',t) : localStorage.removeItem('shifacare_token');
export class ApiError extends Error { status:number; constructor(m:string,s:number){super(m);this.status=s;} }
export async function api<T>(path:string, options:RequestInit={}):Promise<T>{
  const token=getToken(); let res:Response;
  try{ res=await fetch(`${BASE}${path}`,{...options,headers:{'Content-Type':'application/json',
    ...(token?{Authorization:`Bearer ${token}`}:{}),...(options.headers||{})}}); }
  catch{ throw new ApiError('Cannot reach the server. Is the API running?',0); }
  const data=await res.json().catch(()=>({}));
  if(!res.ok) throw new ApiError((data as any).error||`Request failed (${res.status})`,res.status);
  return data as T;
}
export const qs=(params:Record<string,string|number|undefined>)=>{const p=new URLSearchParams();
  Object.entries(params).forEach(([k,v])=>{if(v!==undefined&&v!=='')p.set(k,String(v));});
  const s=p.toString(); return s?`?${s}`:'';};
export const fmtFee=(n:number)=>'Rs '+n.toLocaleString('en-PK');
export const fmtDate=(d:string)=>new Date(d+'T00:00:00').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric'});
export const fmtTime=(t:string)=>{const[h,m]=t.split(':').map(Number);const ap=h>=12?'PM':'AM';return `${h%12||12}:${String(m).padStart(2,'0')} ${ap}`;};
export const DAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
