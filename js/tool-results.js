/* Shared result panel; temporary tool views preserve the default preference. */
(function(root){'use strict';
const panel=document.getElementById('liveResults'),toggle=document.getElementById('toggleResults');
const profiles=new Map();let active=null,defaultOpen=false;
function paint(open){panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));toggle.textContent=open?'結果を閉じる ▴':'結果を表示 ▾';profiles.get(active)?.button?.setAttribute('aria-pressed',String(open))}
function setOpen(open){if(active!==null)paint(!!open)}
function flip(){setOpen(panel.hidden)}
function register(kind,profile){profiles.set(kind,profile);profile.button?.addEventListener('click',()=>{if(active===kind)flip()})}
function leave(kind){if(active!==kind)return;profiles.get(active)?.button?.setAttribute('aria-pressed','false');active=null;paint(defaultOpen)}
function enter(kind){const profile=profiles.get(kind);if(!profile)return false;if(active!==null&&active!==kind)leave(active);active=kind;if(profile.autoOpen)paint(true);else paint(defaultOpen);return true}
function syncDefault(open){defaultOpen=!!open;if(active===null)paint(defaultOpen)}
toggle.addEventListener('click',event=>{if(active===null)return;event.preventDefault();event.stopImmediatePropagation();flip()},true);
root.TabulaToolResults=Object.freeze({register,enter,leave,setOpen,syncDefault});
})(globalThis);
