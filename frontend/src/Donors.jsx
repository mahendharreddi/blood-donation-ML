import React,{useState,useEffect} from 'react'
import {Users,HeartPulse,Droplets,Plus,ArrowLeft,History,Pencil} from 'lucide-react'

const blood=['A+','A−','B+','B−','AB+','AB−','O+','O−']
const cities=Array.from({length:20},(_,i)=>'City '+i)
const flags=['Diabetes','Hypertension','Recent_Surgery','Chronic_Illness','Smoking','Eligible_To_Donate']
const metrics=['Height_cm','Weight_kg','Hemoglobin_gdl','Systolic_BP','Diastolic_BP']
const initial={q:'',city:'',group:'',page:1}
const today=()=>new Date().toLocaleDateString('sv-SE')
function Options({items}){
 return items.map((v,i)=><option key={i} value={i}>{v}</option>)
}
function Editor({row,save,busy}){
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
 return <form onSubmit={submit} className="panel grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
 <h2 className="col-span-full text-2xl font-bold">{row.id?'Edit donor':'Add donor'}</h2>
 <label>Full name<input required minLength={2} maxLength={100} name="name" defaultValue={row.name}/></label>
 <label>Phone<input type="tel" required name="phone" minLength={5} maxLength={25} defaultValue={row.phone}/></label>
 <label>Email (optional)<input type="email" name="email" defaultValue={row.email||''}/></label>
 <label>Birth date<input type="date" name="birth_date" max={today()} required defaultValue={row.birth_date}/></label>
 {choice('Gender',['Female','Male','Other'])}{choice('Blood_Group',blood,'Blood group')}{choice('City',cities)}
 <p className="sm:col-span-2 self-end text-stone-600">City codes follow the fictional dataset. State code is calculated from city.</p>
 <h3 className="col-span-full font-bold border-t pt-5">Measurements and recorded status</h3>
 {metrics.map((k,i)=><label key={k}>{['Height (cm)','Weight (kg)','Hemoglobin (g/dL)','Systolic BP','Diastolic BP'][i]}
 <input required type="number" step={i<3?'0.1':1} min={i<3?'0.1':1} name={k} defaultValue={row[k]}/></label>)}
 {choice('Alcohol_Use',['None','Occasional','Frequent'])}
 {flags.map(k=>choice(k,['No','Yes'],k==='Eligible_To_Donate'?'Recorded as eligible':undefined))}
 <div className="col-span-full"><button className="btn" disabled={busy}>Save donor</button></div>
 </form>
}

