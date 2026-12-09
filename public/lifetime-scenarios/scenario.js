/* Presentation only. Canonical synthetic inputs are generated in mechanistic_cell/scenario_demo. */
(async function () {
  const el = id => document.getElementById(id);
  const status = el('chart-status');
  const config = { responsive: true, displayModeBar: false, scrollZoom: false };
  const keys = ['baseline', 'stress', 'firmware'];
  let source, selected = 'baseline', year = 10, revision = 0, rendering = false;
  function theme() {
    const dark = document.documentElement.dataset.theme === 'dark';
    return { energy: dark ? '#9bafbd' : '#60717b', green: dark ? '#80db86' : '#137c19', muted: dark ? '#b4c4b8' : '#536157', bg: dark ? '#19211c' : '#fff', grid: dark ? '#36453b' : '#e3e8e3', text: dark ? '#edf3ed' : '#202220', fill: dark ? 'rgba(128,219,134,.16)' : 'rgba(22,158,24,.12)' };
  }
  function layout(extra = {}) {
    const t = theme();
    return { paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { family: 'Arial, Helvetica, sans-serif', size: 16, color: t.muted }, margin: { l: 64, r: 32, t: 30, b: 52 }, showlegend: false, hovermode: 'x unified', ...extra };
  }
  function axis(title, extra = {}) { return { title: { text: title, font: { size: 16 } }, gridcolor: theme().grid, zeroline: false, automargin: true, fixedrange: true, ...extra }; }
  function line(name, x, y, dashed = false, extra = {}) {
    return { type: 'scatter', mode: 'lines', name, x, y, line: { color: dashed ? theme().muted : theme().green, width: dashed ? 1.8 : 2.8, dash: dashed ? 'dash' : 'solid' }, ...extra };
  }
  function text(id, value) { el(id).textContent = value; }
  function metrics(s, b) {
    const m = s.metrics, base = b.metrics, point = s.forecast[year];
    text('scenario-counter', `0${keys.indexOf(selected)+1} / 03`);
    text('scenario-name', s.name); text('scenario-story', s.description);
    document.querySelectorAll('[data-scenario]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.scenario === selected)));
    text('metric-availability', `${m.availability.toFixed(1)}%`);
    const delta = m.availability-base.availability;
    text('availability-delta', selected === 'baseline' ? 'Time-weighted available share' : `${delta >= 0 ? '+' : ''}${delta.toFixed(1)} pp versus baseline`);
    text('metric-cycles', m.efc_day.toFixed(2)); text('metric-stress', `${m.calendar_index.toFixed(2)}×`);
    text('metric-capacity', `${point.median.toFixed(1)}%`); text('metric-year-label', year);
    text('histogram-year', year); text('selected-year', year);
    text('forecast-range', `${point.p10.toFixed(0)}–${point.p90.toFixed(0)}% capacity retained`);
    el('forecast-year').setAttribute('aria-valuetext', `Year ${year}`);
    const rows = [
      ['Maximum charge power', 'charge_mw', v => `${v.toFixed(1)} MW`],
      ['Maximum discharge power', 'discharge_mw', v => `${v.toFixed(1)} MW`],
      ['Peak cell charge / discharge rate', null, (_, a) => `${a.charge_c.toFixed(2)} / ${a.discharge_c.toFixed(2)} C`],
      ['Equivalent full cycles / day', 'efc_day', v => v.toFixed(2)],
      ['SOC operating window', null, (_, a) => `${a.soc_min.toFixed(0)}–${a.soc_max.toFixed(0)}%`],
      ['Time above 80% SOC', 'high_soc_hours', v => `${v.toFixed(1)} h / 48 h`],
      ['Mean cell temperature', 'temperature', v => `${v.toFixed(1)} °C`],
      ['Calendar-aging stress index', 'calendar_index', v => `${v.toFixed(2)}×`],
    ];
    el('parameters-body').innerHTML = rows.map(([label, key, format]) => `<tr><th scope="row">${label}</th><td>${format(m[key], m)}</td><td>${format(base[key], base)}</td></tr>`).join('');
    const eventCards = [
      ['Pack service', 'Recurring across all six months', 'Individual packs leave service while the remaining site stays available.'],
      ['Pack faults', selected === 'stress' ? 'Recurring interruptions' : 'Month 2', selected === 'stress' ? 'More frequent faults reduce availability and concentrate duty.' : 'Fault isolation temporarily removes part of the site.'],
      ['Firmware rollout', 'Month 3', selected === 'firmware' ? 'A brief rollout outage precedes a sustained +5 percentage-point recovery.' : 'A brief rollout outage returns to the existing availability envelope.'],
      ['Full-site outage', 'Month 5 · 12 hours', 'A shared outage takes all packs out of service.'],
    ];
    el('event-ledger').innerHTML = eventCards.map(([title, date, detail]) => `<article><span>${date}</span><strong>${title}</strong><p>${detail}</p></article>`).join('');
    const effects = {
      baseline: 'Routine outages interrupt an otherwise stable site. Availability and cell capacity remain separate measures.',
      stress: 'Lower availability and more demanding duty occur together in this assumed scenario; neither universally implies the other.',
      firmware: 'Availability recovers 5 percentage points after the update. The improvement persists between later service and outage events.',
    };
    const implications = {
      baseline: 'The reference duty establishes a capacity trajectory and a range for comparing operating changes.',
      stress: 'The harder-duty assumption shifts capacity loss higher and widens the range, bringing potential capacity shortfalls forward.',
      firmware: 'Better balancing restores usable access immediately. Lower assumed cell stress then slows future loss; existing aging remains.',
    };
    text('availability-insight', effects[selected]); text('planning-insight', implications[selected]);
  }
  async function render() {
    const s = source.scenarios[selected], b = source.scenarios.baseline;
    const t = theme(), isBase = selected === 'baseline';
    metrics(s, b);
    const a = s.availability, ba = b.availability;
    const traces = isBase ? [] : [line('Baseline power', ba.map(p=>p.day), ba.map(p=>p.available), true, { hovertemplate: '%{y:.1f}% baseline<extra></extra>' })];
    traces.push(line('Power availability', a.map(p=>p.day), a.map(p=>p.available), false, { fill: 'tozeroy', fillcolor: t.fill, line: { color:t.green,width:2.4,shape:'hv' }, customdata: a.map(p=>p.event), hovertemplate: 'Day %{x:.1f}<br>%{y:.1f}% available<br>%{customdata}<extra></extra>' }));
    traces.push(line('Full-pack energy availability', a.map(p=>p.day), a.map(p=>p.energy_available), false, {line:{color:t.energy,width:1.7},customdata:a.map(p=>p.event),hovertemplate:'Day %{x:.1f}<br>%{y:.1f}% full-pack energy available<br>%{customdata}<extra></extra>'}));
    const annotations = selected === 'firmware' ? [{x:90,y:98,xref:'x',yref:'y',text:'+5 pp after update',showarrow:true,arrowhead:0,ax:85,ay:-10,font:{size:16,color:t.green},bgcolor:t.bg}] : [];
    await Plotly.react(el('availability-chart'), traces, layout({ xaxis:axis('',{range:[0,180],tickvals:[0,30,60,90,120,150,180],ticktext:['Start','M1','M2','M3','M4','M5','M6']}), yaxis:axis('Available capability (%)',{range:[0,105],ticksuffix:'%',dtick:25}), annotations, shapes:[{type:'line',x0:90,x1:90,y0:0,y1:1,yref:'paper',line:{color:t.muted,width:1,dash:'dot'}}] }), config);
    const c = s.cycling;
    await Plotly.react(el('cycling-chart'), [
      line('Site power',c.map(p=>p.hour),c.map(p=>p.power),false,{line:{color:t.green,width:2.5,shape:'hv'},fill:'tozeroy',fillcolor:t.fill,hovertemplate:'%{y:.1f} MW<extra>Site power</extra>'}),
      line('State of charge',c.map(p=>p.hour),c.map(p=>p.soc),true,{yaxis:'y2',hovertemplate:'%{y:.1f}% SOC<extra></extra>'}),
    ], layout({margin:{l:64,r:64,t:30,b:55},xaxis:axis('',{range:[0,48],tickvals:[0,12,24,36,48],ticktext:['Day 1','12:00','Day 2','12:00','End']}),yaxis:axis('Power (MW)',{range:[-40,40],zeroline:true,zerolinecolor:t.muted}),yaxis2:axis('SOC (%)',{overlaying:'y',side:'right',range:[0,100],showgrid:false,ticksuffix:'%'}),shapes:[{type:'line',x0:24,x1:24,y0:0,y1:1,yref:'paper',line:{color:t.muted,width:1,dash:'dot'}}]}),config);
    const histogram = [];
    if(!isBase) histogram.push({type:'bar',name:'Baseline',x:source.bin_centers,y:b.forecast[year].histogram,marker:{color:t.muted},opacity:.25,width:source.bin_width*.9,hovertemplate:'%{x:.2f}% loss (0.25 pp bin)<br>%{y:.1f}% assumed weight<extra>Baseline</extra>'});
    histogram.push({type:'bar',name:s.name,x:source.bin_centers,y:s.forecast[year].histogram,marker:{color:t.green},opacity:.75,width:source.bin_width*.86,hovertemplate:'%{x:.2f}% loss (0.25 pp bin)<br>%{y:.1f}% assumed weight<extra>Selected scenario</extra>'});
    const occupied = source.bin_centers.filter((_,i)=>histogram.some(trace=>trace.y[i]>0));
    const lower = Math.min(...occupied)-source.bin_width/2;
    const upper = Math.max(...occupied)+source.bin_width/2;
    const span = Math.max(8, upper-lower+2), center = (lower+upper)/2;
    const left = Math.max(0, Math.min(100-span, center-span/2));
    const histogramRange = [left, Math.min(100,left+span)];
    await Plotly.react(el('histogram-chart'),histogram,layout({margin:{l:64,r:32,t:20,b:65},barmode:'overlay',hovermode:'closest',xaxis:axis('Capacity lost (%)',{range:histogramRange,ticksuffix:'%',nticks:6}),yaxis:axis('Weight (%)',{rangemode:'tozero',ticksuffix:'%'})}),config);
    const f=s.forecast, x=f.map(p=>p.year), p=f[year];
    const curves=[line('P10',x,f.map(p=>p.p10),false,{line:{width:0},hoverinfo:'skip'}),line('P90',x,f.map(p=>p.p90),false,{line:{width:0},fill:'tonexty',fillcolor:t.fill,hoverinfo:'skip'})];
    if(!isBase) curves.push(line('Baseline median',x,b.forecast.map(p=>p.median),true,{hovertemplate:'%{y:.1f}% retained<extra>Baseline</extra>'}));
    curves.push(line('Selected median',x,f.map(p=>p.median),false,{hovertemplate:'Year %{x}<br>%{y:.1f}% retained<extra>Selected scenario</extra>'}));
    curves.push({type:'scatter',mode:'markers',name:'Selected year',x:[year],y:[p.median],marker:{size:10,color:t.green,line:{color:t.bg,width:2}},error_y:{type:'data',symmetric:false,array:[p.p90-p.median],arrayminus:[p.median-p.p10],color:t.green,thickness:2,width:9},hovertemplate:`Year ${year}<br>Median ${p.median.toFixed(1)}%<br>P10–P90: ${p.p10.toFixed(1)}–${p.p90.toFixed(1)}%<extra>Assumed distribution</extra>`});
    await Plotly.react(el('degradation-chart'),curves,layout({xaxis:axis('Service year',{range:[0,25],dtick:5}),yaxis:axis('Retained capacity (%)',{range:[25,102],ticksuffix:'%',dtick:25}),shapes:[{type:'line',x0:year,x1:year,y0:0,y1:1,yref:'paper',line:{color:t.muted,width:1,dash:'dot'}}]}),config);
  }
  // Serialize updates so fast clicks and slider moves always settle on the latest choice.
  async function schedule() {
    revision++;
    if(rendering) return;
    rendering=true;
    try {
      let completed;
      do { completed=revision; await render(); } while(completed!==revision);
      status.hidden=true;
    } catch(error) { status.hidden=false; status.textContent=`Charts unavailable. ${error.message} Reload to retry.`; }
    finally { rendering=false; }
  }
  try {
    if(!window.Plotly) throw new Error('The chart library needs an internet connection.');
    const response=await fetch('/lifetime-scenarios/data.json');
    if(!response.ok) throw new Error('Scenario data could not be loaded.');
    source=await response.json();
    if(source.schema!=='illustrative-site-scenarios/v1' || !keys.every(k=>source.scenarios[k]?.forecast.length===26)) throw new Error('Scenario data is incompatible.');
    const requested=new URLSearchParams(window.location.search).get('scenario');
    if(keys.includes(requested)) selected=requested;
    function choose(key) { selected=key; const url=new URL(window.location.href); url.searchParams.set('scenario',key); window.history.replaceState(null,'',url); schedule(); }
    document.querySelectorAll('[data-scenario]').forEach(button=>button.addEventListener('click',()=>choose(button.dataset.scenario)));
    el('next-scenario').addEventListener('click',()=>choose(keys[(keys.indexOf(selected)+1)%keys.length]));
    el('forecast-year').addEventListener('input',event=>{year=Math.max(1,Math.min(25,Number(event.target.value)));schedule();});
    window.addEventListener('site-theme-change',schedule);
    el('scenario-content').hidden=false;
    await schedule();
  } catch(error) { status.textContent=`Charts unavailable. ${error.message} Reload to retry.`; }
})();
