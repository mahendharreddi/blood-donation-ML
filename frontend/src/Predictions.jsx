import {Importance,Explanation} from './Analytics.jsx'
import React,{useEffect,useState} from 'react'
import {ArrowRight,ClipboardCheck,Search} from 'lucide-react'

export default function Predictions({api,openHistory,analytics}){
 const [query,search]=useState('')
 const [page,turn]=useState(1)
 const [list,setList]=useState(null)
 const [donor,choose]=useState(null)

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
   show(await api('donors/'+donor.id+'/prediction',{}))
  }catch(e){warn(e.message)}
  finally{lock(false)}
 }
 const percent=result?.return_probability!=null?(result.return_probability*100).toFixed(1):null
 return <section className="forecast">
 <div className="pageTitle"><div><small>{analytics?'SIX-MONTH RETURN ESTIMATES':'DONOR SCREENING'}</small><h1>{analytics?'SHAP Analytics':'AI Predictions'}</h1></div></div>
  {analytics?<><p>See which details matter most across donors, then explore an individual estimate.</p>
 <Importance api={api}/><h2 className="mt-7 mb-4">Individual explanation</h2></>:<p>Check the donor’s screening record and see a six-month return estimate when available.</p>}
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
 {donor&&<p className="text-stone-600">{donor.Total_Past_Donations} past donations · {donor.last?'Last donation '+donor.last:'No history recorded'}</p>}
 <button className="btn w-full" disabled={busy||!donor} onClick={predict}>{busy?'Checking…':analytics?'Explain estimate':'Check donor'}<ArrowRight size={17}/></button>
 </div>
 <div className="panel score" aria-live="polite">
 {!result?<><h2>Screening result</h2><ClipboardCheck size={60} strokeWidth={1.3}/><p>{busy?'Checking the donor record…':'Select a donor to check their record.'}</p></>:<>
 <b>{donor.name} · #{donor.id}</b>
 {result.reasons?<><h2 className="text-rose-800">{result.status==='deferred'?'Donation deferred':'Staff review needed'}</h2>
 <ul className="w-full text-left space-y-2">{result.reasons.map(reason=><li className="bg-rose-50 rounded-xl p-4 text-rose-900" key={reason}>{reason}</li>)}</ul></>:
 <><h2 className="text-emerald-800">Preliminary screening passed</h2>
 {percent===null?<><p>A return estimate needs at least one recorded donation.</p>
 <button className="underline" onClick={()=>openHistory(donor)}>View history</button></>:
 <><div className="dial" style={{'--arc':percent+'%'}}><strong>{percent}%</strong></div>
 <p>Estimated chance of donating again within six months</p>
 {!analytics&&result.factors?.length>0&&<section className="text-left w-full space-y-2"><b>What lowered this estimate?</b>
 {result.factors.map(({feature,value})=><p key={feature} className="rounded-lg bg-stone-50 p-3">{describe(feature,value)}</p>)}
 <small>These factors reduced the AI estimate. They do not prevent donation.</small></section>}
 </>}
 </>}
 </>}
 <div>Research demo using synthetic data. A blood centre must confirm eligibility.</div>
 </div></div>
 {result?.explanation&&<Explanation key={donor.id} result={result} name={donor.name} expanded={analytics}/>}
 </section>
}

function describe(key,value){
 const titles={Months_Since_Last_Donation:'Months since last donation',Months_Since_First_Donation:'Months since first donation',Total_Past_Donations:'Past donations',Total_Blood_Donated_cc:'Total donated (mL)',Hemoglobin_gdl:'Hemoglobin (g/dL)',BMI:'Body mass index',Weight_kg:'Weight (kg)',Height_cm:'Height (cm)',Systolic_BP:'Systolic blood pressure',Diastolic_BP:'Diastolic blood pressure'}
 const categories=['Blood_Group','City','State','Gender','Alcohol_Use','Smoking','Recent_Surgery','Hypertension','Chronic_Illness','Diabetes','Eligible_To_Donate']
 const label=titles[key]||key.replaceAll('_',' ')
 return categories.includes(key)?label:label+' · '+value
}
