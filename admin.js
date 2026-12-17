(() => {
  "use strict";
  const $=id=>document.getElementById(id), api=window.GugudanData;
  let connection=null,records=[],cursor=null,hasMore=false,serial=0,busy=false;
  const loginStatus=(message,error=false)=>{$("loginStatus").textContent=message;$("loginStatus").className="status"+(error?" error":"");};
  const securityError=e=>e && (e.code==="permission-denied" || e.code==="unauthenticated");
  function clearData(){
    records=[];cursor=null;hasMore=false;busy=false;
    $("records").replaceChildren();$("account").textContent="";
    $("nameFilter").value="";$("dateFilter").value="";
    $("dashboard").hidden=true;$("loginPanel").hidden=false;
    $("dashboardError").hidden=true;$("dashboardError").textContent="";
    $("loadMore").hidden=true;$("recordStatus").textContent="";
    $("refresh").disabled=false;
    ["attempts","students","average","averageTime"].forEach(id=>{$(id).textContent="—";});
  }
  async function endSession(message,error=false){
    ++serial;clearData();$("loginButton").disabled=true;
    if(connection){try{await api.logoutAdmin(connection);}catch(e){message+=" 로그아웃에 실패했습니다. 탭을 닫아 주세요.";error=true;loginStatus(message,error);return;}}
    $("loginButton").disabled=!connection;loginStatus(message,error);
  }
  function displayDate(value){
    try{return new Intl.DateTimeFormat("ko-KR",{dateStyle:"short",timeStyle:"short",timeZone:"Asia/Seoul"}).format(value.toDate());}
    catch{return "—";}
  }
  function dateKey(value){
    try{return new Intl.DateTimeFormat("sv-SE",{year:"numeric",month:"2-digit",day:"2-digit",timeZone:"Asia/Seoul"}).format(value.toDate());}
    catch{return "";}
  }
  function duration(s){
    if(!Number.isFinite(s))return "—";
    const seconds=Math.max(0,Math.floor(s));
    return Math.floor(seconds/60)+"분 "+String(seconds%60).padStart(2,"0")+"초";
  }
  function score(r){return Number.isInteger(r.questionCount)&&r.questionCount>0&&Number.isInteger(r.correctCount)?Math.round(r.correctCount/r.questionCount*100):0;}
  function cell(row,text,cls){
    const td=document.createElement("td");td.textContent=String(text);if(cls)td.className=cls;row.append(td);return td;
  }
  function buildRow(r){
    const tr=document.createElement("tr");
    cell(tr,typeof r.studentName==="string"?r.studentName:"—","name");
    cell(tr,displayDate(r.submittedAt));
    const dans=Array.isArray(r.selectedDans)?r.selectedDans.filter(d=>Number.isInteger(d)&&d>=2&&d<=9).sort((a,b)=>a-b):[];
    cell(tr,dans.length?dans.map(d=>d+"단").join(", "):"—");
    const sc=score(r),td=cell(tr,"");
    const badge=document.createElement("span");badge.className="score"+(sc>=80?" high":"");badge.textContent=sc+"점";td.append(badge);
    cell(tr,r.correctCount+" / "+r.questionCount);cell(tr,duration(r.elapsedSeconds));
    const wrong=Array.isArray(r.wrongAnswers)?r.wrongAnswers:[],detailsCell=cell(tr,"");
    if(!wrong.length){detailsCell.textContent="오답 없음";return tr;}
    const details=document.createElement("details"),summary=document.createElement("summary"),ul=document.createElement("ul");
    details.className="details";summary.textContent=wrong.length+"개 오답 보기";details.append(summary);
    for(const q of wrong){
      if(!q||!Number.isInteger(q.a)||!Number.isInteger(q.b))continue;
      const li=document.createElement("li");
      li.textContent=q.a+" × "+q.b+" = "+q.a*q.b+" (학생 답: "+(q.value===null?"미응답":String(q.value))+")";
      ul.append(li);
    }
    details.append(ul);detailsCell.append(details);return tr;
  }
  function render(){
    const search=$("nameFilter").value.trim().toLocaleLowerCase(),date=$("dateFilter").value;
    const rows=records.filter(r=>(!search||String(r.studentName||"").toLocaleLowerCase().includes(search))&&(!date||dateKey(r.submittedAt)===date));
    $("records").replaceChildren();
    if(!rows.length){const tr=document.createElement("tr"),td=cell(tr,records.length?"검색 조건에 맞는 기록이 없습니다.":"아직 저장된 응시 기록이 없습니다.","zero");td.colSpan=7;$("records").append(tr);}
    else{const fragment=document.createDocumentFragment();rows.forEach(r=>fragment.append(buildRow(r)));$("records").append(fragment);}
    $("attempts").textContent=rows.length+"건";
    $("students").textContent=new Set(rows.map(r=>r.studentName)).size+"명";
    $("average").textContent=rows.length?(rows.reduce((s,r)=>s+score(r),0)/rows.length).toFixed(1)+"점":"—";
    $("averageTime").textContent=rows.length?duration(Math.round(rows.reduce((s,r)=>s+(Number.isFinite(r.elapsedSeconds)?r.elapsedSeconds:0),0)/rows.length)):"—";
    $("recordStatus").textContent="불러온 기록 "+records.length+"건 · 표시 "+rows.length+"건";
    $("loadMore").hidden=!hasMore;$("loadMore").disabled=busy;
  }
  async function loadPage(reset=false){
    if(busy || !connection)return;
    const current=serial;busy=true;$("refresh").disabled=true;$("loadMore").disabled=true;$("dashboardError").hidden=true;
    $("recordStatus").textContent="응시 기록을 불러오는 중…";
    try{
      const page=await api.getAdminPage(connection,reset?null:cursor);
      if(current!==serial)return;
      records=reset?page.records:records.concat(page.records.filter(r=>!records.some(old=>old.id===r.id)));
      cursor=page.cursor;hasMore=page.hasMore;render();
    }catch(e){
      if(current!==serial)return;
      if(securityError(e)){await endSession("관리자 권한이 없거나 인증이 만료되었습니다. 등록된 Google 계정으로 로그인하세요.",true);return;}
      $("dashboardError").hidden=false;$("dashboardError").textContent="기록을 불러오지 못했습니다. 인터넷 연결을 확인한 후 새로고침하세요.";render();
    }finally{
      if(current===serial){busy=false;$("refresh").disabled=false;$("loadMore").disabled=false;}
    }
  }
  $("loginButton").onclick=async()=>{
    if(!connection)return;
    $("loginButton").disabled=true;loginStatus("Google 계정을 선택하고 관리자 권한을 확인하고 있습니다…");
    const current=++serial;
    try{
      const result=await api.loginAdmin(connection);
      // Firebase 인증만으로는 관리자 권한을 부여하지 않습니다.
      // 서버에서 제한된 실제 쿼리가 성공한 경우에만 화면을 엽니다.
      const page=await api.getAdminPage(connection);
      if(current!==serial)return;
      records=page.records;cursor=page.cursor;hasMore=page.hasMore;
      $("account").textContent=result.user.email||"관리자";
      $("loginPanel").hidden=true;$("dashboard").hidden=false;render();
    }catch(e){
      if(current!==serial)return;
      const msg=securityError(e)?"관리자 권한이 없는 계정입니다. 등록된 Google 계정으로 다시 로그인하세요."
        : e&&e.code==="auth/popup-blocked"?"팝업이 차단되었습니다. 팝업을 허용하고 다시 시도하세요."
        : e&&e.code==="auth/popup-closed-by-user"?"로그인이 취소되었습니다."
        : "인증에 실패했습니다. 인터넷 연결과 Firebase 로그인 설정을 확인하세요.";
      await endSession(msg,true);
    }
  };
  $("logout").onclick=()=>endSession("로그아웃했습니다.");
  $("refresh").onclick=()=>loadPage(true);
  $("loadMore").onclick=()=>loadPage(false);
  $("nameFilter").oninput=render;$("dateFilter").oninput=render;
  $("resetFilter").onclick=()=>{$("nameFilter").value="";$("dateFilter").value="";render();};
  if(!api||!api.configured){loginStatus("Firebase 연결이 아직 설정되지 않았습니다. 프로젝트 설정을 완료하면 로그인할 수 있습니다.",true);}
  else api.prepareAdmin().then(c=>{connection=c;$("loginButton").disabled=false;loginStatus("등록된 관리자 계정으로 로그인하세요.");}).catch(()=>loginStatus("Firebase 인증 초기화에 실패했습니다. 프로젝트 설정과 인터넷 연결을 확인하세요.",true));
})();
