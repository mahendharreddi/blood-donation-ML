import Donors from './Donors.jsx'
import React,{useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Droplet,ArrowLeft,RefreshCw} from 'lucide-react'
import './style.css'

import Welcome from './Welcome.jsx'

let token=''
async function api(path,data,method=data?"POST":"GET"){
 const r=await fetch('/api/'+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(data)})
 const result=await r.json()
 if(!r.ok) throw Error(Array.isArray(result.detail)?result.detail.map(x=>x.loc.at(-1)+' — '+x.msg).join(' · '):typeof result.detail==='string'?result.detail:'Please check your entries.')
 return result
}
function App(){
 const [page,set]=useState('Home'),[user,identify]=useState(null),[rows,list]=useState([]),[error,warn]=useState(''),[busy,lock]=useState(false)
 const [sync,setSync]=useState('')
 useEffect(()=>{
  if(user?.role!=='admin'||busy)return
  let active=true
  let timer
  async function poll(){
   try{
    const next=await api('organizations')
    if(active){list(next);setSync('Updates every 5 seconds')}
   }catch(e){
    if(active)setSync('Refresh failed. '+e.message)
   }
   if(active)timer=setTimeout(poll,5000)
  }
  timer=setTimeout(poll,5000)
  return ()=>{active=false;clearTimeout(timer)}
 },[user,busy])
 const reg=page==='Register'
 function go(p){window.scrollTo(0,0);set(p);warn('')}
 async function run(fn){
  lock(true);warn('')
  try{await fn()}catch(e){
   if(['Pending','Rejected'].includes(e.message))go(e.message)
   else warn(e.message)
  }finally{lock(false)}
 }
 async function refresh(){list(await api('organizations'));setSync('Updates every 5 seconds')}
 function submit(e){
  e.preventDefault()
  const data=Object.fromEntries(new FormData(e.target))
  run(async()=>{
   if(reg){await api('register',data);go('Pending');return}
   token=(await api('login',data)).token
   const me=await api('me')
   identify(me);go('Account')
   if(me.role==='admin')await refresh()
  })
 }
 if(page==='Home')return <Welcome go={go}/>
 if(user?.role==='organization')return <Donors api={api} user={user} logout={()=>{token='';identify(null);list([]);go('Home')}}/>
 return <main className="max-w-7xl mx-auto px-5 sm:px-12 pb-12">
 <header className="flex items-center gap-5 py-6 border-b border-rose-100">
 <button className="flex items-center text-3xl tracking-tighter mr-auto" onClick={()=>!user&&go('Home')}><Droplet size={33} fill="#bb2144" stroke="#bb2144"/>Pulse</button>
 {user?<button onClick={()=>{token='';identify(null);list([]);go('Home')}}>Sign out</button>:<>
 <button onClick={()=>go('Login')}>Log in</button><button className="btn" onClick={()=>go('Register')}>Register</button></>}</header>
 {user?<section className="mt-12">
 <h1 className="text-5xl mb-6">{user.name||'Organization reviews'}</h1>
 {user.role==='admin'?<>
 <p className="mb-4 text-stone-600" role="status">{sync}</p><button disabled={busy} className="flex gap-2 mb-6" onClick={()=>run(refresh)}><RefreshCw size={18}/>Refresh applications</button>
 {!rows.length&&<p>No applications yet.</p>}
 {rows.map(r=><article key={r.id} className="border-t border-rose-100 py-5 flex flex-wrap gap-5 items-center">
 <div className="mr-auto break-all"><strong>{r.name}</strong><p>{r.kind} · {r.email}</p></div><b>{r.status}</b>
 {r.status==='Pending'&&['Approved','Rejected'].map(s=><button key={s} className={s==='Approved'?'btn':''} disabled={busy} onClick={()=>run(async()=>{await api('organizations/'+r.id+'/'+s,{});await refresh()})}>{s==='Approved'?'Approve':'Reject'}</button>)}</article>)}</>:null}
 </section>:<section className="max-w-md mx-auto mt-12 bg-white border border-rose-100 rounded-3xl p-8 shadow-sm">
 <button className="flex gap-2 mb-6" onClick={()=>go('Home')}><ArrowLeft/>Home</button>
 <h1 className="text-4xl mb-6">{reg?'Register organization':page==='Login'?'Log in':page}</h1>
 {reg||page==='Login'?<form key={page} onSubmit={submit} className="space-y-5">
 {reg&&<><label>Organization name<input name="name" required minLength={2} maxLength={150}/></label>
 <label>Organization type<select name="kind"><option>Hospital</option><option>Blood Bank</option></select></label></>}
 <label>Email<input type="email" name="email" required autoComplete="username"/></label>
 <label>Password<input type="password" name="password" placeholder="12–128 characters" required minLength={12} maxLength={128} autoComplete={reg?'new-password':'current-password'}/></label>
 <button className="btn w-full" disabled={busy}>{reg?'Submit for approval':'Log in'}</button></form>:<p>{page==='Pending'?'Your application is awaiting administrator approval. Log in again later to check its status.':'Your application was rejected. Contact the administrator for details.'}</p>}
 </section>}
 {error&&<p role="alert" className="text-center mt-5 text-red-800">{error}</p>}
 </main>
}
createRoot(document.getElementById('root')).render(<App/>)
