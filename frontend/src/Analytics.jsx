import React,{useState,useEffect} from 'react'
import {TrendingUp,TrendingDown,ChartNoAxesColumn} from 'lucide-react'
import './analytics.css'

const names={
 Months_Since_Last_Donation:'Time since last donation',Months_Since_First_Donation:'Time since first donation',
 Total_Past_Donations:'Past donations',Eligible_To_Donate:'Screening status',Hemoglobin_gdl:'Hemoglobin',
 Height_cm:'Height',Weight_kg:'Weight',Blood_Group:'Blood group',Diastolic_BP:'Diastolic blood pressure',
 Systolic_BP:'Systolic blood pressure',Total_Blood_Donated_cc:'Total volume donated',
 Alcohol_Use:'Alcohol use',Recent_Surgery:'Recent surgery',Chronic_Illness:'Chronic illness'
}
const label=k=>names[k]||k
const percent=n=>(100*n).toFixed(1)+'%'
const fields={
 Blood_Group:['A+','A−','B+','B−','AB+','AB−','O+','O−'],Gender:['Female','Male','Other'],
 Alcohol_Use:['None','Occasional','Frequent'],Eligible_To_Donate:['Not cleared','Preliminary pass']
}
function detail({feature:k,value:v}){
 if(k.startsWith('Months_'))return v+' month'+(v===1?'':'s')+' since the '+(k.includes('Last')?'last':'first')+' donation'
 if(k==='Total_Past_Donations')return v+' previous donation'+(v===1?'':'s')
 const units={Age:' years',Height_cm:' cm',Weight_kg:' kg',Hemoglobin_gdl:' g/dL',Total_Blood_Donated_cc:' mL',Systolic_BP:' mmHg',Diastolic_BP:' mmHg'}
 if(['State','City'].includes(k))return 'Recorded '+k.toLowerCase()
 const value=fields[k]?.[v]??(['Smoking','Diabetes','Hypertension','Chronic_Illness','Recent_Surgery'].includes(k)?(v?'Yes':'No'):v+(units[k]||''))
 return label(k)+' · '+value
}

export function Importance({api}){
 const [data,set]=useState(null),[all,toggle]=useState(false),[error,warn]=useState('')
 useEffect(()=>{
  let active=true
  api('donors/analytics/importance').then(d=>{if(active)set(d)}).catch(e=>{if(active)warn(e.message)})
  return ()=>{active=false}
 },[api])
 if(error)return <p role="alert">{error}</p>
 if(!data)return <p>Loading feature importance…</p>
 const max=data.features[0].mean_absolute_SHAP_log_odds
 return <section className="panel importance">
 <div><ChartNoAxesColumn size={30} color="#b51e47"/><h2>Overall feature importance</h2>
 <p>Across {data.sample_size.toLocaleString('en-US')} synthetic test records, <b>{label(data.features[0].feature).toLowerCase()}</b> had the strongest average influence on return estimates.</p>
 <p>Longer bars mean a larger effect in either direction. The numbers show mean absolute SHAP values in log-odds.</p>
 <button aria-expanded={all} onClick={()=>toggle(!all)}>{all?'Show top 6':'Show all 22 features'}</button></div>
 <ol>{data.features.slice(0,all?22:6).map(({feature,mean_absolute_SHAP_log_odds:v})=>
 <li key={feature}><span>{label(feature)}</span><div><i style={{width:v/max*100+'%'}}/></div><b>{v.toFixed(4)}</b></li>)}</ol>
 </section>
}

export function Explanation({result,name,expanded}){
 const {baseline,contributions}=result.explanation
 const base=1/(1+Math.exp(-baseline))
 const top=contributions[0]
 return <details className="panel explain" open={expanded}>
 <summary>What shaped the estimate for {name}?</summary>
 <p>The starting estimate was <b>{percent(base)}</b>. Including this donor’s details brought it to <b>{percent(result.return_probability)}</b>.
 {top.effect!==0&&' The strongest influence was '+detail(top)+', which '+(top.effect>0?'raised':'lowered')+' the estimate.'}</p>
 <div className="drivers">{[1,-1].map(sign=>{
  const rows=contributions.filter(x=>x.effect*sign>0)
  return <div key={sign}><h3>{sign>0?<TrendingUp/>:<TrendingDown/>}{sign>0?'Raised the estimate':'Lowered the estimate'}</h3>
  {rows.length===0&&<p>No factors in this direction.</p>}
  {rows.slice(0,3).map(f=><div className="impact" key={f.feature}><span>{detail(f)}</span><div><i style={{width:Math.abs(f.effect/top.effect)*100+'%'}}/></div></div>)}</div>
 })}</div>
 <p>Bars show relative influence. These associations explain the prediction and cannot establish why someone returns or whether they can donate.</p>
 <details><summary>All 22 SHAP values</summary><p>Signed effects in log-odds. Add these to the starting value of {baseline.toFixed(4)} before converting to probability.</p>
 {contributions.map(f=><div className="effectLine" key={f.feature}><span>{detail(f)}</span><b>{f.effect>0?'+':''}{f.effect.toFixed(4)}</b></div>)}</details>
 </details>
}
