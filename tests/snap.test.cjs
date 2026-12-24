const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const root=require('node:path').join(__dirname,'..');
const read=name=>fs.readFileSync(require('node:path').join(root,name),'utf8');
const html=read('index.html');
const nop=()=>{}, elements={};
function el(id){
 const listeners={};
 return {id,value:'',checked:false,hidden:html.match(new RegExp('id="'+id+'"[^>]*>'))?.[0].includes('hidden')||false,
 style:{setProperty:nop,removeProperty:nop},innerHTML:'',textContent:'',dataset:{},
 addEventListener(k,fn){(listeners[k]??=[]).push(fn)},click(){this.fire('click')},fire(k,target=this){const e={target,preventDefault:nop};for(const fn of listeners[k]||[])fn(e);this['on'+k]?.(e)},
 options:['0','0.08','0.10','0.33','0.22'].map(value=>({value})),
 classList:{toggle:nop,remove:nop,contains:()=>false,add:nop},closest(){return this},querySelector(){return this},
 querySelectorAll(){return []},matches(){return false},setAttribute(k,v){this[k]=v},getAttribute(k){return this[k]},hasAttribute(){return false},removeAttribute:nop,focus:nop,scrollIntoView:nop};
}
for(const [,id] of html.matchAll(/\bid="([^"]+)"/g))elements[id]=el(id);
const doc={getElementById:id=>elements[id],documentElement:el('root'),body:el('body'),addEventListener:nop,querySelector:()=>el('meta'),querySelectorAll:()=>[]};
const storage=new Map();
const ctx={window:null,assert,console,document:doc,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},history:{replaceState:nop},navigator:{},location:{hash:'',pathname:'/test',origin:'https://example.test',protocol:'https:'},matchMedia:()=>({matches:false,addEventListener:nop}),addEventListener:nop,confirm:()=>true,alert:nop,requestAnimationFrame:f=>f(),clearTimeout,setTimeout,URL,Blob,Response,TextEncoder,TextDecoder,btoa,atob,CompressionStream,DecompressionStream};
ctx.window=ctx;
vm.createContext(ctx);
vm.runInContext(read('food-data.js')+'\n'+read('app.js'),ctx);
vm.runInContext('let seed=741; Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)',ctx);
setImmediate(()=>{
 vm.runInContext(`state.profile.age=35;state.profile.blank=[];const menu=snapMenu();assert.equal(menu.days.length,7);
 assert.equal('profile' in menu,false);assert.ok(menu.days[0][0].items[0].grams>0);
 assert.ok(menu.days[0][0].items[0].per100g.calories>0);`,ctx);
});
