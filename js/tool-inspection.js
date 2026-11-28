/* Shared inspection and reference command routing. */
(function(root){'use strict';
const adapters=new Map();let context=()=> 'card';
function register(kind,adapter){adapters.set(kind,adapter)}
function setContext(resolve){context=resolve}
function run(command,...args){const action=adapters.get(context())?.[command];if(typeof action!=='function')return false;action(...args);return true}
root.TabulaToolInspection=Object.freeze({register,setContext,run});
})(globalThis);
