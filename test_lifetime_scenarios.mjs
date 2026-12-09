import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const data=JSON.parse(readFileSync(new URL('./public/lifetime-scenarios/data.json',import.meta.url),'utf8'));
const code=readFileSync(new URL('./public/lifetime-scenarios/scenario.js',import.meta.url),'utf8');
const nodes={}, plots={}, handlers={};
const el=id=>nodes[id]??={id,value:'10',hidden:false,attrs:{},handlers:{},setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,v){this.handlers[k]=v;}};
const buttons=['baseline','stress','firmware'].map(key=>Object.assign(el(key),{dataset:{scenario:key}}));
const document={getElementById:el,querySelectorAll:()=>buttons,documentElement:{dataset:{theme:'light'}}};
const window={location:{search:'',href:'https://aaugment.io/lifetime-scenarios/'},history:{replaceState(_a,_b,url){window.location.href=String(url);}},addEventListener(k,v){handlers[k]=v;}};
const Plotly={async react(node,traces,layout){await new Promise(resolve=>setTimeout(resolve,1));plots[node.id]={traces,layout};}};
window.Plotly=Plotly;
runInNewContext(code,{document,window,Plotly,fetch:async()=>({ok:true,json:async()=>data}),URL,URLSearchParams,console});
const settle=()=>new Promise(resolve=>setTimeout(resolve,60));
await settle();
assert.equal(el('scenario-content').hidden,false);
assert.equal(el('chart-status').hidden,true);
for(const selected of ['stress','firmware','baseline']){
  buttons.find(b=>b.dataset.scenario===selected).handlers.click();
  await settle();
  assert.equal(el('scenario-name').textContent,data.scenarios[selected].name);
  assert.equal(buttons.find(b=>b.dataset.scenario===selected).attrs['aria-pressed'],'true');
  const availability=plots['availability-chart'].traces;
  assert.equal(availability.at(-2).name,'Power availability');
  assert.equal(availability.at(-1).name,'Full-pack energy availability');
  assert.deepEqual(Array.from(availability.at(-1).y),data.scenarios[selected].availability.map(p=>p.energy_available));
  assert.equal(availability.at(-1).y.length,1440);
  assert.equal(plots['cycling-chart'].traces[0].y.length,193);
  assert.ok(el('parameters-body').innerHTML.includes(data.scenarios[selected].metrics.charge_mw.toFixed(1)));
  assert.ok(window.location.href.includes(`scenario=${selected}`));
  for(const year of Array.from({length:25},(_,i)=>i+1)){
    el('forecast-year').handlers.input({target:{value:String(year)}});
    await settle();
    assert.equal(String(el('histogram-year').textContent),String(year));
    assert.deepEqual(Array.from(plots['histogram-chart'].traces.at(-1).y),data.scenarios[selected].forecast[year].histogram);
    const hist=plots['histogram-chart'], range=hist.layout.xaxis.range;
    assert.ok(range[1]-range[0]<50);
    for(const trace of hist.traces) trace.y.forEach((weight,i)=>{
      if(weight>0){
        assert.ok(trace.x[i]-data.bin_width/2 >= range[0]-1e-9);
        assert.ok(trace.x[i]+data.bin_width/2 <= range[1]+1e-9);
      }
    });
    assert.equal(plots['degradation-chart'].traces.at(-1).x[0],year);
    assert.equal(el('metric-capacity').textContent,`${data.scenarios[selected].forecast[year].median.toFixed(1)}%`);
  }
}
// Rapid interaction must settle on the final scenario and final year, never a stale plot.
buttons[1].handlers.click();buttons[2].handlers.click();
el('forecast-year').handlers.input({target:{value:'7'}});
el('forecast-year').handlers.input({target:{value:'23'}});
await settle();
assert.equal(el('scenario-name').textContent,'Better balancing');
assert.equal(plots['degradation-chart'].traces.at(-1).x[0],23);
assert.deepEqual(Array.from(plots['histogram-chart'].traces.at(-1).y),data.scenarios.firmware.forecast[23].histogram);
for(const theme of ['dark','light']){
  document.documentElement.dataset.theme=theme;await handlers['site-theme-change']();
  for(const plot of Object.values(plots)){
    assert.equal(plot.layout.paper_bgcolor,theme==='dark'?'#19211c':'#fff');
    assert.ok(plot.layout.font.size>=16);
  }
}
el('next-scenario').handlers.click();await settle();assert.equal(el('scenario-name').textContent,'Baseline operation');
// Missing CDN must leave an explicit visible failure instead of empty charts.
const failNodes={};
runInNewContext(code,{document:{getElementById:id=>failNodes[id]??={}},window:{},console});
assert.match(failNodes['chart-status'].textContent,/internet connection/);
console.log('Lifetime scenarios: scenario switching, cycling, parameters, all year endpoints, rapid updates, themes, and failure state passed.');
