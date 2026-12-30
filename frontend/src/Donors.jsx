import Predictions from './Predictions.jsx'
import React,{useState,useEffect} from 'react'
import {Users,HeartPulse,Droplets,Plus,ArrowLeft,History,Pencil,Search,LogOut,Droplet,Building2,Database,MapPin,ChevronLeft,ChevronRight,CheckCircle2} from 'lucide-react'

const blood=['A+','A−','B+','B−','AB+','AB−','O+','O−']
// Demo aliases only. Index is the saved synthetic code. Never sort this array in place.
const cities=['Hyderabad','Bengaluru','Chennai','Vijayawada','Visakhapatnam','Warangal','Guntur','Tirupati','Nellore','Kurnool','Mumbai','Delhi','Pune','Kolkata','Kochi','Coimbatore','Ahmedabad','Jaipur','Lucknow','Bhubaneswar']
const displayDate=value=>new Date(value+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})
const flags=['Diabetes','Hypertension','Recent_Surgery','Chronic_Illness','Smoking','Eligible_To_Donate']
const metrics=['Height_cm','Weight_kg','Hemoglobin_gdl','Systolic_BP','Diastolic_BP']
const initial={q:'',city:'',group:'',page:1}
const today=()=>new Date().toLocaleDateString('sv-SE')
function Options({items}){
 const entries=items.map((v,i)=>[v,i])
 if(items===cities)entries.sort(([a],[b])=>a.localeCompare(b))
 return entries.map(([v,i])=><option key={i} value={i}>{v}</option>)
}
function Editor({row,save,busy}){
 const [values,update]=useState(row)
 const reasons=[]
 if(+values.Weight_kg>0 && +values.Weight_kg<45)reasons.push('Weight below 45 kg')
 if(+values.Hemoglobin_gdl>0 && +values.Hemoglobin_gdl<12.5)reasons.push('Hemoglobin below 12.5 g/dL')
 function submit(e){
  e.preventDefault()
  const data=Object.fromEntries(new FormData(e.target))
  for(const key of [...metrics,...flags,'City','Blood_Group','Gender','Alcohol_Use']) data[key]=Number(data[key])
  if(!data.email)data.email=null
  save(data)
 }
 function choice(key,items,title=key.replaceAll('_',' ')){
  return <label key={key}>{title}<select required name={key} defaultValue={row[key]??''}>
   <option value="" disabled>Select</option><Options items={items}/></select></label>
 }
 return <form onSubmit={submit} className="panel editor grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
 <h2 className="col-span-full text-2xl font-bold">Personal details</h2>
 <label>Full name<input required minLength={2} maxLength={100} name="name" defaultValue={row.name}/></label>
 <label>Phone<input type="tel" required name="phone" minLength={5} maxLength={25} defaultValue={row.phone}/></label>
 <label>Email (optional)<input type="email" name="email" defaultValue={row.email||''}/></label>
 <label>Birth date<input type="date" name="birth_date" max={today()} required defaultValue={row.birth_date}/></label>
 {choice('Gender',['Female','Male','Other'])}{choice('Blood_Group',blood,'Blood group')}{choice('City',cities)}
 <p className="sm:col-span-2 self-end text-stone-600">City names are sample labels for this demo.</p>
 <h3 className="col-span-full font-bold border-t pt-5">Measurements and lifestyle</h3>
 {metrics.map((k,i)=><label key={k}>{['Height (cm)','Weight (kg)','Hemoglobin (g/dL)','Systolic BP','Diastolic BP'][i]}
 <input required type="number" onChange={e=>update({...values,[k]:e.target.value})} step={i<3?'0.1':1} min={i<3?'0.1':1} name={k} defaultValue={row[k]}/></label>)}
 {choice('Alcohol_Use',['None','Occasional','Frequent'])}
 <h3 className="col-span-full font-bold border-t pt-5">Health history and eligibility</h3>
 {flags.slice(0,-1).map(k=>choice(k,['No','Yes']))}
 {reasons.length?<div role="status" className="col-span-full rounded-xl bg-rose-50 p-4 text-rose-900"><strong>Deferred</strong> · {reasons.join(' · ')}<input type="hidden" name="Eligible_To_Donate" value="0"/></div>:
 choice('Eligible_To_Donate',['No','Yes'],'Staff screening passed')}
 <p className="col-span-full text-stone-600">350 mL whole blood · Minimum weight 45 kg and hemoglobin 12.5 g/dL. Full donor assessment is still required.</p>
 <div className="col-span-full"><button className="btn" disabled={busy}>Save donor</button></div>
 </form>
}

