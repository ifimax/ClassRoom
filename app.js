from pathlib import Path

source = r'''const SUPABASE_URL = "https://cewfuazdrzjbysvntcip.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_rIESSgalT58Thszjsdxq2w_3QqAHu9Z";
const SUBJECTS = ["Mathematik","Deutsch","Englisch","Spanisch","Geschichte","Biologie","Chemie","Physik","Erdkunde","Politik","Sport","Sonstiges"];
const DAYS = ["Montag","Dienstag","Mittwoch","Donnerstag","Freitag"];
const $ = id => document.getElementById(id);
let db, currentUser, profile, activePage = "dashboard", allMaterials = [];

function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),3000)}
function esc(v=""){return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function dateLabel(v){return v?new Date(v).toLocaleDateString("de-DE",{day:"2-digit",month:"short",year:"numeric"}):""}
function subjectOptions(selected=""){return SUBJECTS.map(s=>`<option ${s===selected?"selected":""}>${s}</option>`).join("")}
function requireConfig(){if(SUPABASE_URL.includes("PASTE_")||SUPABASE_ANON_KEY.includes("PASTE_")){toast("Bitte zuerst Supabase URL und anon key in app.js eintragen.");return false}return true}

/* Passwort-Wiederherstellung: Link anfordern */
async function requestPasswordReset(){
  const email=$("login-email").value.trim();

  if(!email){
    toast("Bitte zuerst deine E-Mail-Adresse eingeben.");
    return;
  }

  const {error}=await db.auth.resetPasswordForEmail(email,{
    redirectTo:window.location.origin+window.location.pathname
  });

  if(error){
    toast(error.message);
    return;
  }

  toast("E-Mail zum Zurücksetzen wurde versendet.");
}

/* Passwort-Wiederherstellung: Formular anzeigen und neues Passwort speichern */
function showPasswordRecovery(){
  $("app").classList.add("hidden");
  $("auth-screen").classList.remove("hidden");

  $("auth-screen").innerHTML=`
    <div class="auth-card">
      <div class="brand-mark">C</div>
      <p class="eyebrow">ACCOUNT WIEDERHERSTELLEN</p>
      <h1>NEUES PASSWORT<span>.</span></h1>
      <p class="muted">Lege ein neues Passwort für deinen CLASSROOM-Account fest.</p>

      <form id="recovery-form" class="stack">
        <label>Neues Passwort
          <input id="new-password" type="password" minlength="8" required placeholder="Mindestens 8 Zeichen">
        </label>

        <label>Passwort wiederholen
          <input id="repeat-password" type="password" minlength="8" required placeholder="Passwort erneut eingeben">
        </label>

        <button class="primary-btn">Passwort speichern <span>→</span></button>
      </form>
    </div>
  `;

  $("recovery-form").onsubmit=async e=>{
    e.preventDefault();

    const password=$("new-password").value;
    const repeat=$("repeat-password").value;

    if(password!==repeat){
      toast("Die Passwörter stimmen nicht überein.");
      return;
    }

    if(password.length<8){
      toast("Das Passwort muss mindestens 8 Zeichen lang sein.");
      return;
    }

    const {error}=await db.auth.updateUser({password});

    if(error){
      toast(error.message);
      return;
    }

    toast("Passwort erfolgreich geändert.");
    await db.auth.signOut();

    window.location.replace(
      window.location.origin+window.location.pathname
    );
  };
}

async function init(){
  const saved=localStorage.getItem("classroom-theme")||"light";
  document.documentElement.dataset.theme=saved;

  $("today-label").textContent=new Date().toLocaleDateString("de-DE",{
    weekday:"short",
    day:"2-digit",
    month:"long"
  });

  $("theme-toggle").onclick=$("mobile-theme").onclick=toggleTheme;

  document.querySelectorAll("[data-auth-tab]").forEach(b=>{
    b.onclick=()=>showAuthTab(b.dataset.authTab);
  });

  $("login-form").onsubmit=login;
  $("register-form").onsubmit=register;
  $("logout-btn").onclick=logout;

  document.querySelectorAll(".nav-item").forEach(b=>{
    b.onclick=()=>navigate(b.dataset.page);
  });

  if(!requireConfig())return;

  db=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);

  // Supabase erkennt den Recovery-Link und löst PASSWORD_RECOVERY aus.
  const recoveryMode=
    /type=recovery/.test(window.location.hash) ||
    new URLSearchParams(window.location.search).get("type")==="recovery";

  db.auth.onAuthStateChange(async(event,session)=>{
    if(recoveryMode||event==="PASSWORD_RECOVERY"){
      showPasswordRecovery();
      return;
    }

    if(session&&!currentUser){
      await enterApp(session.user);
    }

    if(!session){
      currentUser=null;
      $("app").classList.add("hidden");
      $("auth-screen").classList.remove("hidden");
    }
  });

  const {data:{session}}=await db.auth.getSession();

  if(recoveryMode){
    showPasswordRecovery();
    return;
  }

  if(session){
    await enterApp(session.user);
  }

  // Link zum Anfordern einer Passwort-Wiederherstellungs-E-Mail.
  const forgotLink=document.createElement("button");
  forgotLink.type="button";
  forgotLink.className="logout-btn";
  forgotLink.textContent="Passwort vergessen?";
  forgotLink.style.marginTop="12px";
  forgotLink.onclick=requestPasswordReset;

  $("login-form").insertAdjacentElement("afterend",forgotLink);
}

function toggleTheme(){const next=document.documentElement.dataset.theme==="dark"?"light":"dark";document.documentElement.dataset.theme=next;localStorage.setItem("classroom-theme",next)}
function showAuthTab(tab){document.querySelectorAll(".auth-tab").forEach(b=>b.classList.toggle("active",b.dataset.authTab===tab));$("login-form").classList.toggle("hidden",tab!=="login");$("register-form").classList.toggle("hidden",tab!=="register")}
async function login(e){e.preventDefault();const {error}=await db.auth.signInWithPassword({email:$("login-email").value,password:$("login-password").value});if(error)toast(error.message)}
async function register(e){e.preventDefault();const name=$("register-name").value.trim(),email=$("register-email").value.trim(),password=$("register-password").value,code=$("register-code").value.trim();const {data,error}=await db.auth.signUp({email,password,options:{data:{display_name:name}}});if(error){toast(error.message);return}if(!data.user){toast("Registrierung gestartet. Bitte E-Mail bestätigen.");return}if(!data.session){toast("Bitte bestätige zuerst deine E-Mail und melde dich danach an. Verwende anschließend den Klassen-Code im Einladungsbereich oder kontaktiere den Admin.");return}
  const {error:joinError}=await db.rpc("join_class",{p_code:code,p_display_name:name});if(joinError){await db.auth.signOut();toast("Registrierung angelegt, aber Klassen-Code ungültig oder Beitritt fehlgeschlagen.");return}await enterApp(data.user)}
async function logout(){await db.auth.signOut();currentUser=null}
async function enterApp(user){
  currentUser=user;
  const {data,error}=await db.from("class_members").select("*").eq("user_id",user.id).maybeSingle();
  if(error){toast(error.message);return}
  if(!data){
    $("auth-screen").classList.remove("hidden");
    $("auth-screen").innerHTML=`<div class="auth-card"><div class="brand-mark">C</div><p class="eyebrow">FAST GESCHAFFT</p><h1>CLASSROOM<span>.</span></h1><p class="muted">Dein Konto ist bestätigt. Gib jetzt den Klassen-Code ein, um der privaten Klasse beizutreten.</p><form id="join-form" class="stack"><label>Anzeigename<input id="join-name" maxlength="40" required value="${esc(user.user_metadata?.display_name||"")}"></label><label>Klassen-Code<input id="join-code" type="password" required></label><button class="primary-btn">Klasse beitreten <span>→</span></button></form><button id="join-logout" class="logout-btn">Abmelden</button></div>`;
    $("join-form").onsubmit=async e=>{e.preventDefault();const {error}=await db.rpc("join_class",{p_code:$("join-code").value.trim(),p_display_name:$("join-name").value.trim()});if(error){toast(error.message);return}toast("Du bist der Klasse beigetreten.");await enterApp(user)};
    $("join-logout").onclick=logout;
    return;
  }
  profile=data;$("auth-screen").classList.add("hidden");$("app").classList.remove("hidden");$("user-name").textContent=data.display_name||user.email;$("user-role").textContent=data.role==="admin"?"Administrator":"Klassenmitglied";$("avatar").textContent=(data.display_name||"C").charAt(0).toUpperCase();document.querySelectorAll(".admin-only").forEach(x=>x.classList.toggle("hidden",data.role!=="admin"));navigate("dashboard")
}
function navigate(page){activePage=page;document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.page===page));const titles={dashboard:"Übersicht",materials:"Materialien",homework:"Hausaufgaben",schedule:"Stundenplan",news:"Neuigkeiten",absence:"Abwesenheit",admin:"Adminbereich"};$("page-title").textContent=titles[page]||"CLASSROOM";$("page-kicker").textContent=page==="dashboard"?"DEIN KLASSENPORTAL":"KLASSENPORTAL / "+titles[page].toUpperCase();renderPage()}
function empty(text){return `<div class="empty">${esc(text)}</div>`}
function formField(label,control,wide=false){return `<label class="field ${wide?"wide":""}">${label}${control}</label>`}
async function renderPage(){const host=$("page-content");host.innerHTML="<div class='empty'>Inhalte werden geladen …</div>";try{if(activePage==="dashboard")await renderDashboard(host);if(activePage==="materials")await renderMaterials(host);if(activePage==="homework")await renderHomework(host);if(activePage==="schedule")await renderSchedule(host);if(activePage==="news")await renderNews(host);if(activePage==="absence")await renderAbsence(host);if(activePage==="admin")await renderAdmin(host)}catch(e){host.innerHTML=empty("Die Inhalte konnten nicht geladen werden. Prüfe deine Verbindung oder die Supabase-Konfiguration.");console.error(e)}}
async function getRows(table,order="created_at",ascending=false){const {data,error}=await db.from(table).select("*").order(order,{ascending});if(error)throw error;return data||[]}
function materialCard(m,withComments=false){return `<article class="item-card"><div class="tag">${esc(m.subject)}</div><h3 style="margin-top:11px">${esc(m.title)}</h3><p>${esc(m.description||"")}</p>${m.file_path?`<a class="file-link" href="#" data-file="${esc(m.file_path)}">Datei öffnen ↗</a>`:""}<div class="meta"><span>${esc(m.author_name||"Klassenmitglied")}</span><span>${dateLabel(m.created_at)}</span></div>${withComments?`<div class="comments" id="comments-${m.id}"><div class="muted" style="font-size:10px">Kommentare werden geladen …</div></div>`:""}</article>`}
async function renderDashboard(host){const [materials,homework,news]=await Promise.all([getRows("materials"),getRows("homework","due_date",true),getRows("announcements")]);allMaterials=materials;host.innerHTML=`<section class="welcome"><p class="eyebrow">WILLKOMMEN ZURÜCK</p><h3>Schön, dass du da bist, ${esc(profile.display_name||"") }.</h3><p>Hier findest du aktuelle Materialien, Aufgaben und Informationen aus eurem Unterricht.</p><span class="welcome-tag">PRIVATE CLASS SPACE</span></section><div class="stats"><div class="stat"><small>HOCHGELADENE MATERIALIEN</small><strong>${materials.length}</strong></div><div class="stat"><small>OFFENE HAUSAUFGABEN</small><strong>${homework.filter(x=>!x.completed).length}</strong></div><div class="stat"><small>NEUIGKEITEN</small><strong>${news.length}</strong></div></div><div class="two-col"><section class="panel"><h3>Zuletzt hochgeladen</h3>${materials.length?`<div class="list">${materials.slice(0,5).map(m=>`<div class="list-row"><div class="list-icon">▤</div><div><strong>${esc(m.title)}</strong><small>${esc(m.subject)} · ${dateLabel(m.created_at)}</small></div></div>`).join("")}</div>`:empty("Noch keine Materialien hochgeladen.")}</section><section class="panel"><h3>Aktuelle Neuigkeiten</h3>${news.length?`<div class="list">${news.slice(0,4).map(n=>`<div class="list-row"><div class="list-icon">◉</div><div><strong>${esc(n.title)}</strong><small>${dateLabel(n.created_at)}</small></div></div>`).join("")}</div>`:empty("Noch keine Neuigkeiten.")}</section></div>`}
async function renderMaterials(host){const materials=await getRows("materials");allMaterials=materials;host.innerHTML=`<div class="toolbar"><input id="material-search" placeholder="Materialien durchsuchen …"><select id="subject-filter"><option value="">Alle Fächer</option>${subjectOptions()}</select><button class="action-btn" id="show-upload">＋ Material hochladen</button></div><div id="upload-area"></div><div class="content-grid" id="material-grid">${materials.length?materials.map(m=>materialCard(m,true)).join(""):empty("Noch keine Materialien vorhanden.")}</div>`;
$("show-upload").onclick=()=>{$("upload-area").innerHTML=`<section class="panel form-panel"><h3>Neues Material teilen</h3><form id="upload-form" class="form-grid">${formField("Titel",'<input name="title" maxlength="100" required placeholder="z. B. Arbeitsblatt Gleichungen">')}${formField("Fach",`<select name="subject" required>${subjectOptions()}</select>`)}${formField("Beschreibung",'<textarea name="description" maxlength="1000" placeholder="Was wurde im Unterricht gemacht?"></textarea>',true)}${formField("Datei (Foto oder PDF)",'<input name="file" type="file" accept="image/*,.pdf" required>',true)}<div class="wide"><button class="action-btn">Hochladen</button></div></form></section>`;$("upload-form").onsubmit=uploadMaterial};
$("material-search").oninput=filterMaterials;$("subject-filter").onchange=filterMaterials;host.querySelectorAll("[data-file]").forEach(a=>a.onclick=async e=>{e.preventDefault();const {data,error}=await db.storage.from("classroom-files").createSignedUrl(a.dataset.file,60);if(error)toast(error.message);else window.open(data.signedUrl,"_blank","noopener")});for(const m of materials)await loadComments(m.id)}
function filterMaterials(){const q=$("material-search").value.toLowerCase(),s=$("subject-filter").value;const filtered=allMaterials.filter(m=>(!s||m.subject===s)&&(`${m.title} ${m.description||""} ${m.subject}`).toLowerCase().includes(q));$("material-grid").innerHTML=filtered.length?filtered.map(m=>materialCard(m,true)).join(""):empty("Keine passenden Materialien gefunden.");$("material-grid").querySelectorAll("[data-file]").forEach(a=>a.onclick=async e=>{e.preventDefault();const {data,error}=await db.storage.from("classroom-files").createSignedUrl(a.dataset.file,60);if(error)toast(error.message);else window.open(data.signedUrl,"_blank","noopener")});filtered.forEach(m=>loadComments(m.id))}
async function uploadMaterial(e){e.preventDefault();const f=e.currentTarget,file=f.file.files[0];if(!file)return;if(file.size>10*1024*1024){toast("Datei ist größer als 10 MB.");return}const ext=(file.name.split(".").pop()||"bin").toLowerCase(),path=`${currentUser.id}/${crypto.randomUUID()}.${ext}`;const {error:upErr}=await db.storage.from("classroom-files").upload(path,file,{upsert:false,contentType:file.type});if(upErr){toast(upErr.message);return}const {error}=await db.from("materials").insert({title:f.title.value.trim(),subject:f.subject.value,description:f.description.value.trim(),file_path:path,author_id:currentUser.id,author_name:profile.display_name});if(error){await db.storage.from("classroom-files").remove([path]);toast(error.message);return}toast("Material wurde hochgeladen.");renderPage()}
async function loadComments(materialId){const box=$("comments-"+materialId);if(!box)return;const {data,error}=await db.from("material_comments").select("*").eq("material_id",materialId).order("created_at");if(error){box.innerHTML="";return}box.innerHTML=`<strong style="font-size:10px">Kommentare (${data.length})</strong>${data.map(c=>`<div class="comment"><strong>${esc(c.author_name)}:</strong> ${esc(c.body)}</div>`).join("")}<form class="comment-form" data-comment="${materialId}"><input name="body" maxlength="500" required placeholder="Kommentar schreiben …"><button>→</button></form>`;box.querySelector("form").onsubmit=async e=>{e.preventDefault();const body=e.currentTarget.body.value.trim();if(!body)return;const {error}=await db.from("material_comments").insert({material_id:materialId,author_id:currentUser.id,author_name:profile.display_name,body});if(error)toast(error.message);else loadComments(materialId)}}
async function renderHomework(host){const rows=await getRows("homework","due_date",true);host.innerHTML=`<div class="toolbar"><button class="action-btn" id="new-homework">＋ Aufgabe hinzufügen</button></div><div id="homework-form"></div><div class="content-grid">${rows.length?rows.map(h=>`<article class="item-card"><div class="tag">${esc(h.subject)}</div><h3 style="margin-top:11px">${esc(h.title)}</h3><p>${esc(h.description||"")}</p><div class="meta"><span>Fällig: ${dateLabel(h.due_date)}</span><span>${esc(h.author_name||"")}</span></div>${h.completed?'<span class="tag">Erledigt</span>':`<button class="secondary-btn" data-complete="${h.id}" style="margin-top:12px">Als erledigt markieren</button>`}</article>`).join(""):empty("Noch keine Hausaufgaben eingetragen.")}</div>`;
$("new-homework").onclick=()=>{$("homework-form").innerHTML=`<section class="panel form-panel"><h3>Hausaufgabe eintragen</h3><form id="hw-form" class="form-grid">${formField("Aufgabe",'<input name="title" maxlength="120" required>')}${formField("Fach",`<select name="subject">${subjectOptions()}</select>`)}${formField("Abgabedatum",'<input name="due_date" type="date" required>')}${formField("Beschreibung",'<textarea name="description" maxlength="1000"></textarea>',true)}<div class="wide"><button class="action-btn">Speichern</button></div></form></section>`;$("hw-form").onsubmit=async e=>{e.preventDefault();const f=e.currentTarget;const {error}=await db.from("homework").insert({title:f.title.value,subject:f.subject.value,due_date:f.due_date.value,description:f.description.value,author_id:currentUser.id,author_name:profile.display_name});if(error)toast(error.message);else{toast("Aufgabe gespeichert.");renderPage()}}};
host.querySelectorAll("[data-complete]").forEach(b=>b.onclick=async()=>{const {error}=await db.from("homework").update({completed:true}).eq("id",b.dataset.complete);if(error)toast(error.message);else renderPage()})}
async function renderSchedule(host){const rows=await getRows("schedule_events","weekday",true);host.innerHTML=`<div class="toolbar"><button class="action-btn" id="add-lesson">＋ Unterricht eintragen</button></div><div id="schedule-form"></div><div class="content-grid">${DAYS.map(day=>`<section class="panel"><h3>${day}</h3>${rows.filter(r=>r.weekday===day).sort((a,b)=>a.lesson_no-b.lesson_no).map(r=>`<div class="list-row"><div class="list-icon">${r.lesson_no}</div><div><strong>${esc(r.subject)}</strong><small>${esc(r.start_time||"")} ${r.room?"· Raum "+esc(r.room):""}</small></div></div>`).join("")||empty("Noch kein Eintrag.")}</section>`).join("")}</div>`;
$("add-lesson").onclick=()=>{$("schedule-form").innerHTML=`<section class="panel form-panel"><h3>Stundenplan-Eintrag</h3><form id="schedule-create" class="form-grid">${formField("Wochentag",`<select name="weekday">${DAYS.map(d=>`<option>${d}</option>`).join("")}</select>`)}${formField("Stunde",'<input name="lesson_no" type="number" min="1" max="12" required>')}${formField("Fach",`<select name="subject">${subjectOptions()}</select>`)}${formField("Beginn",'<input name="start_time" type="time">')}${formField("Raum",'<input name="room" maxlength="30">')}<div class="wide"><button class="action-btn">Speichern</button></div></form></section>`;$("schedule-create").onsubmit=async e=>{e.preventDefault();const f=e.currentTarget;const {error}=await db.from("schedule_events").insert({weekday:f.weekday.value,lesson_no:+f.lesson_no.value,subject:f.subject.value,start_time:f.start_time.value||null,room:f.room.value,created_by:currentUser.id});if(error)toast(error.message);else renderPage()}}}
async function renderNews(host){const rows=await getRows("announcements");host.innerHTML=`<div class="toolbar">${profile.role==="admin"?'<button class="action-btn" id="add-news">＋ Neuigkeit veröffentlichen</button>':""}</div><div id="news-form"></div><div class="content-grid">${rows.length?rows.map(n=>`<article class="item-card"><div class="tag">KLASSEN-INFO</div><h3 style="margin-top:11px">${esc(n.title)}</h3><p>${esc(n.body)}</p><div class="meta"><span>${dateLabel(n.created_at)}</span><span>${esc(n.author_name||"Admin")}</span></div></article>`).join(""):empty("Noch keine Neuigkeiten veröffentlicht.")}</div>`;
if(profile.role==="admin")$("add-news").onclick=()=>{$("news-form").innerHTML=`<section class="panel form-panel"><h3>Neuigkeit veröffentlichen</h3><form id="news-create" class="stack"><label>Titel<input name="title" maxlength="120" required></label><label>Nachricht<textarea name="body" maxlength="3000" required></textarea></label><button class="action-btn">Veröffentlichen</button></form></section>`;$("news-create").onsubmit=async e=>{e.preventDefault();const f=e.currentTarget;const {error}=await db.from("announcements").insert({title:f.title.value,body:f.body.value,author_id:currentUser.id,author_name:profile.display_name});if(error)toast(error.message);else renderPage()}}}
async function renderAbsence(host){const rows=await getRows("absence_status");host.innerHTML=`<section class="panel form-panel"><h3>Deinen Status teilen</h3><p class="muted" style="font-size:11px">Teile freiwillig mit, ob du im Unterricht fehlst. Schreibe keine Gesundheitsdetails hinein.</p><form id="absence-form" class="form-grid">${formField("Datum",'<input type="date" name="absence_date" required>')}${formField("Status",'<select name="status"><option value="fehlt">Heute nicht da</option><option value="verspaetet">Komme später</option><option value="wieder_da">Wieder da</option></select>')}${formField("Kurze Notiz (optional)",'<input name="note" maxlength="100" placeholder="z. B. voraussichtlich morgen wieder da">',true)}<div class="wide"><button class="action-btn">Status speichern</button></div></form></section><section class="panel"><h3>Geteilte Statusmeldungen</h3>${rows.length?`<div class="list">${rows.map(r=>`<div class="list-row"><div class="list-icon">◷</div><div><strong>${esc(r.display_name)} · ${r.status==="fehlt"?"Nicht da":r.status==="verspaetet"?"Kommt später":"Wieder da"}</strong><small>${dateLabel(r.absence_date)} ${r.note?"· "+esc(r.note):""}</small></div></div>`).join("")}</div>`:empty("Noch keine Statusmeldungen.")}</section>`;
$("absence-form").onsubmit=async e=>{e.preventDefault();const f=e.currentTarget;const {error}=await db.from("absence_status").upsert({user_id:currentUser.id,display_name:profile.display_name,absence_date:f.absence_date.value,status:f.status.value,note:f.note.value.trim()},{onConflict:"user_id,absence_date"});if(error)toast(error.message);else{toast("Status gespeichert.");renderPage()}}}
async function renderAdmin(host){if(profile.role!=="admin"){host.innerHTML=empty("Kein Zugriff.");return}const {data:members,error}=await db.from("class_members").select("*").order("created_at");if(error)throw error;host.innerHTML=`<div class="admin-note"><strong>Administratorbereich.</strong> Verwalte Klassenmitglieder und entferne bei Bedarf Zugänge. Gib den Klassen-Code nur an Personen aus eurer Klasse weiter. Ändere den Code im Supabase-Dashboard in der Tabelle <code>class_settings</code>.</div><section class="panel"><h3>Klassenmitglieder (${members.length})</h3><div class="list">${members.map(m=>`<div class="list-row"><div class="avatar">${esc((m.display_name||"?")[0].toUpperCase())}</div><div style="flex:1"><strong>${esc(m.display_name)}</strong><small>${m.role==="admin"?"Administrator":"Klassenmitglied"}</small></div>${m.user_id!==currentUser.id?`<button class="danger-btn" data-remove="${m.user_id}">Entfernen</button>`:"<span class='tag'>Du</span>"}</div>`).join("")}</div></section>`;
host.querySelectorAll("[data-remove]").forEach(b=>b.onclick=async()=>{if(!confirm("Mitglied wirklich aus der Klasse entfernen?"))return;const {error}=await db.rpc("admin_remove_member",{p_user_id:b.dataset.remove});if(error)toast(error.message);else{toast("Mitglied entfernt.");renderPage()}})}
init();
'''

path = Path("/mnt/data/app.js")
path.write_text(source, encoding="utf-8")
print(f"Fertige Datei erstellt: {path.name} ({len(source):,} Zeichen)")
