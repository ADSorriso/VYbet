const API_BASE = (window.VYBET_API_URL || 'http://localhost:3000').replace(/\/$/, '');
const AUTH_KEY = 'vybet_auth_session';
let authSession = (() => { try { return JSON.parse(localStorage.getItem(AUTH_KEY) || 'null'); } catch { return null; } })();
let authProfile = null;

function saveSession(session, user){
  authSession = session ? { ...session, user: user || session.user } : null;
  if(authSession) localStorage.setItem(AUTH_KEY, JSON.stringify(authSession));
  else localStorage.removeItem(AUTH_KEY);
  updateAuthHeader();
  if (typeof reloadCasinoState === "function") reloadCasinoState();
}
function currentUser(){ return authSession?.user || null; }
function accessToken(){ return authSession?.access_token || ''; }
function escapeHtml(value=''){ return String(value).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c])); }
async function apiRequest(path, options={}){
  const headers = {'Content-Type':'application/json', ...(options.headers||{})};
  if(accessToken()) headers.Authorization = `Bearer ${accessToken()}`;
  const response = await fetch(`${API_BASE}${path}`, {...options, headers});
  let data={}; try { data=await response.json(); } catch { data={ok:false,error:'Resposta inválida do servidor.'}; }
  if(!response.ok || data.ok===false) throw new Error(data.error || `Erro ${response.status}`);
  return data;
}

function updateAuthHeader(){
  const top=document.querySelector('.top-actions'); if(!top)return;
  top.querySelectorAll('.auth-runtime').forEach(x=>x.remove());
  const loginBtn=top.querySelector('.login'); const signupBtn=top.querySelector('.deposit');
  const user=currentUser();
  if(!user){ if(loginBtn) loginBtn.style.display=''; if(signupBtn) signupBtn.style.display=''; return; }
  if(loginBtn) loginBtn.style.display='none'; if(signupBtn) signupBtn.style.display='none';
  const wrap=document.createElement('div'); wrap.className='auth-runtime';
  const name=user.user_metadata?.name || user.email?.split('@')[0] || 'Conta';
  wrap.innerHTML=`<button class="account-chip" type="button"><span class="account-dot"></span>${escapeHtml(name)}</button><button class="logout-btn" type="button">Sair</button>`;
  wrap.querySelector('.account-chip').onclick=()=>openPage('profile');
  wrap.querySelector('.logout-btn').onclick=logoutUser;
  top.appendChild(wrap);
}
async function logoutUser(){
  try { if(accessToken()) await apiRequest('/api/auth/logout',{method:'POST',body:'{}'}); } catch {}
  saveSession(null); authProfile=null; showToast('Sessão encerrada.'); closePage();
}
async function loadProfilePage(){
  if(!currentUser()){ openPage('login'); return; }
  pageContent.innerHTML='<div class="account-head"><span>MINHA CONTA</span><h1 id="page-title">Perfil</h1><p>Carregando seus dados...</p></div>';
  try{
    const data=await apiRequest('/api/profile'); if(!dialog.open||pageContent.dataset.view!=='profile')return; authProfile=data.profile;
    const name=data.profile?.name || currentUser()?.user_metadata?.name || 'Usuário VYBET';
    const email=data.email || currentUser()?.email || '';
    const balance=credit(state.balance);
    const vip=(data.profile?.vip_level || 'bronze');
    pageContent.innerHTML=`<div class="account-head"><span>MINHA CONTA</span><h1 id="page-title">Perfil</h1><p>Dados reais da sua conta VYBET.</p></div>
      <div class="profile-grid"><div class="profile-card profile-main"><div class="avatar">${escapeHtml(name.charAt(0).toUpperCase())}</div><div><b>${escapeHtml(name)}</b><span>${escapeHtml(email)}</span></div><button class="outline" id="profile-logout">Sair</button></div><div class="profile-card"><small>Créditos locais de demonstração</small><strong>${balance}</strong><span>Sem valor monetário; não sincronizados com o saldo do servidor.</span></div><div class="profile-card"><small>Nível</small><strong>VIP ${escapeHtml(vip.charAt(0).toUpperCase()+vip.slice(1))}</strong><span>Conta autenticada no Supabase</span></div></div>
      `;
    pageContent.querySelector('#profile-logout')?.addEventListener('click',logoutUser);
  }catch(err){
    if(!dialog.open||pageContent.dataset.view!=='profile')return;
    if(/Sessão inválida|Token ausente/i.test(err.message)){ saveSession(null); openPage('login'); return; }
    pageContent.innerHTML=`<div class="account-head"><span>MINHA CONTA</span><h1 id="page-title">Perfil</h1><p>${escapeHtml(err.message)}</p></div>`;
  }
}
async function handleAccountForm(form){
  const submit=form.querySelector('[type="submit"]'); const original=submit?.textContent;
  if(submit){submit.disabled=true;submit.textContent='Aguarde...';}
  try{
    if(form.dataset.form==='signup'){
      const inputs=form.querySelectorAll('input');
      const payload={name:inputs[0].value.trim(),birth_date:inputs[1].value,email:inputs[2].value.trim(),password:inputs[3].value};
      const data=await apiRequest('/api/auth/signup',{method:'POST',body:JSON.stringify(payload)});
      if(data.session){ saveSession(data.session,data.user); closePage(); showToast('Conta criada e sessão iniciada.'); }
      else { showToast('Conta criada. Verifique seu e-mail para entrar.'); openPage('login'); }
    } else if(form.dataset.form==='login'){
      const inputs=form.querySelectorAll('input');
      const data=await apiRequest('/api/auth/login',{method:'POST',body:JSON.stringify({email:inputs[0].value.trim(),password:inputs[1].value})});
      saveSession(data.session,data.user); closePage(); showToast('Login realizado com sucesso.');
    } else if(form.dataset.form==='recovery'){
      showToast('Recuperação de senha ainda não conectada ao backend.');
    }
  }catch(err){ showToast(err.message || 'Não foi possível concluir a operação.'); }
  finally{ if(submit){submit.disabled=false;submit.textContent=original;} }
}

