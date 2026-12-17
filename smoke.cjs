const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('index.html','utf8');
const script=source.match(/<script>([\s\S]*?)<\/script>/)[1];
class Element{
 constructor(id=''){this.id=id;this.children=[];this.dataset={};this.attrs={};this.value='';this.events={};this.style={setProperty:(k,v)=>this.style[k]=v};}
 append(b){this.children.push(b);}
 replaceChildren(){this.children=[];}
 setAttribute(k,v){this.attrs[k]=v;}
 removeAttribute(k){delete this.attrs[k];}
 addEventListener(k,v){this.events[k]=v;}
 querySelectorAll(){return this.children;}
 focus(){}
}
const makeEls=src=>Object.fromEntries([...src.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Element(m[1])]));
function student(online){
 const els=makeEls(source);
 const counts=[10,20,30].map(n=>Object.assign(new Element(),{dataset:{count:String(n)}}));
 const modes=['test','practice'].map(mode=>Object.assign(new Element(),{dataset:{mode}}));const submissions=[];
 const mockAPI={configured:online,submit:async(id,data)=>{submissions.push({id,data});}};
 const ctx=vm.createContext({document:{getElementById:id=>els[id],createElement:()=>new Element(),querySelectorAll:s=>s==='[data-dan]'?els.dans.children:s==='[data-count]'?counts:modes},window:{scrollTo(){},matchMedia:()=>({matches:true}),GugudanData:mockAPI,crypto:require('node:crypto').webcrypto,addEventListener(){}},confirm:()=>true,setInterval:()=>1,clearInterval(){},setTimeout:()=>1,clearTimeout(){},console});
 vm.runInContext(script,ctx);return {els,submissions,run:code=>vm.runInContext(code,ctx)};
}
const pause=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
 const {els,submissions,run}=student(true);
 assert.equal(els.dans.children.length,8);
 els.clear.onclick();assert.equal(els.start.disabled,true);
 els.dans.children[5].events.click();assert.equal(els.start.disabled,false);
 els.start.onclick();assert.equal(els.nameNotice.className,'notice error');
 assert.equal(els.quiz.hidden,true);
 els.studentName.value='테스트학생';els.start.onclick();
 assert.equal(els.quiz.hidden,false);
 assert.equal(run('new Set(state.questions.slice(0,9).map(q=>q.b)).size'),9);
 assert.equal(run('state.questions.every(q=>q.a===7)'),true);
 run('record(false)');assert.match(els.feedback.textContent,/숫자/);
 els.skip.onclick();
 for(let i=1;i<10;i++){
   els.answer.value=i===1?'0':String(run('state.questions[state.index].a*state.questions[state.index].b'));
   run('record(false)');
 }
 await pause();
 assert.equal(els.score.textContent,80);assert.equal(els.wrongCount.textContent,2);
 assert.equal(submissions.length,1);
 const submitted=JSON.parse(JSON.stringify(submissions[0]));
 assert.match(submitted.id,/^[a-f0-9]{32}$/);
 assert.equal(submitted.data.studentName,'테스트학생');
 assert.deepEqual(submitted.data.selectedDans,[7]);
 assert.equal(submitted.data.questionCount,10);
 assert.equal(submitted.data.correctCount,8);
 assert.equal(submitted.data.wrongAnswers.length,2);
 assert.equal(submitted.data.wrongAnswers[0].value,null);
 assert.equal(submitted.data.wrongAnswers[1].value,0);
 assert.match(els.saveMessage.textContent,/저장되었습니다/);
 els.retry.onclick();
 for(let i=0;i<2;i++){
    els.answer.value=String(run('state.questions[state.index].a*state.questions[state.index].b'));
    run('record(false)');assert.match(els.feedback.textContent,/정답이에요/);
    run('record(false)');
 }
 assert.equal(els.score.textContent,100);assert.equal(submissions.length,1);
 els.home.onclick();assert.equal(els.studentName.value,'');
 const offline=student(false);offline.els.start.onclick();
 assert.equal(offline.els.quiz.hidden,false);assert.equal(offline.els.nameField.hidden,true);
 console.log('Student: offline mode, required name, randomized test, skip, scoring, result upload payload, practice exclusion, cleared name PASS');
 const adminHtml=fs.readFileSync('admin.html','utf8'),adminJs=fs.readFileSync('admin.js','utf8');
 const createAdmin=async allowed=>{
   const e=makeEls(adminHtml);e.dashboard.hidden=true;let signedOut=0;let calls=0;
   const date=new Date('2026-12-17T07:30:00Z');
   const item={id:'1',studentName:'테스트학생',selectedDans:[2,3],questionCount:10,correctCount:8,elapsedSeconds:35,wrongAnswers:[{a:2,b:3,value:5},{a:3,b:4,value:null}],submittedAt:{toDate:()=>date}};
   const api={configured:true,prepareAdmin:async()=>({}),loginAdmin:async()=>({user:{email:'test@example.invalid'}}),logoutAdmin:async()=>{signedOut++;},getAdminPage:async(c,after)=>{calls++;if(!allowed){throw {code:'permission-denied'};}return after?{records:[{...item,id:'2',studentName:'다른학생'}],cursor:null,hasMore:false}:{records:[item],cursor:'cursor',hasMore:true};}};
   const ctx=vm.createContext({document:{getElementById:id=>e[id],createElement:()=>new Element(),createDocumentFragment:()=>new Element()},window:{GugudanData:api},console});
   vm.runInContext(adminJs,ctx);await pause();
   return {e,signedOut:()=>signedOut,calls:()=>calls};
 };
 const denied=await createAdmin(false);await denied.e.loginButton.onclick();
 assert.equal(denied.e.dashboard.hidden,true);assert.equal(denied.signedOut(),1);assert.match(denied.e.loginStatus.textContent,/관리자 권한이 없는/);
 const authorized=await createAdmin(true);await authorized.e.loginButton.onclick();
 assert.equal(authorized.e.dashboard.hidden,false);assert.equal(authorized.e.average.textContent,'80.0점');assert.equal(authorized.e.attempts.textContent,'1건');
 authorized.e.nameFilter.value='다른';authorized.e.nameFilter.oninput();assert.equal(authorized.e.attempts.textContent,'0건');
 authorized.e.resetFilter.onclick();assert.equal(authorized.e.attempts.textContent,'1건');
 await authorized.e.loadMore.onclick();assert.equal(authorized.e.attempts.textContent,'2건');
 await authorized.e.logout.onclick();assert.equal(authorized.e.dashboard.hidden,true);assert.equal(authorized.e.records.children.length,0);assert.equal(authorized.signedOut(),1);
 console.log('Admin: permission rejection, authorized rendering, name filter, pagination and logout data clearing PASS');
})().catch(e=>{console.error(e);process.exitCode=1;});
