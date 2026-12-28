import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { MessageCircle, Users, Settings, LogOut, Send, Plus, Search, Paperclip, ArrowLeft, ShieldCheck, Phone, Mail, Image, Smile, MoreVertical } from 'lucide-react';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

function Brand(){ return <div className="brand-mark"><MessageCircle size={22}/></div> }
function App(){
  const [session,setSession]=useState(null), [profile,setProfile]=useState(null);
  const [email,setEmail]=useState(''), [phone,setPhone]=useState(''), [password,setPassword]=useState(''), [fullName,setFullName]=useState('');
  const [mode,setMode]=useState('signup'), [loginMethod,setLoginMethod]=useState('email'), [notice,setNotice]=useState('');
  const [rooms,setRooms]=useState([]), [active,setActive]=useState(null), [messages,setMessages]=useState([]);
  const [draft,setDraft]=useState(''), [query,setQuery]=useState(''), [showNew,setShowNew]=useState(false), [newRoom,setNewRoom]=useState('');
  const bottom=useRef(null);

  useEffect(()=>{ if(!supabase)return; supabase.auth.getSession().then(({data})=>setSession(data.session)); const {data:{subscription}}=supabase.auth.onAuthStateChange((_e,s)=>setSession(s)); return ()=>subscription.unsubscribe(); },[]);
  useEffect(()=>{ if(session?.user) loadProfileAndRooms(); else {setProfile(null);setRooms([]);setActive(null);} },[session]);
  async function loadProfileAndRooms(){
    const u=session.user;
    const {data:p}=await supabase.from('profiles').select('*').eq('id',u.id).maybeSingle();
    setProfile(p);
    const {data:r,error}=await supabase.from('room_members').select('room_id, rooms(id,name,is_group,created_at)').eq('user_id',u.id);
    if(!error){ const list=(r||[]).map(x=>x.rooms).filter(Boolean); setRooms(list); if(list.length&&!active)setActive(list[0]); }
  }
  useEffect(()=>{ if(!active||!supabase)return; let live=true;
    async function load(){const {data}=await supabase.from('messages').select('id,room_id,sender_id,body,created_at,profiles(full_name)').eq('room_id',active.id).order('created_at',{ascending:true}).limit(100); if(live)setMessages(data||[]);}
    load(); const channel=supabase.channel('room-'+active.id).on('postgres_changes',{event:'INSERT',schema:'public',table:'messages',filter:'room_id=eq.'+active.id},async payload=>{
      const {data:p}=await supabase.from('profiles').select('full_name').eq('id',payload.new.sender_id).maybeSingle();
      if(live)setMessages(old=>[...old,{...payload.new,profiles:p}]);
    }).subscribe();
    return ()=>{live=false;supabase.removeChannel(channel)};
  },[active?.id]);
  useEffect(()=>bottom.current?.scrollIntoView({behavior:'smooth'}),[messages]);
  async function signUp(e){
    e.preventDefault(); setNotice('');
    if(!supabase){setNotice('Connect Supabase first. Follow SETUP.md in the project folder.');return;}
    if(!email.trim()&&!phone.trim()){setNotice('Enter an email address or phone number.');return;}
    const payload={password, options:{data:{full_name:fullName,phone:phone||null}}};
    const result=email.trim()?await supabase.auth.signUp({email:email.trim(),...payload}):await supabase.auth.signUp({phone:phone.trim(),...payload});
    if(result.error)setNotice(result.error.message); else setNotice('Account created. Check your email or SMS for the verification code/link, then sign in.');
  }
  async function signIn(e){
    e.preventDefault(); setNotice('');
    if(!supabase){setNotice('Connect Supabase first. Follow SETUP.md in the project folder.');return;}
    const result=loginMethod==='email'?await supabase.auth.signInWithPassword({email:email.trim(),password}):await supabase.auth.signInWithPassword({phone:phone.trim(),password});
    if(result.error)setNotice(result.error.message);
  }
  async function sendMessage(e){
    e.preventDefault(); if(!draft.trim()||!active)return;
    const body=draft.trim();setDraft('');
    const {error}=await supabase.from('messages').insert({room_id:active.id,sender_id:session.user.id,body});
    if(error)setNotice(error.message);
  }
  async function createRoom(e){
    e.preventDefault(); if(!newRoom.trim())return;
    const {data,error}=await supabase.rpc('create_chat_room',{room_name:newRoom.trim()});
    if(error){setNotice(error.message);return;}
    await loadProfileAndRooms();setShowNew(false);setNewRoom('');
    const {data:r}=await supabase.from('rooms').select('*').eq('id',data).single();if(r)setActive(r);
  }
  async function logout(){await supabase.auth.signOut();setSession(null);}
  const filtered=useMemo(()=>rooms.filter(r=>(r.name||'').toLowerCase().includes(query.toLowerCase())),[rooms,query]);

  if(!session) return <main className="auth-shell"><div className="auth-card"><div className="brand-row"><Brand/><div><h1>Spyro Chat</h1><p>Your circle. Your conversations.</p></div></div>
    <div className="welcome"><span className="eyebrow">PRIVATE FRIENDS CHAT</span><h2>{mode==='signup'?'Create your account':'Welcome back'}</h2><p>Register with your phone number or email address to join your friends.</p></div>
    <form onSubmit={mode==='signup'?signUp:signIn}>
      {mode==='signup'&&<label>Full name<input value={fullName} onChange={e=>setFullName(e.target.value)} placeholder="Your name" required/></label>}
      <div className="method-switch"><button type="button" className={loginMethod==='email'?'selected':''} onClick={()=>setLoginMethod('email')}><Mail size={15}/> Email</button><button type="button" className={loginMethod==='phone'?'selected':''} onClick={()=>setLoginMethod('phone')}><Phone size={15}/> Phone</button></div>
      {loginMethod==='email'?<label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>:<label>Phone number<input type="tel" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+234 800 000 0000"/></label>}
      <label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" minLength="8" required/></label>
      <button className="primary full" type="submit">{mode==='signup'?'Create account':'Sign in'}</button>
    </form>
    {notice&&<div className="notice">{notice}</div>}
    <p className="switch-copy">{mode==='signup'?'Already registered?':'New to Spyro Chat?'} <button onClick={()=>{setMode(mode==='signup'?'login':'signup');setNotice('')}}>{mode==='signup'?'Sign in':'Create account'}</button></p>
    <div className="secure-note"><ShieldCheck size={16}/> Accounts require verified email or phone. Your chats are private to their members.</div>
    {!supabase&&<div className="setup-warning">Demo preview: connect a Supabase project to activate registration and live chat.</div>}
  </div></main>;

  return <main className="app-shell"><aside className="sidebar"><div className="side-brand"><Brand/><div><b>Spyro Chat</b><small>Friends, connected</small></div></div>
    <div className="profile-chip"><div className="avatar">{(profile?.full_name||session.user.email||'S').slice(0,1).toUpperCase()}</div><div className="profile-name"><b>{profile?.full_name||'Your account'}</b><small>Online</small></div><button className="icon-btn" onClick={logout} title="Sign out"><LogOut size={17}/></button></div>
    <div className="section-title"><span>YOUR CHATS</span><button className="icon-btn" onClick={()=>setShowNew(true)} title="Create group"><Plus size={18}/></button></div>
    <div className="search"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search chats"/></div>
    <div className="room-list">{filtered.map(r=><button key={r.id} className={'room-item '+(active?.id===r.id?'active':'')} onClick={()=>setActive(r)}><div className="room-avatar">{r.is_group?<Users size={19}/>:<MessageCircle size={19}/>}</div><div><b>{r.name}</b><small>{r.is_group?'Group conversation':'Private conversation'}</small></div></button>)}
      {!filtered.length&&<div className="empty-rooms">No chats yet. Create a group to get started.</div>}</div>
    <div className="sidebar-bottom"><ShieldCheck size={16}/> Private space for your people</div>
  </aside>
  <section className="chat-area">{active?<><header className="chat-header"><div className="room-avatar"><Users size={19}/></div><div><b>{active.name}</b><small>{active.is_group?'Group chat':'Conversation'}</small></div><button className="icon-btn more"><MoreVertical/></button></header>
    <div className="messages">{messages.length?messages.map(m=><div key={m.id} className={'message-row '+(m.sender_id===session.user.id?'mine':'')}><div className="message"><div className="sender">{m.sender_id===session.user.id?'You':m.profiles?.full_name||'Friend'}</div><p>{m.body}</p><time>{new Date(m.created_at).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</time></div></div>):<div className="empty-chat"><div className="empty-icon"><MessageCircle size={27}/></div><h3>Start the conversation</h3><p>Say hello to your friends. Messages will appear here in real time.</p></div>}<div ref={bottom}/></div>
    <form className="composer" onSubmit={sendMessage}><button type="button" className="icon-btn attach" title="Attachments coming soon"><Paperclip size={19}/></button><input value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Write a message..." /><button className="send-btn" type="submit" disabled={!draft.trim()}><Send size={18}/></button></form>
  </>:<div className="empty-chat welcome-chat"><div className="empty-icon"><MessageCircle size={30}/></div><h2>Welcome to Spyro Chat</h2><p>Create a group or choose a conversation to start chatting.</p><button className="primary" onClick={()=>setShowNew(true)}><Plus size={17}/> Create a group</button></div>}</section>
  {showNew&&<div className="modal-backdrop"><form className="modal" onSubmit={createRoom}><button type="button" className="modal-close" onClick={()=>setShowNew(false)}>×</button><span className="eyebrow">NEW CONVERSATION</span><h2>Create a group</h2><p>Give your group a name. You can invite members after creating it.</p><label>Group name<input value={newRoom} onChange={e=>setNewRoom(e.target.value)} placeholder="e.g. Weekend Crew" required/></label><button className="primary full" type="submit">Create group</button></form></div>}
  {notice&&<div className="toast" onClick={()=>setNotice('')}>{notice}</div>}</main>;
}
export default App;