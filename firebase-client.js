/* Firebase 연결: 학생의 익명 인증과 관리자의 Google 인증을 분리합니다. */
(() => {
  "use strict";
  const config = window.GUGUDAN_FIREBASE_CONFIG;
  const configured = Boolean(config && ["apiKey","authDomain","projectId","appId"].every(k =>
    typeof config[k] === "string" && config[k].trim() && !config[k].includes("...")));
  const base = "https://www.gstatic.com/firebasejs/13.5.1/";
  const connections = new Map();
  function connect(role) {
    if (!configured) return Promise.reject(new Error("Firebase 설정이 없습니다."));
    if (!connections.has(role)) {
      const p = Promise.all([
        import(base+"firebase-app.js"),
        import(base+"firebase-auth.js"),
        import(base+"firebase-firestore.js")
      ]).then(async ([appSdk,authSdk,store]) => {
        const name = "gugudan-"+role;
        let app = appSdk.getApps().find(a=>a.name===name);
        if (!app) app=appSdk.initializeApp(config,name);
        const auth=authSdk.getAuth(app);
        // 이름과 로그인 정보를 브라우저의 영속 저장소에 남기지 않습니다.
        await authSdk.setPersistence(auth,authSdk.inMemoryPersistence);
        return {auth,authSdk,db:store.getFirestore(app),store};
      });
      connections.set(role,p);
      p.catch(()=>connections.delete(role));
    }
    return connections.get(role);
  }
  async function submit(attemptId, data) {
    const {auth,authSdk,db,store}=await connect("student");
    const user=auth.currentUser || (await authSdk.signInAnonymously(auth)).user;
    if (!user.isAnonymous) throw new Error("학생 인증을 확인할 수 없습니다.");
    // 같은 응시의 재시도에는 동일한 문서 ID를 사용합니다.
    await store.setDoc(store.doc(db,"submissions",attemptId),{
      ...data,studentUid:user.uid,submittedAt:store.serverTimestamp()
    });
  }
  async function prepareAdmin() { return connect("admin"); }
  function loginAdmin(c) {
    const provider=new c.authSdk.GoogleAuthProvider();
    provider.setCustomParameters({prompt:"select_account"});
    return c.authSdk.signInWithPopup(c.auth,provider);
  }
  async function logoutAdmin(c) { await c.authSdk.signOut(c.auth); }
  async function getAdminPage(c, after=null) {
    if (!c.auth.currentUser) throw new Error("관리자 로그인이 필요합니다.");
    const s=c.store;
    const constraints=[s.orderBy("submittedAt","desc")];
    if (after) constraints.push(s.startAfter(after));
    constraints.push(s.limit(100));
    // 캐시가 아닌 서버로부터 읽어 실제 보안 규칙을 매번 적용합니다.
    const result=await s.getDocsFromServer(s.query(s.collection(c.db,"submissions"),...constraints));
    return {records:result.docs.map(d=>({id:d.id,...d.data()})),cursor:result.docs.at(-1)||null,hasMore:result.size===100};
  }
  window.GugudanData=Object.freeze({configured,submit,prepareAdmin,loginAdmin,logoutAdmin,getAdminPage});
})();