export default function Donors({api,user,logout}){
 const [filters,change]=useState(initial),[data,set]=useState(null),[version,reload]=useState(0)
 const [edit,select]=useState(null),[history,show]=useState(null),[busy,lock]=useState(false),[error,warn]=useState('')
 useEffect(()=>{
  let active=true
  warn('')
  const timer=setTimeout(()=>{
   api('donors/search',{...filters,city:filters.city===''?null:+filters.city,group:filters.group===''?null:+filters.group})
    .then(d=>{
     if(d.rows.some(r=>!Array.isArray(r.reasons)))throw Error('Restart Pulse with bash local.sh to enable screening checks.')
     if(active)set(d)
    }).catch(e=>{if(active)warn(e.message)})
  },200)
  return ()=>{active=false;clearTimeout(timer)}
 },[filters,version])
 function filter(key,value){warn('');change({...filters,page:1,[key]:value})}
 async function run(fn){
  lock(true);warn('')
  try{await fn()}catch(e){warn(e.message)}finally{lock(false)}
 }
 useEffect(()=>{window.scrollTo(0,0)},[edit,history])
 function close(){select(null);show(null);warn('')}
 function save(profile){
  run(async()=>{
   await api(edit.id?'donors/'+edit.id:'donors',profile,edit.id?'PUT':'POST')
   close();change(initial);reload(v=>v+1)
  })
 }
 async function view(row){
  const entries=await api('donors/'+row.id+'/history')
  show({row,entries})
 }
 function record(e){
  e.preventDefault()
  const form=e.currentTarget
  const entry=Object.fromEntries(new FormData(form))
  run(async()=>{
   await api('donors/'+history.row.id+'/history',entry)
   form.reset();reload(v=>v+1);await view(history.row)
  })
 }
 const [ai,setAI]=useState(false)
 const home=!history&&!edit
 const active=filters.city!==''||filters.group!==''||filters.q!==''
 return <div className="workspace">
 <header className="top"><div className="wrap">
 <button className="brand" onClick={()=>{close();setAI(false)}}><Droplet fill="currentColor"/>Pulse</button>
 <div className="org"><Building2 size={18}/><span>{user.name}</span></div>
 <button className="exit" onClick={logout}><LogOut size={17}/>Sign out</button>
 </div></header>
 <main className="wrap space-y-6">
 <nav className="tabs"><button aria-pressed={!ai} disabled={busy} onClick={()=>{close();setAI(false)}}>Donor directory</button>
 <button aria-pressed={ai===true} disabled={busy} onClick={()=>{close();setAI(true)}}>AI Predictions</button>
 <button aria-pressed={ai==='shap'} disabled={busy} onClick={()=>{close();setAI('shap')}}>SHAP Analytics</button></nav>
 {ai?<><Predictions analytics={ai==='shap'} api={api} openHistory={r=>run(async()=>{await view(r);setAI(false)})}/>{error&&<p role="alert">{error}</p>}</>:<>
 {(history||edit)&&<button disabled={busy} className="flex gap-2" onClick={close}><ArrowLeft/>Donor management</button>}
 <div className="pageTitle">
 <div><small>{home?'ORGANIZATION DASHBOARD':'DONOR MANAGEMENT'}</small>
 <h1>{home?'Donor overview':history?'Donation history':edit.id?'Edit donor':'Add donor'}</h1></div>
 {home&&<div className="actions"><button className="outlineBtn" disabled={busy} onClick={()=>run(async()=>{await api('donors/demo',{});change(initial);reload(v=>v+1)})}><Database size={16}/>Load demo donors</button>
 <button className="btn" disabled={busy} onClick={()=>{warn('');select({})}}><Plus size={18}/>Add donor</button></div>}
 </div>
 {error&&<p role="alert" className="text-rose-800 bg-rose-50 p-4 rounded-xl">{error}</p>}
 {edit?<Editor row={edit} save={save} busy={busy}/>:history?
 <div className="panel space-y-6">
 <h2 className="text-2xl font-bold">{history.row.name}</h2>
 <p>{cities[history.row.City]} · {blood[history.row.Blood_Group]} · {history.entries.length} donations · {history.entries.reduce((n,r)=>n+r.volume_cc,0)} mL</p>
 <form onSubmit={record} className="flex flex-wrap items-end gap-4">
 <label>Donation date<input name="donated_on" type="date" required max={today()}/></label>
 <label>Volume (mL)<input name="volume_cc" type="number" required min="1" max="10000"/></label>
 <button className="btn" disabled={busy}>Record donation</button></form>
 {history.entries.length===0&&<p>No donations yet.</p>}
 {history.entries.map(x=><div key={x.donated_on} className="border-t border-stone-200 pt-4 flex justify-between"><time>{displayDate(x.donated_on)}</time><b>{x.volume_cc} mL</b></div>)}
 </div>:<>
 <div className="stats">
 {[[Users,'Total donors','total'],[HeartPulse,'Screened in','eligible'],[Droplets,'Total donations','donations']].map(([Icon,title,k])=>
 <div key={k} className={'stat '+k}><div className="statIcon"><Icon size={24}/></div>
 <div><p>{title}</p><strong>{data?.[k]??'–'}</strong></div>
 {k==='total'&&<svg aria-hidden="true" viewBox="0 0 150 80"><path d="M0 43H37L48 32 58 53 73 6 90 73 103 34 110 43H150" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round"/></svg>}
 </div>)}</div>
 <section className="directory">
 <div className="dirTitle"><h2>Donor directory</h2><span>Demo workspace</span></div>
 <div className="tools">
 <div><Search/><input aria-label="Search donors" type="search" placeholder="Search by name, ID, phone or email" maxLength={100} value={filters.q} onChange={e=>filter('q',e.target.value)}/></div>
 <div><Droplet/><select aria-label="Blood group" value={filters.group} onChange={e=>filter('group',e.target.value)}><option value="">All blood groups</option><Options items={blood}/></select></div>
 <div><MapPin/><select aria-label="City" value={filters.city} onChange={e=>filter('city',e.target.value)}><option value="">All cities</option><Options items={cities}/></select></div>
 {active&&<button onClick={()=>change({...initial})}>Clear filters</button>}</div>
 {!data?!error&&<p className="p-8">Loading…</p>:!data.rows.length?
 <div className="empty"><Users size={32}/><h2>{active?'No matching donors':'Your directory is empty'}</h2>
 <p>{active?'Try a different city, blood group or search term.':'Add your first donor or load eight fictional profiles to explore the dashboard.'}</p></div>:
 <><table><thead><tr>{['Donor','Blood group','City','Screening','Last donation','Actions'].map(k=><th key={k}>{k}</th>)}</tr></thead>
 <tbody>{data.rows.map(r=><tr key={r.id}>
 <td><div className="person"><span className={'avatar hue'+r.id%4}>{r.name.split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase()}</span>
 <div><b>{r.name}</b> {r.demo&&<small>Demo</small>}<div className="contact">#{r.id} · {r.phone}</div></div></div></td>
 <td><span className="blood">{blood[r.Blood_Group]}</span></td><td>{cities[r.City]}</td>
 <td><span className={r.Eligible_To_Donate?'yes':'no'}>{r.Eligible_To_Donate?<><CheckCircle2 size={14}/>Preliminary pass</>:r.reasons.length?'Deferred':'Not cleared'}</span>{r.reasons.map(reason=><div className="reason" key={reason}>{reason}</div>)}</td>
 <td>{r.last?displayDate(r.last):'No donations'}</td>
 <td><div className="rowActions"><button disabled={busy} onClick={()=>select(r)}><Pencil size={15}/>Edit</button>
 <button disabled={busy} onClick={()=>run(()=>view(r))}><History size={16}/>History ({r.Total_Past_Donations})</button></div></td>
 </tr>)}</tbody></table>
 <footer><span>Page {filters.page} · {data.rows.length} shown</span>
 <button aria-label="Previous" disabled={filters.page===1} onClick={()=>filter('page',filters.page-1)}><ChevronLeft/></button>
 <button aria-label="Next" disabled={!data.more} onClick={()=>filter('page',filters.page+1)}><ChevronRight/></button></footer></>}
 </section><p className="note">Use fictional records only. City names are demo labels. Screening is preliminary. A blood centre must confirm eligibility.</p></>}
 </>} </main></div>
}
