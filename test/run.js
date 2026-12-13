global.window = global; global.IntersectionObserver = class{};
require('../src/sim.js');
const progs = JSON.parse(require('fs').readFileSync(process.argv[2],'utf8'));
(async()=>{
 for (const p of progs) {
  const out=[]; let state;
  const rt = new Sim.Runtime(p.board, {print:(s,c)=>out.push((c?'['+c+'] ':'')+s), pinChanged:(pin,v)=>out.push(`pin${pin}=${+v.toFixed(2)}`), errorLine:()=>{}, state:(s)=>state=s});
  if (p.press) setTimeout(()=>rt.physicalButton(true), p.press);
  if (p.release) setTimeout(()=>rt.physicalButton(false), p.release);
  const run = rt.run(p.code);
  setTimeout(()=>rt.stop(), p.stopAfter||1500);
  await run; await new Promise(r=>setTimeout(r,(p.stopAfter||1500)+150));
  console.log('=== '+p.name+' ['+state+']'); console.log(out.slice(0,14).join(' | '));
 }
})();
