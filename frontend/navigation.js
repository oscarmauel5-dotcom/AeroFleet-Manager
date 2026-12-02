import React from 'react';
import {createRoot} from 'react-dom/client';
import {HashRouter, NavLink, useLocation, Redirect} from 'react-router-dom';
/* React 18 + React Router: navegación y nuevas vistas; conserva el módulo CRUD original. */
(() => {
 const h = React.createElement;
 const dashboard = document.getElementById('dashboard');
 const root = document.getElementById('react-navigation');
 const panels = Array.from(dashboard.children).filter(x=>x!==root);
 const group = p => p.querySelector('#aircraft,#fleet') ? 'fleet' : p.querySelector('#history') ? 'history' : 'home';
 const groups = panels.map(p=>[p,group(p)]);
 function Weather(){
  const [code,setCode]=React.useState('MMCN'), [data,setData]=React.useState(null), [error,setError]=React.useState(''), [busy,setBusy]=React.useState(false);
  async function submit(e){e.preventDefault();setBusy(true);setError('');setData(null);try{setData(await api('/weather/'+encodeURIComponent(code.trim().toUpperCase())));}catch(e){setError(e.message);}finally{setBusy(false);}}
  return h('section',{className:'panel'},h('h2',null,'Meteorología aeronáutica'),h('p',null,'Fuente: NOAA Aviation Weather Center. Consulta informativa, no apta para decisiones operacionales.'),h('form',{onSubmit:submit},h('label',null,'Código ICAO',h('input',{value:code,onChange:e=>setCode(e.target.value.toUpperCase()),maxLength:4,pattern:'[A-Z]{4}',required:true})),h('button',{disabled:busy},busy?'Consultando…':'Consultar METAR')),h('p',{role:'status'},error),data&&h('div',null,h('h3',null,data.icao),h('p',null,data.raw),h('p',null,'Temperatura: '+(data.temperature??'N/D')+' °C · Viento: '+(data.wind??'N/D')+' kt · Dirección: '+(data.direction??'N/D')+' · Categoría: '+(data.category??'N/D')),h('p',null,'Reporte: '+(data.observed??'N/D'))));
 }
 function Admin(){
  const [users,setUsers]=React.useState([]),[error,setError]=React.useState('');
  async function refresh(){try{setUsers(await api('/admin/users'));setError('');}catch(e){setError(e.message);}}
  React.useEffect(()=>{refresh();},[]);
  async function change(u){try{await api('/admin/users/'+u._id,'PATCH',{disabled:!u.disabled});await refresh();}catch(e){setError(e.message);}}
  return h('section',{className:'panel'},h('h2',null,'Administración de cuentas'),h('p',{role:'status'},error),h('button',{onClick:refresh},'Actualizar'),...users.map(u=>h('article',{key:u._id,className:'account-row'},h('strong',null,u.name||u.email),h('p',null,u.email+' · '+u.role+' · '+(u.disabled?'Bloqueado':'Activo')),u.role!=='admin'&&h('button',{onClick:()=>change(u)},u.disabled?'Reactivar':'Bloquear'))));
 }
 function Navigation(){
  const [session,setSession]=React.useState(()=>({token,role:profile.role}));
  React.useEffect(()=>{const sync=()=>setSession({token,role:profile.role});window.addEventListener('aero-session',sync);sync();return()=>window.removeEventListener('aero-session',sync);},[]);
  const loc=useLocation(); const view=loc.pathname.slice(1)||'home';
  React.useLayoutEffect(()=>{for(const [p,g] of groups) p.classList.toggle('route-hidden',g!==view);},[view,session.token]);
  if(!session.token)return null;
  const routes=[['home','Inicio'],['fleet','Flota'],['history','Historial'],['weather','Meteorología']];if(session.role==='admin')routes.push(['admin','Administración']);
  if(!routes.some(([r])=>r===view))return h(Redirect,{to:'/home'});
  return h(React.Fragment,null,h('nav',{className:'route-nav','aria-label':'Navegación principal'},...routes.map(([r,label])=>h(NavLink,{key:r,to:'/'+r,activeClassName:'selected'},label))),view==='weather'&&h(Weather,{key:session.token}),view==='admin'&&session.role==='admin'&&h(Admin,{key:session.token}));
 }
 createRoot(root).render(h(HashRouter,null,h(Navigation)));
})();
