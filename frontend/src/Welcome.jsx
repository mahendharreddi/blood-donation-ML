import React,{useState} from 'react'
import {ArrowRight,ArrowLeft,Activity,Building2,Users,History,Droplet} from 'lucide-react'
import './welcome.css'

const quotes=[
 'Behind every donation is someone who made time for someone else.',
 'A donor may never meet the person who remembers their gift.',
 'A second donation begins with a first thank you.'
]
function Illustration(){
 return <svg className="gift" width="560" height="460" viewBox="0 0 560 460" role="img" aria-label="A blood bag with tubing that forms a heart">
 <defs>
 <linearGradient id="halo" x2=".8" y2="1"><stop stopColor="#ffecea"/><stop offset="1" stopColor="#ffc4c4"/></linearGradient>
 <linearGradient id="ruby" x2=".8" y2="1"><stop stopColor="#ff6065"/><stop offset=".5" stopColor="#e52349"/><stop offset="1" stopColor="#a20937"/></linearGradient>
 <linearGradient id="glass" x2="1" y2=".3"><stop stopColor="white"/><stop offset=".5" stopColor="#fff5f2"/><stop offset="1" stopColor="#ffddda"/></linearGradient>
 <filter id="lift" x="-50%" y="-50%" width="210%" height="210%"><feDropShadow dx="5" dy="14" stdDeviation="12" floodColor="#961638" floodOpacity=".19"/></filter>
 <path id="tube" d="M192 319C160 445 327 463 432 359C597 195 438 174 415 244C362 150 266 259 395 333"/>
 </defs>
 <circle cx="278" cy="228" r="204" fill="url(#halo)"/>
 <circle cx="278" cy="228" r="218" fill="none" stroke="#f8d0d2" strokeDasharray="3 7"/>
 <use href="#tube" fill="none" stroke="#b81140" strokeWidth="13" strokeLinecap="round"/>
 <use href="#tube" fill="none" stroke="#ff7381" strokeWidth="3" transform="translate(0 -3)"/>
 <g transform="rotate(12 220 200)" filter="url(#lift)">
 <rect x="207" y="292" width="25" height="59" rx="7" fill="#a4143a"/>
 <rect x="201" y="310" width="37" height="22" rx="6" fill="#fff6ef"/>
 <path d="M117 104Q117 70 150 70H185Q219 17 253 70H290Q323 70 323 104V270Q323 309 280 309H160Q117 309 117 270Z" fill="url(#glass)" stroke="white" strokeWidth="5"/>
 <circle cx="219" cy="65" r="10" fill="#ffc9c9" stroke="white" strokeWidth="4"/>
 <path d="M128 135Q175 154 220 135T312 134V268Q312 298 280 298H160Q128 298 128 268Z" fill="url(#ruby)"/>
 <path d="M142 107V265" stroke="white" strokeOpacity=".29" strokeWidth="8" strokeLinecap="round"/>
 <rect x="164" y="151" width="112" height="120" rx="13" fill="#fffafa"/>
 <path d="M220 166C211 183 193 197 193 212A27 27 0 0 0 247 212C247 197 229 183 220 166" fill="url(#ruby)"/>
 <path d="M201 211Q201 225 214 230" fill="none" stroke="white" strokeWidth="4" strokeLinecap="round"/>
 <path d="M184 253H256" stroke="#68162d" strokeWidth="11" strokeDasharray="2 2 5 2 1 2"/>
 <path d="M295 162V258" stroke="#fff8" strokeWidth="13" strokeDasharray="2 14"/>
 </g>
 <path d="M364 274H390L402 251 416 299 428 270 435 277H457" stroke="white" strokeWidth="6" strokeLinejoin="round" strokeLinecap="round" fill="none"/>
 {[[421,101,1],[80,294,.68],[491,343,.48]].map(([x,y,k])=><g key={x} transform={'translate('+x+' '+y+') scale('+k+')'} filter="url(#lift)"><circle r="38" fill="white"/><path d="M-16 0H16M0 -16V16" stroke="#ec3654" strokeWidth="11" strokeLinecap="round"/></g>)}
 </svg>
}
export default function Welcome({go}){
 const [q,set]=useState(0)
 return <main className="welcome">
 <header><div className="wordmark"><Droplet fill="currentColor"/>Pulse</div>
 <a href="#guide">How it works</a>
 <button onClick={()=>go('Login')}>Log in</button>
 <button className="start" onClick={()=>go('Register')}>Register</button></header>
 <section className="intro"><div>
 <div className="kicker"><Activity size={19}/> Blood donor prediction system</div>
 <h1>Every return<br/><em>counts.</em></h1>
 <p>Pulse helps hospitals and blood banks find donors, track donations and study what brings donors back.</p>
 <div className="choices"><button className="start" onClick={()=>go('Register')}>Register organization <ArrowRight size={19}/></button>
 <a href="#guide">Explore Pulse</a></div>
 </div><Illustration/></section>
 <section className="thought"><span aria-hidden="true">“</span><blockquote aria-live="polite">{quotes[q]}</blockquote>
 <div>{[-1,1].map(n=><button key={n} aria-label={n<0?'Previous quote':'Next quote'} onClick={()=>set((q+n+quotes.length)%quotes.length)}>{n<0?<ArrowLeft/>:<ArrowRight/>}</button>)}</div></section>
 <section id="guide"><h2>How it works</h2><div>
 {[[Building2,'Register your organization','Choose Hospital or Blood Bank. An administrator reviews your application.'],[Users,'Find donors','Once approved, search your directory by name, blood group or city.'],[History,'Track repeat donations','Record each donation date and volume to follow a donor’s history.']].map(([Icon,title,body])=><article key={title}><Icon/><h3>{title}</h3><p>{body}</p></article>)}</div>
 <footer>Pulse research demo · Use fictional donor details only.</footer></section>
 </main>
}
