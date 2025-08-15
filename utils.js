// ===== utils.js (shared) =====

// UUID v4 generator
function generateUUID(){
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c=>{
    const r = Math.random()*16|0, v = c==='x'? r : (r&0x3|0x8);
    return v.toString(16);
  });
}

// Debounce
function debounce(fn, wait){
  let t; return (...args)=>{ clearTimeout(t); t = setTimeout(()=>fn.apply(this,args), wait); };
}

// Date helpers (dd/mm/yyyy)
function parseDateDMY(str){
  if(!str) return null;
  const [dd,mm,yyyy] = str.split('/').map(n=>parseInt(n,10));
  if(!dd||!mm||!yyyy) return null;
  return new Date(yyyy, mm-1, dd);
}
function formatDateDMY(date){
  if(!(date instanceof Date)) return '';
  const dd = String(date.getDate()).padStart(2,'0');
  const mm = String(date.getMonth()+1).padStart(2,'0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}
function toISODate(dmy){
  const d = parseDateDMY(dmy);
  if(!d) return '';
  const tzless = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  return tzless.toISOString().slice(0,10);
}
function fromISODate(iso){
  if(!iso) return '';
  const d = new Date(iso);
  return formatDateDMY(new Date(d.getFullYear(), d.getMonth(), d.getDate()));
}
function monthLabel(date){
  return date.toLocaleString(undefined, { month:'long', year:'numeric' });
}

// diff days inclusive
function diffDays(a,b){
  const A = Date.UTC(a.getFullYear(),a.getMonth(),a.getDate());
  const B = Date.UTC(b.getFullYear(),b.getMonth(),b.getDate());
  return Math.floor((B-A)/(1000*60*60*24));
}

function addDays(d, n){ const x = new Date(d); x.setDate(x.getDate()+n); return x; }

// Download page as image
function downloadPageAsImage(filename='download.png'){
  html2canvas(document.body, { scrollY: -window.scrollY }).then(canvas=>{
    canvas.toBlob(blob=>{
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      a.click();
      URL.revokeObjectURL(a.href);
    });
  });
}

// Build month span segments across a range (minDate, totalDays)
function buildMonthSegments(minDate, totalDays){
  const segments = [];
  let startIdx = 0;
  let startMonth = addDays(minDate, 0);
  for(let i=0; i<totalDays; i++){
    const d = addDays(minDate, i);
    if(i===0){ startMonth = d; }
    const next = addDays(minDate, i+1);
    const changed = next.getMonth() !== d.getMonth() || i===totalDays-1;
    if(changed){
      const endIdx = (i===totalDays-1) ? i : i;
      const len = endIdx - startIdx + 1;
      const label = monthLabel(startMonth);
      segments.push({ start:startIdx, len, label });
      startIdx = i+1;
      startMonth = next;
    }
  }
  return segments;
}

// Compute a CSS linear-gradient that splits a cell evenly by the given colors
function splitGradient(colors){
  if(!colors || colors.length===0) return 'transparent';
  if(colors.length===1) return colors[0];
  const step = 100 / colors.length;
  const stops = colors.map((c, i)=>{
    const a = (step*i).toFixed(2);
    const b = (step*(i+1)).toFixed(2);
    return `${c} ${a}%, ${c} ${b}%`;
  }).join(', ');
  return `linear-gradient(to right, ${stops})`;
}

// ===== Color helpers for overlap shades =====
function clamp01(v){ return Math.min(1, Math.max(0, v)); }
function hexToRgb(hex){
  const h = hex.replace('#','');
  const bigint = parseInt(h, 16);
  if(h.length===3){
    const r = (bigint>>8)&0xF; const g = (bigint>>4)&0xF; const b = bigint&0xF;
    return { r:r*17, g:g*17, b:b*17 };
  }
  return { r:(bigint>>16)&0xFF, g:(bigint>>8)&0xFF, b:bigint&0xFF };
}
function rgbToHex(r,g,b){
  return '#' + [r,g,b].map(v=>{
    const s = Math.round(v).toString(16).padStart(2,'0');
    return s;
  }).join('');
}
function rgbToHsl(r,g,b){
  r/=255; g/=255; b/=255;
  const max=Math.max(r,g,b), min=Math.min(r,g,b);
  let h,s,l=(max+min)/2;
  if(max===min){ h=s=0; }
  else{
    const d = max-min;
    s = l>0.5 ? d/(2-max-min) : d/(max+min);
    switch(max){
      case r: h=(g-b)/d + (g<b?6:0); break;
      case g: h=(b-r)/d + 2; break;
      case b: h=(r-g)/d + 4; break;
    }
    h/=6;
  }
  return {h,s,l};
}
function hslToRgb(h,s,l){
  let r,g,b;
  if(s===0){ r=g=b=l; }
  else{
    const hue2rgb=(p,q,t)=>{
      if(t<0) t+=1; if(t>1) t-=1;
      if(t<1/6) return p+(q-p)*6*t;
      if(t<1/2) return q;
      if(t<2/3) return p+(q-p)*(2/3 - t)*6;
      return p;
    };
    const q = l<.5 ? l*(1+s) : l+s-l*s;
    const p = 2*l - q;
    r = hue2rgb(p,q,h+1/3);
    g = hue2rgb(p,q,h);
    b = hue2rgb(p,q,h-1/3);
  }
  return { r:Math.round(r*255), g:Math.round(g*255), b:Math.round(b*255) };
}
function adjustColorVariant(baseHex, seed){
  // Deterministic slight hue & lightness shifts to distinguish overlaps
  const {r,g,b} = hexToRgb(baseHex);
  const hsl = rgbToHsl(r,g,b);
  // seed -> [-12, +12] deg hue, [-0.10, +0.10] lightness
  let sVal = 0;
  for(let i=0;i<seed.length;i++){ sVal = (sVal*31 + seed.charCodeAt(i)) >>> 0; }
  const hueShift = ((sVal % 25) - 12) / 360; // ±12 degrees
  const lightShift = (((sVal>>3) % 21) - 10) / 100; // ±0.10
  const satShift = (((sVal>>7) % 11) - 5) / 100;     // ±0.05
  let h = (hsl.h + hueShift);
  if(h<0) h+=1; if(h>1) h-=1;
  let s = clamp01(hsl.s + satShift);
  let l = clamp01(hsl.l + lightShift);
  const out = hslToRgb(h,s,l);
  return rgbToHex(out.r, out.g, out.b);
}
