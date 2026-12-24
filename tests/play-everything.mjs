import {createRequire} from 'module'; import path from 'path'; import {fileURLToPath, pathToFileURL} from 'url';
/* Plays every song (each hand, waiting and in time) and every lesson from start to finish, with simulated input. Usage: node play-everything.mjs */
const {chromium} = createRequire(import.meta.url)('playwright'), page = path.join(path.dirname(fileURLToPath(import.meta.url)), '../index.html');
const b = await chromium.launch(), p = await b.newPage({viewport:{width:390, height:844}}), errs = []; p.on('pageerror', e => errs.push(e.message));
await p.addInitScript(() => { window.requestAnimationFrame = () => 0; });   // no drawing: the test steps time itself
await p.goto(pathToFileURL(page).href); await p.waitForTimeout(500);
const res=await p.evaluate(async()=>{ const K=__ck, bad=[], out={songs:0,lessons:0,steps:0}; 
 const drive=(perfect=true)=>{ let n=0; K.layout(); const s0=K.state; while(K.state===s0&&!s0.finished&&n++<60000){ K.step(0.02); const s=K.state; if(s!==s0) break; if(s.t<-0.3) continue;
   const wait=s.wait(); const list=wait?(s.waiting?[s.play[s.ni]]:[]):s.play.filter(q=>!q.judged&&q.start<=s.t); for(const q of list){ if(!q) continue; K.played({pc:((q.midi%12)+12)%12,midi:q.midi,when:performance.now(),src:'tap'}); } } return n<60000; };
 for(const s of K.SONGS) for(const hands of s.lh?['R','L','B']:['R']) for(const wait of [true,false]){ K.cfg.wait=wait; K.cfg.tempo=1; K.openSong(s,{hands}); K.begin(false); const ok=drive(); const st=K.state, c=st.counts, hits=c.perfect+c.good+c.ok; const card=!document.getElementById('results').hidden, stars=document.querySelector('.bigstars')?.textContent; if(!ok||!card||hits!==st.play.length||c.wrong||c.miss||stars!=='★★★') bad.push([s.id,hands,wait,ok,card,hits,st.play.length,c.wrong,c.miss,stars]); if(st.notes.some(n=>!n.finger)) bad.push([s.id,hands,'nofinger']); out.songs++; }
 K.cfg.wait=false; K.toMenu('path');
 for(const L of K.LESSONS){ document.getElementById('goNow').click(); let guard=0;
   while(guard++<30){ const les=document.getElementById('lesson'); if(!les.hidden){ document.getElementById('lessonNext').click(); out.steps++; continue; }
     if(document.getElementById('play').hidden) break; const intro=document.getElementById('intro'); if(!intro.hidden){ document.getElementById('introStart').click(); const ok=drive(); if(!ok) bad.push([L.id,'stuck']); out.steps++; }
     const nx=document.getElementById('goNext'), home=document.getElementById('goHome'); if(home){ home.click(); break; } if(nx) nx.click(); else { bad.push([L.id,'no next']); break; } }
   if(!K.store.get('path',{}).done[L.id]) bad.push([L.id,'not done']); else out.lessons++; }
 return {bad,out}; });
console.log(JSON.stringify(res.out),'problems:',res.bad.length); res.bad.slice(0,20).forEach(x=>console.log(JSON.stringify(x))); console.log(errs.slice(0,5)); await p.evaluate(()=>0); await b.close();
