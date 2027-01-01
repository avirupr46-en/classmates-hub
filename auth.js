// Supabase email/password authentication for Classmates Hub.
(() => {
  const url = 'https://cycwqudnrvoqikhcyhxo.supabase.co';
  const key = 'sb_publishable_xY5-wTN9XGgUpLIgk_llNw_uHAltBaA';
  const storageKey = 'classmates-hub-auth-v1';
  const emailRedirect = () => window.location.origin + window.location.pathname;
  const redirectQuery = () => '?redirect_to=' + encodeURIComponent(emailRedirect());
  let session = null, profile = null, mode = 'signin';
  const read = () => { try { return JSON.parse(localStorage.getItem(storageKey) || 'null'); } catch { return null; } };
  const save = value => { session = value; if (value) localStorage.setItem(storageKey, JSON.stringify(value)); else localStorage.removeItem(storageKey); };
  const request = async (path, body) => { const res = await fetch(url + path, { method:'POST', headers:{ apikey:key, 'Content-Type':'application/json' }, body:JSON.stringify(body) }); const data = await res.json().catch(() => ({})); if (!res.ok) throw new Error(data.msg || data.message || data.error_description || 'Authentication failed.'); return data; };
  const getProfile = async () => { const res = await fetch(url + '/rest/v1/member_profiles?select=role,display_name&id=eq.' + encodeURIComponent(session.user.id), { headers:{ apikey:key, Authorization:'Bearer ' + session.access_token } }); if (!res.ok) throw new Error('Could not verify permissions. Run the Supabase setup SQL.'); const rows = await res.json(); return rows[0] || null; };
  const emit = () => window.dispatchEvent(new CustomEvent('classmate-auth-ready', { detail:{ user:session?.user || null, role:profile?.role || 'member' } }));
  const setMode = next => { mode = next; document.getElementById('authHeading').textContent = next === 'signup' ? 'Create member account' : 'Member sign in'; document.getElementById('authSubmit').textContent = next === 'signup' ? 'Create account' : 'Sign in'; document.getElementById('authNameField').classList.toggle('hidden', next !== 'signup'); document.getElementById('authPassword').autocomplete = next === 'signup' ? 'new-password' : 'current-password'; document.getElementById('authModeToggle').textContent = next === 'signup' ? 'Sign in instead' : 'Create account'; document.getElementById('authSwitchText').textContent = next === 'signup' ? 'Already registered?' : 'New here?'; document.getElementById('authError').classList.add('hidden'); };
  const signIn = async (email,password) => { const data = await request('/auth/v1/token?grant_type=password',{email,password}); save(data); profile = await getProfile(); emit(); };
  const signUp = async (email,password,name) => { const data = await request('/auth/v1/signup' + redirectQuery(),{email,password,data:{display_name:name}}); if (!data.access_token) throw new Error('Account created. Verify your email, then sign in.'); save(data); profile = await getProfile(); emit(); };
  const resendConfirmation = async email => { await request('/auth/v1/resend' + redirectQuery(), {type:'signup',email}); };
  const signOut = async () => { try { if (session?.access_token) await fetch(url + '/auth/v1/logout',{method:'POST',headers:{apikey:key,Authorization:'Bearer ' + session.access_token}}); } finally { save(null); profile=null; emit(); } };
  const initAuth = () => {
    setMode('signin');
    document.getElementById('authModeToggle').addEventListener('click', () => setMode(mode === 'signin' ? 'signup' : 'signin'));
    document.getElementById('signOutBtn').addEventListener('click', signOut);
    document.getElementById('authResend').addEventListener('click', async () => { const email=document.getElementById('authEmail').value.trim().toLowerCase(), error=document.getElementById('authError'), resend=document.getElementById('authResend'); resend.disabled=true; try { if (!email) throw new Error('Enter your account email first.'); await resendConfirmation(email); error.textContent='Verification email sent. Check your inbox and spam folder.'; error.classList.remove('hidden'); resend.classList.add('hidden'); } catch(err) { error.textContent=err.message; error.classList.remove('hidden'); } finally { resend.disabled=false; } });
    document.getElementById('authForm').addEventListener('submit', async e => { e.preventDefault(); const error=document.getElementById('authError'), resend=document.getElementById('authResend'), button=document.getElementById('authSubmit'); error.classList.add('hidden'); resend.classList.add('hidden'); button.disabled=true; try { const email=document.getElementById('authEmail').value.trim().toLowerCase(), password=document.getElementById('authPassword').value; if (mode==='signup') await signUp(email,password,document.getElementById('authName').value.trim()); else await signIn(email,password); } catch(err) { error.textContent=err.message; error.classList.remove('hidden'); if (/already registered|not confirmed|email not confirmed/i.test(err.message)) resend.classList.remove('hidden'); } finally { button.disabled=false; } });
    session=read(); (async()=>{ if(session?.access_token){ try { profile=await getProfile(); if(!profile) throw new Error('Profile missing'); } catch { save(null); profile=null; } } emit(); })();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAuth, { once: true });
  else initAuth();
  window.classmateAuth = { accessToken:()=>session?.access_token || null, isSignedIn:()=>Boolean(session?.access_token && session?.user), isAdmin:()=>profile?.role==='admin' };
})();