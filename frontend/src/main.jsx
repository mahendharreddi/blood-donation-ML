import Donors from './Donors.jsx'
import React,{useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Droplet,ArrowRight,ArrowLeft,ArrowRightCircle,ArrowLeftCircle,RefreshCw} from 'lucide-react'
import './style.css'

const quotes=['Behind every donation is someone who made time for someone else.','A donor may never meet the person who remembers their gift.','A second donation begins with a first thank you.']
function Home({go}){
 const [q,set]=useState(0)
 return <>
 <section className="grid md:grid-cols-2 items-center gap-6 py-12 lg:py-20">
 <div><p className="uppercase text-xs tracking-[.16em] font-bold text-rose-800">Blood Donor Prediction System</p>
 <h1 className="text-6xl lg:text-8xl mt-6 mb-7">Every return<br/><i className="text-[#bb2144]">counts.</i></h1>
 <p className="text-lg max-w-md leading-8 text-stone-600">Pulse is a research project for hospitals and blood banks. Our goal is to predict which donors may return, explain each prediction and help teams find eligible donors.</p>
 <button className="btn mt-8" onClick={()=>go('Register')}>Register organization <ArrowRight size={19}/></button></div>
 <svg viewBox="0 0 540 450" aria-label="Blood bag with tubing shaped like a heart" role="img">
 <circle cx="275" cy="223" r="208" fill="#ffe3df"/>
 <g fill="none" stroke="#b31940" strokeWidth="10" strokeLinecap="round"><path d="M210 290 C185 430 329 461 414 365 C548 239 419 221 403 290 C376 219 288 286 366 344 L390 364"/></g>
 <g transform="rotate(12 230 210)">
 <rect x="202" y="293" width="23" height="51" rx="6" fill="#831536"/>
 <path d="M123 105 Q123 76 151 76 H201 Q226 33 251 76 H309 Q337 76 337 105 V279 Q337 319 297 319 H163 Q123 319 123 279Z" fill="#fffbf6" stroke="#831536" strokeWidth="5"/>
 <circle cx="226" cy="79" r="8" fill="#831536"/>
 <path d="M135 139 Q179 163 230 138 T325 138 V274 Q325 307 294 307 H166 Q135 307 135 274Z" fill="#d82849"/>
 <rect x="166" y="158" width="128" height="117" rx="12" fill="#fff8ef"/>
 <path d="M230 175 Q179 235 230 235 Q281 235 230 175" fill="#bd133d"/>
 <path d="M192 251 H268" stroke="#831536" strokeWidth="10" strokeDasharray="3 3 6 3 2 2"/>
 </g>
 <path d="M412 91v60m-30-30h60M69 256v40m-20-20h40" stroke="#e75363" strokeWidth="13" strokeLinecap="round"/>
 </svg></section>
 <section className="flex items-center gap-5 border-y border-rose-200 py-8"><span className="text-7xl font-serif text-rose-700 h-12">“</span><blockquote aria-live="polite" className="grow text-2xl md:text-3xl italic">{quotes[q]}”</blockquote>
 {[-1,1].map(n=><button key={n} aria-label={n<0?'Previous quote':'Next quote'} onClick={()=>set((q+n+3)%3)}>{n<0?<ArrowLeftCircle/>:<ArrowRightCircle/>}</button>)}</section></>
}

let token=''
async function api(path,data,method=data?"POST":"GET"){
 const r=await fetch('/api/'+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(data)})
 const result=await r.json()
 if(!r.ok) throw Error(Array.isArray(result.detail)?result.detail.map(x=>x.loc.at(-1)+' — '+x.msg).join(' · '):typeof result.detail==='string'?result.detail:'Please check your entries.')
 return result
}
function App(){
 const [page,set]=useState('Home'),[user,identify]=useState(null),[rows,list]=useState([]),[error,warn]=useState(''),[busy,lock]=useState(false)
 const reg=page==='Register'
 function go(p){set(p);warn('')}
 async function run(fn){
  lock(true);warn('')
  try{await fn()}catch(e){
   if(['Pending','Rejected'].includes(e.message))go(e.message)
   else warn(e.message)
  }finally{lock(false)}
 }
 async function refresh(){list(await api('organizations'))}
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
 if(user?.role==='organization')return <Donors api={api} user={user} logout={()=>{token='';identify(null);list([]);go('Home')}}/>
 return <main className="max-w-7xl mx-auto px-5 sm:px-12 pb-12">
 <header className="flex items-center gap-5 py-6 border-b border-rose-100">
 <button className="flex items-center text-3xl tracking-tighter mr-auto" onClick={()=>!user&&go('Home')}><Droplet size={33} fill="#bb2144" stroke="#bb2144"/>Pulse</button>
 {user?<button onClick={()=>{token='';identify(null);list([]);go('Home')}}>Sign out</button>:<>
 <button onClick={()=>go('Login')}>Log in</button><button className="btn" onClick={()=>go('Register')}>Register</button></>}</header>
 {page==='Home'?<Home go={go}/>:user?<section className="mt-12">
 <h1 className="text-5xl mb-6">{user.name||'Organization reviews'}</h1>
 {user.role==='admin'?<>
 <button disabled={busy} className="flex gap-2 mb-6" onClick={()=>run(refresh)}><RefreshCw size={18}/>Refresh applications</button>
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