export default function Donors({api}){
 const [filters,change]=useState(initial),[data,set]=useState(null),[version,reload]=useState(0)
 const [edit,select]=useState(null),[history,show]=useState(null),[busy,lock]=useState(false),[error,warn]=useState('')
 useEffect(()=>{
  let active=true
  set(null)
  const timer=setTimeout(()=>{
   api('donors/search',{...filters,city:filters.city===''?null:+filters.city,group:filters.group===''?null:+filters.group})
    .then(d=>{if(active)set(d)}).catch(e=>{if(active)warn(e.message)})
  },200)
  return ()=>{active=false;clearTimeout(timer)}
 },[filters,version])
 function filter(key,value){warn('');change({...filters,page:1,[key]:value})}
 async function run(fn){
  lock(true);warn('')
  try{await fn()}catch(e){warn(e.message)}finally{lock(false)}
 }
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
 return <div className="space-y-6">
 {(history||edit)&&<button disabled={busy} className="flex gap-2" onClick={close}><ArrowLeft/>Donor management</button>}
 {error&&<p role="alert" className="text-rose-800 bg-rose-50 p-4 rounded-xl">{error}</p>}
 {edit?<Editor row={edit} save={save} busy={busy}/>:history?
 <div className="panel space-y-6">
 <h2 className="text-3xl font-bold">Donation history</h2>
 <p>{history.row.name} · {blood[history.row.Blood_Group]} · {history.entries.length} donations · {history.entries.reduce((n,r)=>n+r.volume_cc,0)} mL</p>
 <form onSubmit={record} className="flex flex-wrap items-end gap-4">
 <label>Donation date<input name="donated_on" type="date" required max={today()}/></label>
 <label>Volume (mL)<input name="volume_cc" type="number" required min="1" max="10000"/></label>
 <button className="btn" disabled={busy}>Record donation</button></form>
 {history.entries.length===0&&<p>No donations yet.</p>}
 {history.entries.map(x=><div key={x.donated_on} className="border-t border-stone-200 pt-4 flex justify-between"><time>{x.donated_on}</time><b>{x.volume_cc} mL</b></div>)}
 </div>:<>
 <div className="grid sm:grid-cols-3 gap-4">
 {[[Users,'Donors','total'],[HeartPulse,'Recorded eligible','eligible'],[Droplets,'Donations','donations']].map(([Icon,title,k])=>
 <div key={k} className="panel flex items-center gap-4"><Icon className="text-rose-700" size={30}/><div><p>{title}</p><strong className="text-3xl">{data?.[k]??'–'}</strong></div></div>)}</div>
 <div className="panel space-y-5">
 <div className="flex flex-wrap gap-5 items-center"><h2 className="text-2xl font-bold mr-auto">Donor management</h2>
 <button disabled={busy} onClick={()=>run(async()=>{await api('donors/demo',{});change(initial);reload(v=>v+1)})}>Load demo donors</button>
 <button className="btn" disabled={busy} onClick={()=>{warn('');select({})}}><Plus size={18}/>Add donor</button></div>
 <p className="text-stone-600 text-sm">Training demo · Use fictional records only. Eligibility is entered by staff.</p>
 <div className="grid gap-3 sm:grid-cols-4">
 <input aria-label="Search donors" type="search" className="sm:col-span-2" placeholder="Name, ID, phone or email" maxLength={100} value={filters.q} onChange={e=>filter('q',e.target.value)}/>
 <select aria-label="Blood group" value={filters.group} onChange={e=>filter('group',e.target.value)}><option value="">All blood groups</option><Options items={blood}/></select>
 <select aria-label="City" value={filters.city} onChange={e=>filter('city',e.target.value)}><option value="">All cities</option><Options items={cities}/></select></div>
 {!data?!error&&<p>Loading…</p>:!data.rows.length?<p>No donors found. <button onClick={()=>change({...initial})}>Clear filters</button></p>:
 <><div className="overflow-auto"><table className="w-full text-left whitespace-nowrap">
 <thead><tr>{['Donor','Blood','City','Eligible','Last donation','Actions'].map(k=><th key={k}>{k}</th>)}</tr></thead>
 <tbody>{data.rows.map(r=><tr key={r.id}>
 <td><b>{r.name}</b> {r.demo&&<small>Demo</small>}<div className="text-sm text-stone-600">#{r.id} · {r.phone}</div></td>
 <td className="text-rose-800 font-bold">{blood[r.Blood_Group]}</td><td>{cities[r.City]}</td><td>{r.Eligible_To_Donate?'Yes':'No'}</td><td>{r.last||'None'}</td>
 <td><div className="flex gap-5"><button className="flex gap-1" disabled={busy} onClick={()=>select(r)}><Pencil size={17}/>Edit</button>
 <button className="flex gap-1" disabled={busy} onClick={()=>run(()=>view(r))}><History size={18}/>History ({r.Total_Past_Donations})</button></div></td>
 </tr>)}</tbody></table></div>
 <div className="flex justify-between"><button disabled={filters.page===1} onClick={()=>filter('page',filters.page-1)}>Previous</button>Page {filters.page}<button disabled={!data.more} onClick={()=>filter('page',filters.page+1)}>Next</button></div></>}
 </div></>}
 </div>
}
