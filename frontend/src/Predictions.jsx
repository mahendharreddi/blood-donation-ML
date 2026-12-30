import React,{useEffect,useState} from 'react'
import {ArrowRight,ChartNoAxesCombined,Search} from 'lucide-react'

export default function Predictions({api,openHistory}){
 const [query,search]=useState('')
 const [page,turn]=useState(1)
 const [list,setList]=useState(null)
 const [donor,choose]=useState(null)
 const [model,select]=useState('LightGBM')
 const [result,show]=useState(null)
 const [error,warn]=useState('')
 const [busy,lock]=useState(false)

 useEffect(()=>{
  let active=true
  setList(null)
  const timer=setTimeout(async()=>{
   try{
    const data=await api('donors/search',{q:query,page})
    if(active)setList(data)
   }catch(e){if(active)warn(e.message)}
  },180)
  return ()=>{active=false;clearTimeout(timer)}
 },[query,page])

 function reset(){
  choose(null);show(null);warn('')
 }
 async function predict(){
  lock(true);warn('');show(null)
  try{
   show(await api('donors/'+donor.id+'/prediction',{model}))
  }catch(e){warn(e.message)}
  finally{lock(false)}
 }
 const percent=result?(result.return_probability*100).toFixed(1):null
 return <section className="forecast">
 <div className="pageTitle"><div><small>DONOR RETURN RESEARCH</small><h1>AI Predictions</h1></div></div>
 <p>Estimate the chance that a donor will donate again within six months.</p>
 {error&&<p role="alert" className="text-rose-800">{error}</p>}
 <div className="predictionGrid">
 <div className="panel space-y-5">
 <h2>Choose a donor</h2>
 <div className="lookup"><Search size={18}/><input type="search" aria-label="Find donor" maxLength={100} placeholder="Search by name or ID" disabled={busy} value={query} onChange={e=>{reset();turn(1);search(e.target.value)}}/></div>
 {!list?<p>{!error&&'Loading donors…'}</p>:list.rows.length===0?<p>{query?'No matching donors.':'Add a donor in the directory first.'}</p>:<>
 <label>Donor<select value={donor?.id??''} disabled={busy} onChange={e=>{show(null);warn('');choose(list.rows.find(r=>r.id===+e.target.value))}}>
 <option value="">Select donor</option>
 {list.rows.map(r=><option key={r.id} value={r.id}>{r.name} · #{r.id} · {r.Total_Past_Donations} donation(s)</option>)}
 </select></label>
 {(page>1||list.more)&&<div className="flex justify-between">{[-1,1].map(d=><button key={d} disabled={busy||(d<0?page===1:!list.more)} onClick={()=>{reset();turn(page+d)}}>{d<0?'Previous':'Next'} donors</button>)}</div>}
 </>}
 {donor&&!donor.Total_Past_Donations&&<div className="rounded-xl bg-amber-50 p-4">This model needs at least one past donation. Only record actual history.<button className="mt-2 underline" onClick={()=>openHistory(donor)}>View history</button></div>}
 <fieldset disabled={busy}><legend className="font-semibold mb-2">Prediction model</legend>
 <div className="modelChoice">{['LightGBM','TabNet'].map(name=><button key={name} aria-pressed={model===name} onClick={()=>{show(null);warn('');select(name)}}>{name}</button>)}</div></fieldset>
 <button className="btn w-full" disabled={busy||!donor?.Total_Past_Donations} onClick={predict}>{busy?'Calculating…':'Predict return'}<ArrowRight size={17}/></button>
 </div>
 <div className="panel score" aria-live="polite">
 <h2>Return probability</h2>
 {result?<><div className="dial" style={{'--arc':percent+'%'}}><strong>{percent}%</strong></div>
 <b>{donor.name} · #{result.donor_id}</b><p>{result.model} estimate for the next {result.horizon_months} months</p></>:
 <><ChartNoAxesCombined size={68} strokeWidth={1.3}/><p>{busy?'Running '+model+'…':'Choose a donor and run '+model+' to see a probability.'}</p></>}
 <div>Research demo trained on synthetic data. This estimate does not determine donation eligibility.</div>
 </div></div>
 </section>
}
