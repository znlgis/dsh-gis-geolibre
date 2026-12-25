const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/duckdb-processing-DcHmnan1.js","assets/duckdb-processing-DCnMTxCt.js","assets/duckdb-geometry-CgQUom6T.js","assets/geometry-wkb-C__fTHR_.js","assets/preload-helper-DCCMlpyX.js"])))=>i.map(i=>d[i]);
import{r as Wt}from"./antimeridian-CMpjP3Rx.js";import{l as z,n as Ht,p as Yt}from"./vector-dataset-store-Bh7rC0C7.js";import{V as qt,cn as ye,g as Xt,y as Jt}from"./project-De8IjVAH.js";import{I as Kt,R as Zt,i as k,nt as Qt,tt as er}from"./store-DOYvlP9p.js";import{E as tr,M as rr,N as nr,Ni as or,Qi as be,Qt as ir,Yt as ar,fn as sr,j as lr,k as cr,mi as dr,nn as ur,ns as pr}from"./src-DkhfjecW.js";import"./geo-editor-state-D7euMgMX.js";import{M as fr,t as ve}from"./maplibre-raster-QmCubh4G.js";import{en as mr,nn as we,tn as gr}from"./src-BKlyaAGH.js";import{t as hr}from"./binary-output-CVM0TAsG.js";import{t as xe}from"./processing-history-DG-0xNps.js";import{r as Se}from"./whitebox-param-kind-BMOASKbX.js";import{n as yr,t as br}from"./whitebox-layer-inputs-2sjGURmD.js";import{ht as vr,mt as wr,s as j}from"./usePlugins-CJEDA9k2.js";import{t as xr}from"./model-tool-catalog-J_P6W3NA.js";import{t as Le}from"./mapbox-style-export-DYALCu7W.js";import{t as Ee}from"./layer-groups-Ck3fLNz_.js";import{o as ke}from"./label-number-format-NE2Oh4ML.js";import{Rt as Sr,Vt as Lr}from"./headless-CtOuDcqJ.js";import{n as Er,t as kr}from"./visibility-Cz1fhLJq.js";import{i as Cr,o as ee,r as Ce}from"./credentials-C51kAMMP.js";import{n as Mr}from"./map-capture-Fyvliw1V.js";import{c as w}from"./style-a9OJz1SU.js";import{A as Me,C as Tr,E as Ir,F as Te,H as Ar,I as Pr,L as Rr,N as Nr,O as zr,P as Ie,T as Ae,V as Fr,W as Pe,b as Re,c as Or,d as _r,f as te,g as $r,h as jr,i as Br,j as Vr,k as Ne,n as ze,o as Gr,q as Dr,r as Ur,t as Wr}from"./vector-color-NTdQcMmj.js";import{_ as Hr,a as Yr,c as qr,f as Xr,g as Fe,l as Jr,o as Kr,p as Zr,u as Oe}from"./popup-Dt99ekas.js";import{T as Qr}from"./sidecar-client-BAOCr730.js";import{u as _e}from"./xyz-url-z1IJIfnS.js";import{t as en}from"./colormap-colors-BUA0RhTd.js";import{a as U}from"./i18n-BaHns-94.js";import{i as tn}from"./diagram-DF8FtGuk.js";import{r as rn}from"./layer-filters-BDf6vwl-.js";import{n as nn}from"./derived-geometry-CN7Ekr5c.js";import{n as on,t as $e}from"./csv-CNyXUx9B.js";import{u as an}from"./maplibre-vector-7kJbtxUX.js";import{t as sn}from"./preload-helper-DCCMlpyX.js";var je={"stevens-pink-blue":[["#e8e8e8","#ace4e4","#5ac8c8"],["#dfb0d6","#a5add3","#5698b9"],["#be64ac","#8c62aa","#3b4994"]],"joshua-purple-teal":[["#f3f3f3","#b4d3e1","#509dc2"],["#f3e6b3","#b3b3b3","#376387"],["#f3b300","#b36600","#000000"]],"brown-blue":[["#e8e8e8","#b5c0da","#6c83b5"],["#b8d6be","#90b2b3","#567994"],["#73ae80","#5a9178","#2a5a5b"]],"viridian-gold":[["#f2f2f2","#c8e0c5","#4c9b6b"],["#f0d599","#b3b689","#3b7660"],["#e09f3e","#9e6b2e","#264653"]]},ln=[["#e8e8e8","#c8e4e6","#87c9d2","#3ca2b8"],["#e3c4dc","#bcc0d8","#7da3c4","#367ca9"],["#d28bc4","#a985be","#6d6da8","#2f538f"],["#ad4e9f","#8a4696","#583482","#242264"]];function F(e){if(typeof e=="number")return Number.isFinite(e)?e:null;if(e==null||typeof e=="boolean")return null;if(typeof e=="string"){if(e.trim()==="")return null;const t=Number(e);return Number.isFinite(t)?t:null}return null}function Be(e,t,r){if(e.length===0)return Array.from({length:t-1},(s,l)=>(l+1)/t);const n=[...e].sort((s,l)=>s-l),i=n[0],o=n[n.length-1];if(i===o)return Array.from({length:t-1},()=>i);const a=[];if(r==="equal-interval"){const s=(o-i)/t;for(let l=1;l<t;l++)a.push(i+s*l);return a}for(let s=1;s<t;s++){const l=s/t*(n.length-1),d=Math.floor(l),u=Math.min(n.length-1,Math.ceil(l)),p=l-d;a.push(n[d]+(n[u]-n[d])*p)}return a}function Ve(e,t){for(let r=0;r<t.length;r++)if(e<=t[r])return r;return t.length}function cn(e,t){const r=t.gridSize??3,n=t.method??"quantile",i=t.missingColor??"#cbd5e1",o=r===4?ln:je[t.palette??"stevens-pink-blue"],a=[],s=[];for(const x of e){const E=F(x.properties?.[t.xField]),C=F(x.properties?.[t.yField]);E!==null&&a.push(E),C!==null&&s.push(C)}const l=Be(a,r,n),d=Be(s,r,n),u=e.map((x,E)=>{const C=F(x.properties?.[t.xField]),M=F(x.properties?.[t.yField]);if(C===null||M===null)return{index:E,row:-1,col:-1,color:i,valid:!1};const L=Ve(C,l),S=Ve(M,d);return{index:E,row:S,col:L,color:o[S][L],valid:!0}}),p=["get",t.xField],m=["get",t.yField],g=x=>["any",...["0","1","2","3","4","5","6","7","8","9"].map(E=>["in",E,x])],y=["any",["all",["==",["typeof",p],"number"],["==",["-",p,p],0]],["all",["==",["typeof",p],"string"],g(p),["==",["to-number",p,0],["to-number",p,1]],["==",["-",["to-number",p,0],["to-number",p,0]],0]]],f=["any",["all",["==",["typeof",m],"number"],["==",["-",m,m],0]],["all",["==",["typeof",m],"string"],g(m),["==",["to-number",m,0],["to-number",m,1]],["==",["-",["to-number",m,0],["to-number",m,0]],0]]],c=["to-number",p,0],h=["to-number",m,0],b=["all",["has",t.xField],["has",t.yField],y,f],v=["case"];for(let x=0;x<r;x++)for(let E=0;E<r;E++){const C=[b];E>0&&C.push([">",c,l[E-1]]),E<r-1&&C.push(["<=",c,l[E]]),x>0&&C.push([">",h,d[x-1]]),x<r-1&&C.push(["<=",h,d[x]]),v.push(["all",...C],o[x][E])}return v.push(i),{gridSize:r,xBreaks:l,yBreaks:d,matrix:o,features:u,colorExpression:v}}function re(e){return e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function Ge(e,t){const r=e.length,n=Math.max(12,Math.min(64,t?.cellSize??24)),i=26,o=r*n,a=o+i+12,s=o+i+12,l=[];for(let p=0;p<r;p++)for(let m=0;m<r;m++){const g=8+(r-1-p)*n,y=i+m*n,f=re(e[p][m]);l.push(`<rect x="${y}" y="${g}" width="${n}" height="${n}" fill="${f}" stroke="#ffffff" stroke-width="0.75" />`)}const d=re(t?.xLabel??"X ->"),u=re(t?.yLabel??"Y ->");return[`<svg xmlns="http://www.w3.org/2000/svg" width="${a}" height="${s}" viewBox="0 0 ${a} ${s}" role="img" aria-label="Bivariate legend">`,...l,`<text x="${i+o/2}" y="${8+o+16}" text-anchor="middle" font-size="10" font-family="sans-serif" fill="currentColor">${d}</text>`,`<text x="12" y="${8+o/2}" text-anchor="middle" font-size="10" font-family="sans-serif" fill="currentColor" transform="rotate(-90 12 ${8+o/2})">${u}</text>`,"</svg>"].join("")}function dn(e,t,r,n){const i=Math.max(0,Math.min(1,n?.minOpacity??.12)),o=Math.max(i,Math.min(1,n?.maxOpacity??.95)),a=Math.max(0,Math.min(1,n?.missingOpacity??.08));let s=1/0,l=-1/0;for(const u of e){const p=F(u.properties?.[r]);p!==null&&(p<s&&(s=p),p>l&&(l=p))}(!Number.isFinite(s)||!Number.isFinite(l))&&(s=0,l=1);const d=l-s;return e.map((u,p)=>{const m=F(u.properties?.[t]),g=F(u.properties?.[r]);if(g===null)return{index:p,value:m,alphaWeight:null,opacity:a};const y=d>0?Math.max(0,Math.min(1,(g-s)/d)):1;return{index:p,value:m,alphaWeight:g,opacity:i+(o-i)*y}})}function un(e,t,r){return r.map((n,i)=>{const o=`${e}__stack_${i}_${n.kind}`;switch(n.kind){case"glow":return{id:o,source:t,type:"line",paint:{"line-color":n.color,"line-width":n.width,"line-blur":n.blur,"line-opacity":n.opacity??.45}};case"casing":return{id:o,source:t,type:"line",paint:{"line-color":n.color,"line-width":n.width,"line-opacity":n.opacity??1}};case"stroke":return{id:o,source:t,type:"line",paint:{"line-color":n.color,"line-width":n.width,"line-opacity":n.opacity??1,...n.dasharray&&n.dasharray.length>0?{"line-dasharray":[...n.dasharray]}:{}}};case"fill":return{id:o,source:t,type:"fill",paint:{"fill-color":n.color,"fill-opacity":n.opacity??.85}};case"hatch":return{id:o,source:t,type:"fill",paint:{"fill-pattern":n.patternId,"fill-opacity":n.opacity??.65}}}})}function pn(e,t){const r=Math.max(4,Math.min(64,Math.round(t?.segments??24))),n=t?.curvature??.25,i=t?.minWidth??1,o=Math.max(i,t?.maxWidth??8);let a=1/0,s=-1/0;for(const u of e)Number.isFinite(u.weight)&&(u.weight<a&&(a=u.weight),u.weight>s&&(s=u.weight));(!Number.isFinite(a)||!Number.isFinite(s))&&(a=0,s=1);const l=s-a,d=[];for(let u=0;u<e.length;u++){const p=e[u],[m,g]=p.origin,[y,f]=p.destination;if(!Number.isFinite(m)||!Number.isFinite(g)||!Number.isFinite(y)||!Number.isFinite(f))continue;const c=y-m,h=f-g,b=(m+y)/2,v=(g+f)/2,x=b-h*n,E=Math.max(-90,Math.min(90,v+c*n)),C=[];for(let S=0;S<=r;S++){if(S===0){C.push([m,g]);continue}if(S===r){C.push([y,f]);continue}const T=S/r,A=1-T,R=A*A*m+2*A*T*x+T*T*y,$=Math.max(-90,Math.min(90,A*A*g+2*A*T*E+T*T*f));C.push([R,$])}const M=Number.isFinite(p.weight)&&l>0?Math.max(0,Math.min(1,(p.weight-a)/l)):.5,L=i+(o-i)*M;d.push({type:"Feature",id:p.id??`flow-${u}`,geometry:{type:"LineString",coordinates:C},properties:{...p.properties??{},weight:p.weight,strokeWidth:L}})}return{type:"FeatureCollection",features:d}}function fn(e){return e.map(t=>t.geojson&&qt(t.geojson)?{...t,geojson:{...t.geojson}}:t)}async function De(e,t){const r=new Map(t),n=t?e.filter(i=>!t.has(i.id)):e;if(n.length>0)for(const[i,o]of await an(n))r.set(i,o);return vr(e,r)}async function Ue(e){return fn(await De(e))}var mn=new Set(["geojson","flatgeobuf","geoparquet","vector-tiles","pmtiles","duckdb-query","deckgl-viz"]),We=new Set(["lidar","gaussian-splat","3d-tiles","video","image"]),W="#94a3b8",He=6,gn={centroid:"Centroids","bounding-box":"Bounding boxes","convex-hull":"Convex hulls",buffer:"Buffers"};function hn(e,t={}){const r=[];for(const n of[...e].reverse()){if(!n.visible)continue;const i=Ye(n,t);i.length!==0&&r.push({id:n.id,name:n.name,swatches:i})}return r}function Ye(e,t={}){if(We.has(e.type))return[];if(Xe(e)){const r=qe(e,t),n=d=>{if(!r)return d;const u=d.map(m=>m.label===void 0?{...m,label:e.name}:m),p=r.swatches.map(m=>({...m,label:r.fieldLabel?`${r.label} (${r.fieldLabel}): ${m.label??""}`:r.label}));return[...u,...p]},i=w(e.style,"vectorStyleMode"),o=w(e.style,"vectorStyleStops"),a=et(e),s=kn(e)?Re(e.style):null,l=s&&rt(e)!=="line"?H(e.style)?.marker??void 0:void 0;if((i==="graduated"||i==="categorized")&&Array.isArray(o)&&o.length>0){const d=i==="categorized"?o.slice(0,100).map((g,y)=>y):ot(o.map((g,y)=>y),Math.min(o.length,He)),u=d.map(g=>o[g]),p=tt(En(u,i),d),m=w(e.style,"vectorStyleProperty");return s&&i==="graduated"&&s.property===m?n([...Cn(p,u,s,l),...a]):n([...p,...s?ie(s,nt(p,e.style),l):[],...a])}if(i==="rule-based"){const d=Ln(e);if(d.length>0)return n([...d,...s?ie(s,nt(d,e.style),l):[],...a])}return n(s?[...ie(s,w(e.style,"fillColor")||W,l),...a]:[H(e.style)??{color:w(e.style,"fillColor")},...a])}return[{color:W}]}function qe(e,t={}){const r=w(e.style,"geometryGenerator"),n=Array.isArray(e.timeFilter)&&e.timeFilter.length>0||Array.isArray(e.embedFilter)&&e.embedFilter.length>0||rn(e)!==null||Tr(e.style)!==null,i=Array.isArray(e.metadata.nativeLayerIds)&&e.metadata.nativeLayerIds.length>0,o=e.metadata.sourceKind==="maplibre-gl-vector"&&typeof e.metadata.customLayerType=="string";if(r==="none"||e.type!=="geojson"||!e.geojson||e.metadata.externalDeckLayer===!0||i||o||e.style.extrusionEnabled||n)return null;const a=nn(e.geojson,r,w(e.style,"geometryGeneratorBufferDistance"),w(e.style,"geometryGeneratorBufferProperty"));if(!a||a.features.length===0)return null;const s=t.labels?.[r]??gn[r],l=w(e.style,"geometryGeneratorFillColor")||W;if(r!=="centroid")return{label:s,shape:"square",swatches:[{color:l,label:s}]};const d=Or(e.style);if(!d)return{label:s,shape:"circle",swatches:[{color:l,label:s,size:Math.max(1,w(e.style,"geometryGeneratorCircleRadius"))}]};const u=t.formatValue??Y;return{label:s,shape:"circle",fieldLabel:d.property,swatches:[0,.5,1].map(p=>({color:l,label:u(B(d.minValue,d.maxValue,p)),size:B(d.minRadius,d.maxRadius,p)}))}}function Xe(e){return mn.has(e.type)||e.type==="mbtiles"&&e.metadata.tileType!=="raster"&&e.source.type!=="raster"}function H(e){if(w(e,"markerEnabled")!==!0||w(e,"pointRenderer")!=="single")return null;const t=w(e,"markerShape"),r=Pe(w(e,"markerColor"))??"#3b82f6";if(t==="custom"){const n=w(e,"markerSvg").trim();return n?{color:r,marker:{shape:t,color:r,svg:n}}:null}return{color:r,marker:{shape:t,color:r}}}function Je(e,t){return`${e}::${t}`}function yn(e,t){return`${e}::p:${t}`}function Ke(e,t,r){const n=t.label??"";return t.panelRowIndex===void 0||r.customEntries?.[e]?n:ne(r.overrides[yn(e,t.panelRowIndex)]?.label,n)}function ne(e,t){const r=e?.trim();return r||t}function oe(e){return e!==void 0&&e.trim()!==""}function Ze(e,t){if(t.length===0)return e;const r=new Map(e.map(o=>[o.id,o])),n=new Set,i=[];for(const o of t){const a=r.get(o);a&&!n.has(o)&&(i.push(a),n.add(o))}for(const o of e)n.has(o.id)||i.push(o);return i}function bn(e,t){const r=Ze(e,t.order),n=[];for(const i of r){const o=t.overrides[i.id];if(o?.hidden)continue;const a=ne(o?.label,i.name);if(i.swatches.length<=1){n.push({id:i.id,name:a,swatches:i.swatches});continue}const s=[];i.swatches.forEach((l,d)=>{const u=t.overrides[Je(i.id,d)];if(u?.hidden)return;const p=Ke(i.id,l,t);s.push({color:l.color,label:oe(u?.label)?ne(u?.label,p):l.label===void 0&&p===""?void 0:p,marker:l.marker,size:l.size})}),s.length!==0&&n.push({id:i.id,name:a,swatches:s})}return n}function Qe(e,t,r){const n={...e.overrides};return r.label===void 0&&!r.hidden?delete n[t]:n[t]=r,{...e,overrides:n}}function vn(e,t,r,n){const i=e.overrides[t]??{},o=r.trim(),a=o===""||o===n.trim()?void 0:r;return Qe(e,t,{...i,label:a})}function wn(e,t){const r=e.overrides[t]??{},n=!r.hidden;return Qe(e,t,{label:r.label,hidden:n?!0:void 0})}function xn(e,t,r,n){const i=[...t],o=i.indexOf(r);if(o<0)return e;const a=n==="up"?o-1:o+1;return a<0||a>=i.length?e:([i[o],i[a]]=[i[a],i[o]],{...e,order:i})}function Sn(e,t){const r=Ze(e,t.order),n=[];for(const i of r){const o=t.overrides[i.id],a=i.swatches.length<=1;n.push({key:i.id,layerId:i.id,kind:"entry",color:a?i.swatches[0]?.color:void 0,marker:a?i.swatches[0]?.marker:void 0,defaultLabel:i.name,label:oe(o?.label)?o?.label:i.name,hidden:!!o?.hidden,reorderable:!0}),!a&&i.swatches.forEach((s,l)=>{const d=Je(i.id,l),u=t.overrides[d],p=Ke(i.id,s,t);n.push({key:d,layerId:i.id,kind:"class",color:s.color,marker:s.marker,defaultLabel:p,label:oe(u?.label)?u?.label:p,hidden:!!u?.hidden,reorderable:!1})})}return n}function et(e){return!e.geojson||e.type==="deckgl-viz"||e.metadata.externalDeckLayer===!0||w(e.style,"diagramType")==="none"||tn(e.geojson,e.style)?[]:w(e.style,"diagramFields").filter(t=>t.property!=="").map(t=>({color:t.color,label:t.property}))}function Ln(e){const{rules:t,elseRule:r}=ze(e.style),n=ot(t.map((o,a)=>a),Math.min(t.length,He)),i=tt(n.map(o=>({color:t[o].color,label:t[o].label||JSON.stringify(t[o].filter)})),n);return r&&te(r.color)&&i.push({color:r.color,label:r.label||"Other",panelRowIndex:Math.min(t.length,100)}),i}function tt(e,t){return e.map((r,n)=>{const i=t[n];return i!==void 0&&i<100?{...r,panelRowIndex:i}:r})}function En(e,t){return e.map(r=>({color:r.color,label:r.label?.trim()||(t==="graduated"?`≥ ${Y(r.value)}`:Y(r.value))}))}function rt(e){const t=typeof e.metadata?.geometryType=="string"?e.metadata.geometryType:null;if(t==="point"||t==="line"||t==="polygon")return t;const r=e.geojson?.features;if(!r||r.length===0)return null;for(const n of r.slice(0,200)){const i=n.geometry?.type??"";if(i==="Point"||i==="MultiPoint")return"point";if(i==="LineString"||i==="MultiLineString")return"line";if(i==="Polygon"||i==="MultiPolygon")return"polygon"}return null}function kn(e){return rt(e)!=="polygon"}function B(e,t,r){return e+(t-e)*r}function ie(e,t,r){return[0,.5,1].map(n=>({color:t,label:Y(B(e.minValue,e.maxValue,n)),size:B(e.minRadius,e.maxRadius,n),...r?{marker:r}:{}}))}function Cn(e,t,r,n){return e.map((i,o)=>{const a=Number(t[o]?.value),s=Number(t[o+1]?.value),l=Number.isFinite(s)?(a+s)/2:a;if(!Number.isFinite(l))return i;const d=(l-r.minValue)/(r.maxValue-r.minValue);return{...i,size:B(r.minRadius,r.maxRadius,Math.min(1,Math.max(0,d))),...n?{marker:n}:{}}})}function nt(e,t){return e.length>0?e[Math.floor(e.length/2)].color:w(t,"fillColor")||W}function ot(e,t){if(e.length<=t||t<=1)return e.slice(0,t);const r=[];for(let n=0;n<t;n++)r.push(e[Math.round(n*(e.length-1)/(t-1))]);return r}function Y(e){return typeof e=="number"?Number.isInteger(e)?String(e):e.toFixed(2):String(e??"")}var Mn=new Set(["geojson","flatgeobuf","geoparquet","vector-tiles","pmtiles","duckdb-query","deckgl-viz"]),Tn=new Set(["lidar","gaussian-splat","3d-tiles","video","image"]);function it(e){return Mn.has(e.type)||Tn.has(e.type)?!1:e.type==="mbtiles"?e.metadata.tileType==="raster"||e.source.type==="raster":!0}var In="#94a3b8";function An(e){return typeof e=="string"?e:null}function at(e){if(it(e))return"raster";const t=An(e.metadata?.geometryType);if(t==="point")return"circle";if(t==="line")return"line";if(t==="polygon")return"square";const r=e.geojson?.features;if(r&&r.length>0){let i=!1,o=!1,a=!1;for(const s of r.slice(0,500)){const l=s.geometry?.type??"";l.includes("Polygon")?i=!0:l.includes("LineString")?o=!0:l.includes("Point")&&(a=!0)}if(i)return"square";if(o)return"line";if(a)return"circle"}const n=Yt(e);if(n){const i=Ht(n.geometryType);return i==="point"?"circle":i==="line"?"line":"square"}return"square"}function Pn(e){return{color:Ye(e)[0]?.color??In,shape:at(e)}}var Rn=1024,st="viridis";function Nn(e,t,r=Rn){const n=new Map;for(let i=0;i<e.length;i++){const o=e[i];if(Number.isNaN(o)||t!==null&&o===t)continue;const a=n.get(o);if(a===void 0){if(n.size>=r)return null;n.set(o,1)}else n.set(o,a+1)}return n}function zn(e){try{const t=new URL(e);return t.pathname+=".aux.xml",t.toString()}catch{return null}}function Fn(e){return e.replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&#0?39;|&apos;/g,"'").replace(/&amp;/g,"&")}function q(e,t){return e.match(new RegExp(`<${t}(?:\\s[^>]*)?>[\\s\\S]*?</${t}>`,"g"))??[]}function ae(e,t){const r=new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`).exec(e);return r?Fn(r[1]).trim():""}function X(e,t){const r=new RegExp(`^<[^>]*\\b${t}="([^"]*)"`).exec(e);if(!r)return null;const n=Number(r[1]);return Number.isFinite(n)?n:null}var On=1,_n=2,$n=3,jn=5,Bn=6,Vn=7,Gn=8,Dn=new Set(["value"]),Un=new Set(["count","histogram","pixelcount"]),Wn=new Set(["label","name","class_name","classname"]);function Hn(e,t=1){const r=q(e,"PAMRasterBand").find(f=>(X(f,"band")??1)===t)??null;if(!r)return null;const n=q(r,"GDALRasterAttributeTable")[0];if(!n)return null;let i=null,o=null,a=null,s=null,l=null,d=null;for(const f of q(n,"FieldDefn")){const c=X(f,"index");if(c===null)continue;const h=Number(ae(f,"Usage")),b=ae(f,"Name").toLowerCase();h===jn||h===$n?i??=c:h===On?o??=c:h===_n?a??=c:h===Bn?s??=c:h===Vn?l??=c:h===Gn?d??=c:Dn.has(b)?i??=c:Un.has(b)?o??=c:Wn.has(b)&&(a??=c)}const u=X(n,"Row0Min"),p=X(n,"BinSize");if(i===null&&!(u!==null&&p!==null&&p>0))return null;const m=(f,c)=>{if(c===null)return null;const h=Number(f[c]);return Number.isFinite(h)?Math.max(0,Math.min(255,Math.round(h))):null},g=f=>(f.match(/<F(?:\s[^>]*)?\/>|<F(?:\s[^>]*)?>[\s\S]*?<\/F>/g)??[]).map(c=>c.endsWith("/>")?"":ae(c,"F")),y=[];for(const[f,c]of q(n,"Row").entries()){const h=g(c),b=i===null?u+f*p:Number(h[i]);if(!Number.isFinite(b))continue;const v={value:b};if(o!==null){const M=Number(h[o]);Number.isFinite(M)&&M>=0&&(v.count=M)}a!==null&&h[a]&&(v.label=h[a]);const x=m(h,s),E=m(h,l),C=m(h,d);x!==null&&E!==null&&C!==null&&(v.color=Dr({r:x,g:E,b:C})),y.push(v)}return y.length===0?null:y.sort((f,c)=>f.value-c.value)}var Yn=1,qn=2,Xn=9001,Jn=111132,Kn=111320;function Zn(e){const t=Number(e.geoKeys.GTModelTypeGeoKey);if(t===Yn){const r=e.geoKeys.ProjLinearUnitsGeoKey;return r!==void 0&&Number(r)!==Xn?null:Math.abs(e.resX*e.resY)}if(t===qn){const r=e.height*e.resY/2,n=e.flipY?e.originY+r:e.originY-r;if(!Number.isFinite(n)||Math.abs(n)>90)return null;const i=Kn*Math.cos(n*Math.PI/180);return Math.abs(e.resX*i*e.resY*Jn)}return null}function Qn(e,t={}){const r=[...e.keys()].sort((o,a)=>o-a),n=new Map((t.rat??[]).map(o=>[o.value,o])),i=Ar(Fr(st).colors,r.length);return r.map((o,a)=>{const s=n.get(o);return{value:o,count:e.get(o)??0,label:s?.label??String(o),color:s?.color??t.palette?.get(o)??i[a]??"#808080"}})}function lt(e){const t=e.metadata.rasterAttributeTable;if(!t||typeof t!="object"||Array.isArray(t))return null;const r=t,n=typeof r.band=="number"&&Number.isInteger(r.band)&&r.band>=1?r.band:null;if(n===null||!Array.isArray(r.rows))return null;const i=[];for(const o of r.rows){if(!o||typeof o!="object"||Array.isArray(o))continue;const a=o;if(typeof a.value!="number"||!Number.isFinite(a.value)||typeof a.count!="number"||!Number.isFinite(a.count)||a.count<0)continue;const s=typeof a.color=="string"?Pe(a.color):null;s&&i.push({value:a.value,count:a.count,label:typeof a.label=="string"?a.label:String(a.value),color:s})}return i.length===0||i.length>1024?null:(i.sort((o,a)=>o.value-a.value),{band:n,rows:i,pixelAreaM2:typeof r.pixelAreaM2=="number"&&Number.isFinite(r.pixelAreaM2)&&r.pixelAreaM2>0?r.pixelAreaM2:null})}function eo(e){let t=.5;for(let n=1;n<e.length;n++)t=Math.min(t,(e[n]-e[n-1])/2);t>0||(t=.5);const r=[e[0]-t];for(let n=1;n<e.length;n++)r.push((e[n-1]+e[n])/2);return r.push(e[e.length-1]+t),r}function to(e){if(e.length===0||e.length>256)return null;let t=e.map(i=>i.value),r=e.map(i=>i.color);e.length===1&&(t=[t[0]-.25,t[0]+.25],r=[r[0],r[0]]);const n=eo(t);return{symbology:{classified:!0,ramp:st,customColors:r,method:"manual",classCount:t.length,breaks:n},rescale:[[n[0],n[n.length-1]]]}}function ro(e,t){const r=e.reduce((o,a)=>o+a.count,0),n=["value","count","percent"];t!==null&&n.push("area_m2"),n.push("color","label");const i=[n.map($e).join(",")];for(const o of e){const a=[o.value,o.count,r>0?(o.count/r*100).toFixed(2):"0.00"];t!==null&&a.push((o.count*t).toFixed(1)),a.push(o.color,on(o.label)),i.push(a.map($e).join(","))}return i.join(`
`)}var O="#94a3b8",no=6,ct="custom:";function oo(e,t){return`${e}::p:${t}`}function I(e,t){const r=Math.abs(e),n=Math.round(r/100)/10,i={minimumFractionDigits:1,maximumFractionDigits:1};return n>=1e3?`${(e/1e6).toLocaleString(t,i)}M`:r>=1e4?`${(e/1e3).toLocaleString(t,i)}K`:Number.isInteger(e)?e.toLocaleString(t):e.toLocaleString(t,{maximumFractionDigits:2})}function dt(e,t,r){const n=I(e[t],r);return t>=e.length-1?`≥ ${n}`:`${n} – ${I(e[t+1],r)}`}function ut(e,t){const r=e?.label?.trim();return r||t}function se(e,t,r){return e+(t-e)*r}function io(e,t,r,n){const i=e.slice(0,100);if(t==="categorized")return i.map(a=>({label:a.label?.trim()||String(a.value??""),color:a.color||O,shape:r}));const o=i.map(a=>Number(a.value));return i.map((a,s)=>({label:a.label?.trim()||dt(o,s,n),color:a.color||O,shape:r}))}function ao(e,t){const{rules:r,elseRule:n}=ze(e.style),i=r.slice(0,100).map(o=>({label:o.label||JSON.stringify(o.filter),color:o.color,shape:t}));return n&&te(n.color)&&i.push({label:n.label||"Other",color:n.color,shape:t}),i}function le(e){if(!Array.isArray(e)||e.length!==3)return null;const[t,r,n]=e;if(typeof t!="string"||!["<","<=",">",">=","==","!="].includes(t))return null;const i=l=>Array.isArray(l)&&l[0]==="get"&&typeof l[1]=="string"?l[1]:null,o=l=>typeof l=="number"||typeof l=="string"?l:null,a=i(r)??i(n),s=o(n)??o(r);return a===null||s===null?null:{op:i(r)===null?{"<":">","<=":">=",">":"<",">=":"<="}[t]??t:t,property:a,value:s}}function V(e,t){return typeof e=="number"?I(e,t):e}function so(e,t){if(Array.isArray(e)&&e[0]==="all"&&e.length===3){const i=le(e[1]),o=le(e[2]);if(i&&o&&i.property===o.property){const a=i.op.startsWith(">")?i:o.op.startsWith(">")?o:null,s=i.op.startsWith("<")?i:o.op.startsWith("<")?o:null;if(a&&s)return`${V(a.value,t)} – ${V(s.value,t)}`}}const r=le(e);if(!r)return null;const n=V(r.value,t);return r.op==="=="?n:`${{"<":"<","<=":"≤",">":">",">=":"≥","!=":"≠"}[r.op]} ${n}`}function G(e){if(Array.isArray(e)){if(e[0]==="get"&&typeof e[1]=="string")return e[1];for(const t of e){const r=G(t);if(r)return r}}}function pt(e,t,r){if(!Array.isArray(e))return null;const n=lo(e,t,r);if(n)return n;for(const i of e){const o=pt(i,t,r);if(o)return o}return null}function lo(e,t,r){const n=e[0];if(n==="step"&&e.length>=5&&typeof e[2]=="string"){const i=e[2],o=[],a=[];for(let s=3;s+1<e.length;s+=2){const l=e[s],d=e[s+1];if(typeof l!="number"||typeof d!="string")return null;o.push(l),a.push(d)}return{rows:[{label:`< ${I(o[0],r)}`,color:i,shape:t},...a.map((s,l)=>({label:l+1<o.length?`${I(o[l],r)} – ${I(o[l+1],r)}`:`≥ ${I(o[l],r)}`,color:s,shape:t}))].slice(0,100),gradient:null,fieldLabel:G(e[1])}}if(n==="match"&&e.length>=5){const i=[];for(let a=2;a+1<e.length-1;a+=2){const s=e[a],l=e[a+1];if(typeof l!="string")return null;const d=Array.isArray(s)?s.map(u=>V(u,r)).join(", "):V(s,r);i.push({label:d,color:l,shape:t})}const o=e[e.length-1];return i.length===0?null:(typeof o=="string"&&i.push({label:"Other",color:o,shape:t}),{rows:i.slice(0,100),gradient:null,fieldLabel:G(e[1])})}if(n==="case"&&e.length>=4){const i=[];let o;for(let s=1;s+1<e.length;s+=2){const l=e[s],d=e[s+1];if(typeof d!="string")return null;i.push({label:so(l,r)??JSON.stringify(l),color:d,shape:t}),o??=G(l)}const a=e[e.length-1];return i.length===0?null:(typeof a=="string"&&i.push({label:"Other",color:a,shape:t}),{rows:i.slice(0,100),gradient:null,fieldLabel:o})}if(n==="interpolate"&&e.length>=7){const i=[],o=[];for(let a=3;a+1<e.length;a+=2){const s=e[a],l=e[a+1];if(typeof s!="number"||typeof l!="string")return null;i.push(s),o.push(l)}return o.length<2?null:{rows:[],gradient:{colors:o,minLabel:I(i[0],r),maxLabel:I(i[i.length-1],r)},fieldLabel:G(e[2])}}return null}function co(e,t,r){const n=e.trim();if(!n)return null;let i;try{i=JSON.parse(n)}catch{return null}return pt(i,t,r)}function J(e,t,r,n,i,o){const a=r==="line"?"line":"circle";return[0,.5,1].map((s,l)=>({label:I(se(e.minValue,e.maxValue,s),n),color:t,shape:a,size:se(e.minRadius,e.maxRadius,s),...o?{marker:o}:{},...l===0&&i?{caption:i}:{}}))}function uo(e,t){const r=(t-e.minValue)/(e.maxValue-e.minValue);return se(e.minRadius,e.maxRadius,Math.min(1,Math.max(0,r)))}function po(e,t,r,n){return e.map((i,o)=>{const a=Number(t[o]?.value),s=Number(t[o+1]?.value),l=Number.isFinite(s)?(a+s)/2:a;return Number.isFinite(l)?{...i,size:uo(r,l),...n?{marker:n}:{}}:i})}function ce(e,t){return e.length>0?e[Math.floor(e.length/2)].color:w(t,"fillColor")||O}var fo=["#1f2937","#9ca3af","#f9fafb"];function ft(e,t,r,n){const i=e?.customColors,o=[...i&&i.length>=2?i:n(e?.ramp??t)??fo];return r?o.reverse():o}function mt(e,t){if(e.length===0)return[];if(t<=1)return t===1?[e[0]]:[];if(e.length===1)return Array(t).fill(e[0]);const r=[];for(let n=0;n<t;n++)r.push(e[Math.round(n*(e.length-1)/(t-1))]);return r}var mo=new Set(["wms","wmts","xyz","arcgis","mbtiles"]);function gt(e){return!!e&&typeof e=="object"&&!Array.isArray(e)}function go(e){const t=gt(e.metadata.rasterState)?e.metadata.rasterState:{},r=Array.isArray(t.rescale)?t.rescale[0]:null,n=Array.isArray(r)&&r.length===2&&typeof r[0]=="number"&&typeof r[1]=="number"?[r[0],r[1]]:null;return{mode:t.mode==="rgb"?"rgb":t.mode==="index"?"index":"single",colormap:typeof t.colormap=="string"?t.colormap:"",reversed:t.reversed===!0,rescale:n}}function ho(e,t,r){const n=fr(e);if(mo.has(e.type)&&!gt(e.metadata.rasterState)&&!n)return{rows:[],gradient:null};const i=go(e);if(n?.classified){const o=lt(e),a=ft(n,i.colormap,i.reversed,r),s=Math.max(1,n.classCount),l=mt(a,s);if(o&&o.rows.length===s)return{rows:o.rows.slice(0,100).map((u,p)=>({label:u.label,color:u.color||l[p]||O,shape:"square"})),gradient:null};const d=n.breaks.slice(0,-1);return{rows:l.slice(0,100).map((u,p)=>({label:p<s-1?dt(d,p,t):`${I(n.breaks[p],t)} – ${I(n.breaks[s],t)}`,color:u,shape:"square"})),gradient:null}}if(i.mode==="single"&&i.colormap!=="palette"||i.mode==="index"){const o=ft(n,i.colormap,i.reversed,r),a=i.rescale??(i.mode==="index"?[-1,1]:null);return{rows:[],gradient:{colors:mt(o,no),minLabel:a?I(a[0],t):null,maxLabel:a?I(a[1],t):null}}}return{rows:[],gradient:null}}function yo(e,t,r,n){const i=e.style,o=w(i,"vectorStyleMode"),a=w(i,"vectorStyleStops"),s=et(e).map(h=>({label:h.label,color:h.color,shape:"square"})),l=qe(e,{labels:n,formatValue:h=>I(h,r)}),d=l?l.swatches.map((h,b)=>({label:l.fieldLabel?h.label??"":l.label,color:h.color,shape:l.shape,...h.size!==void 0?{size:h.size}:{},...b===0&&l.fieldLabel?{caption:`${l.label} · ${l.fieldLabel}`}:{}})):[];if(t==="circle"&&w(i,"pointRenderer")==="heatmap"){const h=_r(i);return{rows:[...s,...d],gradient:{colors:["rgba(0,0,0,0)",...h],minLabel:null,maxLabel:null},headerSwatch:null}}const u=t==="circle"||t==="line"?Re(i):null,p=t==="circle"?H(i)?.marker:void 0;if((o==="graduated"||o==="categorized")&&a.length>0){const h=w(i,"vectorStyleProperty"),b=io(a,o,t,r),v=u!==null&&o==="graduated"&&u.property===h;return{rows:[...v&&u?po(b,a,u,p):b,...u&&!v?J(u,ce(b,i),t,r,u.property===h?void 0:u.property,p):[],...s,...d],gradient:null,headerSwatch:null,fieldLabel:h||void 0,...o==="graduated"?{classification:{scheme:w(i,"vectorStyleClassificationScheme"),classCount:a.length}}:{}}}if(o==="rule-based"){const h=ao(e,t);if(h.length>0)return{rows:[...h,...u?J(u,ce(h,i),t,r,u.property,p):[],...s,...d],gradient:null,headerSwatch:null}}if(o==="expression"){const h=co(w(i,"vectorStyleExpression"),t,r);if(h){const b=[...u?J(u,ce(h.rows,i),t,r,u.property===h.fieldLabel?void 0:u.property,p):[],...s,...d];return{rows:[...h.rows,...b],supplementalRows:b,gradient:h.gradient,headerSwatch:null,fieldLabel:h.fieldLabel}}}const m=u?J(u,w(i,"fillColor")||O,t,r,void 0,p):[],g=H(i),y=g?{color:g.color,marker:g.marker}:{color:w(i,"fillColor")||O},f=u?u.property:void 0,c=[...m,...s,...d];return{rows:c,supplementalRows:c,gradient:null,headerSwatch:y,fieldLabel:f}}function ht(e){return e.items.slice(0,100).map(t=>({label:t.label,color:t.color,shape:t.shape??"square",...typeof t.size=="number"&&Number.isFinite(t.size)?{size:t.size}:{}}))}function bo(e){const t=typeof e.opacity=="number"?e.opacity:1,r=Xe(e)?w(e.style,"fillOpacity"):1,n=t*(typeof r=="number"?r:1);return Math.min(1,Math.max(.15,n))}function vo(e,t){if(t.length===0)return e;const r=new Map(e.map(o=>[o.id,o])),n=new Set,i=[];for(const o of t){const a=r.get(o);a&&!n.has(o)&&(i.push(a),n.add(o))}for(const o of e)n.has(o.id)||i.push(o);return i}function yt(e,t,r={}){const{locale:n}=r,i=r.resolveColormapColors??(()=>null),o=t.customEntries??{},a=[];for(const l of[...e].reverse()){if(!l.visible)continue;const d=o[l.id];if(!d&&We.has(l.type))continue;const u=at(l);let p,m=null,g=null,y,f,c,h=l.name;if(d)p=ht(d),h=d.title?.trim()||l.name;else if(it(l)){const b=ho(l,n,i);p=b.rows,m=b.gradient,y=b.fieldLabel}else{const b=l.metadata?.bivariateChoropleth,v=b&&Array.isArray(b.matrix)&&(b.matrix.length===3||b.matrix.length===4)&&b.matrix.every(L=>Array.isArray(L)&&L.length===b.matrix.length&&L.every(S=>typeof S=="string"&&S.trim().length>0))?b.matrix:null,x=w(l.style,"vectorStyleExpression"),E=!b||typeof b.expression!="string"||b.expression===x,C=u==="circle"&&w(l.style,"pointRenderer")==="heatmap",M=yo(l,u,n,r.geometryGeneratorLabels);if(!C&&w(l.style,"vectorStyleMode")==="expression"&&v&&E){p=M.supplementalRows??[],m=null,g=null;const L=typeof b?.xLabel=="string"&&b.xLabel||typeof b?.xField=="string"&&b.xField||"X",S=typeof b?.yLabel=="string"&&b.yLabel||typeof b?.yField=="string"&&b.yField||"Y";y=`${L} × ${S}`,c=Ge(v,{xLabel:L,yLabel:S,cellSize:v.length>=4?18:22})}else p=M.rows,m=M.gradient,g=M.headerSwatch,y=M.fieldLabel,f=M.classification}a.push(bt(l.id,h,u,g,y,p,m,{config:t,custom:!!d,standalone:!1,opacity:d?1:bo(l),classification:f,bivariateLegendSvg:c}))}const s=new Set(e.map(l=>l.id));for(const[l,d]of Object.entries(o))s.has(l)||a.push(bt(l,d.title?.trim()||"Legend","square",null,void 0,ht(d),null,{config:t,custom:!0,standalone:!0,opacity:1}));return vo(a,t.order)}function bt(e,t,r,n,i,o,a,s){const{config:l}=s,d=l.overrides[e];return{id:e,name:ut(d,t),defaultName:t,shape:r,headerSwatch:n,...i?{fieldLabel:i}:{},...s.classification?{classification:s.classification}:{},...s.bivariateLegendSvg?{bivariateLegendSvg:s.bivariateLegendSvg}:{},rows:o.map((u,p)=>{const m=oo(e,p),g=l.overrides[m];return{key:m,...u.caption?{caption:u.caption}:{},label:ut(g,u.label),defaultLabel:u.label,color:u.color,shape:u.shape,...u.marker?{marker:u.marker}:{},...u.size!==void 0?{size:u.size}:{},hidden:!!g?.hidden}}),gradient:a,opacity:s.opacity,custom:s.custom,standalone:s.standalone,hidden:!!d?.hidden}}function wo(e,t,r){return{...e,customEntries:{...e.customEntries,[t]:r}}}function xo(e,t){const r={...e.customEntries};delete r[t];const n={},i=`${t}::`;for(const[a,s]of Object.entries(e.overrides))a===t||a.startsWith(i)||(n[a]=s);const o={...e,overrides:n,order:e.order.filter(a=>a!==t),customEntries:r};return Object.keys(r).length===0&&delete o.customEntries,o}function So(e,t){const r={title:t,entries:e.filter(n=>!n.hidden).map(n=>({title:n.name,...n.fieldLabel?{field:n.fieldLabel}:{},...n.headerSwatch?{color:n.headerSwatch.color,shape:n.shape}:{},items:n.rows.filter(i=>!i.hidden).map(i=>({label:i.label,color:i.color,shape:i.shape,...i.size!==void 0?{size:i.size}:{}})),...n.gradient?{gradient:{colors:n.gradient.colors,...n.gradient.minLabel!==null?{min:n.gradient.minLabel}:{},...n.gradient.maxLabel!==null?{max:n.gradient.maxLabel}:{}}}:{},...n.bivariateLegendSvg?{bivariateLegendSvg:n.bivariateLegendSvg}:{}}))};return JSON.stringify(r,null,2)}function Lo(e){const t=e.trim();if(!t)return null;if(t.startsWith("{"))try{const n=JSON.parse(t);if(!n||typeof n!="object"||Array.isArray(n))return null;const i=[];for(const[o,a]of Object.entries(n)){if(typeof a!="string"||!o.trim()||!a.trim())return null;i.push({label:o,color:a.trim()})}return i.length>0?i:null}catch{return null}const r=[];for(const n of t.split(/\r?\n/)){const i=n.trim();if(!i)continue;const o=i.lastIndexOf(":"),a=i.lastIndexOf(","),s=o>=0?o:a;if(s<=0||s===i.length-1)return null;const l=i.slice(0,s).trim(),d=i.slice(s+1).trim();if(!l||!d)return null;r.push({label:l,color:d})}return r.length>0?r:null}function Eo(e){const t=new Set(Object.keys(e.customEntries??{}));let r=1;for(;t.has(`${ct}${r}`);)r+=1;return`${ct}${r}`}var vt="https://basemaps.cartocdn.com/gl/positron-gl-style/style.json",wt="__story_start__",xt="__story_end__";function ko(e,t){return e==="black"?"#000000":e==="blank"?t==="light"?"#fafafa":"#444444":null}var St={center:[0,20],zoom:.6,pitch:0,bearing:0},Lt={version:8,sources:{},layers:[{id:"background",type:"background",paint:{"background-color":"#ffffff"}}]};function Co(e){const{storymap:t,basemapStyleUrl:r,projection:n="globe",layers:i,navToggleLabel:o="Toggle chapter list"}=e;if(t.chapters.length===0)throw new Error("Cannot export a story map with no chapters.");const a=new Map;for(const f of t.chapters[0].onChapterEnter)a.set(f.layerId,f.opacity);const s=e.markerImages??{},l=[],d={},u={zoom:t.chapters[0].location.zoom,locale:ke()};for(const f of kt(t,i)){if(f.capabilities?.export===!1)continue;const c=Et({...f,source:Ce(f.source),metadata:Ce(f.metadata),...f.sourcePath!==void 0?{sourcePath:ee(f.sourcePath)}:{}}),h=Tt(c,s[c.id]);if(!h)continue;const b=Ct(c,u);b&&(d[c.id]=b,h.source.generateId=!0),l.push({id:c.id,source:h.source,layerSpec:h.layerSpec,...h.labelSpec?{labelSpec:h.labelSpec}:{},layerOpacity:c.visible?c.opacity:0,chapterZeroOpacity:a.get(c.id)})}const p=new Set(l.map(f=>f.id)),m={};for(const f of l){const c=s[f.id];f.layerSpec.type==="symbol"&&c&&(m[de(f.id)]={url:c.dataUrl,pixelRatio:c.pixelRatio})}const g=l.some(f=>typeof f.source.url=="string"&&f.source.url.startsWith("cog://")),y=f=>f.filter(c=>p.has(c.layerId)).map(c=>({layer:c.layerId,opacity:c.opacity,...c.duration!==void 0?{duration:c.duration}:{}}));return Oo({style:r?ee(r):Lt,projection:n,showMarkers:t.showMarkers,markerColor:t.markerColor,inset:t.inset,insetPosition:t.insetPosition,insetStyle:vt,insetZoom:1,theme:t.theme,auto:!1,hideChapterNav:t.hideChapterNav,startSlide:t.startSlide,endSlide:t.endSlide,globalView:St,startStepId:wt,endStepId:xt,navToggleLabel:o,labelLayerSuffix:ue,fadeBase:Io(l),labelGlyphs:Mt,markerImages:m,popups:d,title:t.title,subtitle:t.subtitle,byline:t.byline,footer:_e(t.footer),chapters:t.chapters.map(f=>({id:f.id,alignment:f.alignment,hidden:f.hidden,title:f.title,image:f.image?ee(f.image):"",description:_e(f.description),location:{center:f.location.center,zoom:f.location.zoom,pitch:f.location.pitch,bearing:f.location.bearing},mapAnimation:f.mapAnimation,rotateAnimation:f.rotateAnimation,callback:"",onChapterEnter:y(f.onChapterEnter),onChapterExit:y(f.onChapterExit)}))},l.map(f=>{const c=`${f.id}-source`,h={...f.layerSpec,id:f.id,source:c,paint:D(f.layerSpec.paint,K(f.layerSpec.type),f)},b=[`    map.addSource(${P(c)}, ${P(f.source)});`,`    map.addLayer(${P(h)});`];if(f.labelSpec){const v={...f.labelSpec,id:`${f.id}${ue}`,source:c,paint:D(f.labelSpec.paint,["text-opacity"],f)};b.push(`    addLabelLayer(${P(v)});`)}return b.join(`
`)}).join(`
`),g)}function Et(e){if(!e.fieldVisibility||!Object.values(e.fieldVisibility).some(n=>n==="excluded"))return e;const t=z(e);if(!t)return e;const r=kr(t,e.fieldVisibility);return r===e.geojson?e:{...e,geojson:r,datasetId:void 0,geoarrow:void 0}}function kt(e,t){const r=new Set;for(const n of e.chapters){for(const i of n.onChapterEnter)r.add(i.layerId);for(const i of n.onChapterExit)r.add(i.layerId)}return t.filter(n=>n.visible||r.has(n.id))}function de(e){return`geolibre-story-marker-${e}`}function Mo(e){const t=typeof e.value=="string"?e.value.trim():"";return e.kind==="image"&&Oe(e.value,!0)||e.kind==="auto"&&Kr(e.value)?/^data:/i.test(t)?{l:e.label,k:"image",v:"",p:e.field}:{l:e.label,k:"image",v:"",u:t}:e.kind==="link"&&Oe(e.value)?{l:e.label,k:"link",v:e.linkLabel??e.text,u:t}:{l:e.label,k:"text",v:e.text}}function Ct(e,t){const{popup:r,geojson:n}=e;if(e.type!=="geojson"||!n||!r)return null;const i=qr(r),o=Jr(r);if(!i&&!o)return null;const a=e.fieldVisibility;return n.features.map(s=>{const l=s.properties??{},d={feature:s,fieldVisibility:a,zoom:t.zoom},{locale:u}=t,p={};if(i){p.t=Hr(e.name,l,r,d);const m=Zr(l,r,d);m!==null?p.b=m:p.r=Fe(l,{popup:r,fieldVisibility:a,locale:u}).filter(g=>!(g.kind==="auto"&&Yr(g.value))).map(Mo)}if(o){const m=Fe(l,{popup:r,fieldVisibility:a,hover:!0,locale:u}),g=Xr(l,r,d);(m.length>0||g!==null)&&(p.ht=g??e.name,p.hr=m.map(y=>({l:y.label,k:"text",v:y.text})))}return p})}function P(e,t){return JSON.stringify(e,null,t).replace(/<\//g,"<\\/").replace(/<!--/g,"<\\!--")}var ue="::label",Mt="https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf";function D(e,t,r){const n={...e},i=r.chapterZeroOpacity??r.layerOpacity;for(const o of t)n[o]=To(n[o],i);return n}function To(e,t){return e==null?t:typeof e=="number"?e*t:t===1?e:$r(e,r=>typeof r=="number"?r*t:["*",r,t])}function Io(e){const t={},r=(n,i,o)=>{const a={};for(const s of o){const l=i?.[s];l!==void 0&&(a[s]=l)}Object.keys(a).length>0&&(t[n]=a)};for(const n of e)r(n.id,n.layerSpec.paint,K(n.layerSpec.type)),n.labelSpec&&r(`${n.id}${ue}`,n.labelSpec.paint,["text-opacity"]);return t}function Ao(e){const t=Te(e),r=Me(e);if(r>=1||typeof t!="string"||!te(t))return t;const n=t.trim().slice(1),[i,o,a]=[0,2,4].map(s=>Number.parseInt(n.slice(s,s+2),16));return`rgba(${i}, ${o}, ${a}, ${r})`}function K(e){switch(e){case"fill":return["fill-opacity"];case"line":return["line-opacity"];case"circle":return["circle-opacity","circle-stroke-opacity"];case"symbol":return["icon-opacity"];case"fill-extrusion":return["fill-extrusion-opacity"];case"raster":return["raster-opacity"];default:return[]}}function Tt(e,t){if(e.type==="geojson"){const n=z(e);if(n){const i=e.geojson?e:{...e,geojson:n},o=zo(i,t);if(!o)return null;const a=Fo(i);return{source:{type:"geojson",data:n},layerSpec:o,...a?{labelSpec:a}:{}}}}const r=Po(e)??Ro(e);return r?{source:r,layerSpec:{type:"raster",paint:{"raster-opacity":1,"raster-brightness-min":w(e.style,"rasterBrightnessMin"),"raster-brightness-max":w(e.style,"rasterBrightnessMax"),"raster-saturation":w(e.style,"rasterSaturation"),"raster-contrast":w(e.style,"rasterContrast"),"raster-hue-rotate":w(e.style,"rasterHueRotate")}}}:null}function Po(e){if(e.type!=="raster"&&e.type!=="xyz"&&e.type!=="wms"&&e.type!=="wmts")return null;const t=s=>typeof s=="string"&&/^https?:\/\//i.test(s),r=Array.isArray(e.source.tiles)?e.source.tiles.filter(t):[];let n=r,i=e.source.scheme==="tms"?"tms":"xyz";if(r.length>0)try{const s=Qt(e,r);n=s.tiles,i=s.scheme}catch(s){if(!er(s))throw s;return null}const o=e.type==="raster"&&t(e.source.url)?e.source.url:null;if(n.length===0&&!o)return null;const a={type:"raster",...n.length>0?{tiles:n}:{url:o},tileSize:typeof e.source.tileSize=="number"?e.source.tileSize:256};return typeof e.source.minzoom=="number"&&(a.minzoom=e.source.minzoom),typeof e.source.maxzoom=="number"&&(a.maxzoom=e.source.maxzoom),i==="tms"&&(a.scheme="tms"),typeof e.source.attribution=="string"&&(a.attribution=e.source.attribution),Array.isArray(e.source.bounds)&&e.source.bounds.length===4&&e.source.bounds.every(s=>typeof s=="number"&&Number.isFinite(s))&&(a.bounds=e.source.bounds),a}function Ro(e){if(e.type!=="cog")return null;const t=[e.source.url,e.sourcePath].find(r=>typeof r=="string"&&/^https?:\/\//i.test(r.trim()));return t?{type:"raster",url:`cog://${t.trim()}`,tileSize:256}:null}function No(e){const t={polygon:0,line:0,point:0};for(const n of e.features){const i=It(n.geometry);i&&t[i]++}let r=null;for(const n of["polygon","line","point"])t[n]>0&&(r===null||t[n]>t[r])&&(r=n);return r}function It(e){if(!e)return null;switch(e.type){case"Polygon":case"MultiPolygon":return"polygon";case"LineString":case"MultiLineString":return"line";case"Point":case"MultiPoint":return"point";case"GeometryCollection":for(const t of e.geometries){const r=It(t);if(r)return r}return null;default:return null}}function zo(e,t){if(!e.geojson)return null;const r=No(e.geojson);if(!r)return null;if(r==="polygon")return e.style.extrusionEnabled?{type:"fill-extrusion",paint:{"fill-extrusion-color":Br(e.style),"fill-extrusion-opacity":w(e.style,"extrusionOpacity"),"fill-extrusion-height":Gr(e.style),"fill-extrusion-base":Ur(e.style),"fill-extrusion-vertical-gradient":!0}}:{type:"fill",paint:{"fill-color":Nr(e.style),"fill-opacity":Ie(e.style,Ae(e.style,"fill-opacity",w(e.style,"fillOpacity"))),...Me(e.style)>0?{"fill-outline-color":Ao(e.style)}:{}}};if(r==="line"){const n=zr(e.style);return{type:"line",paint:{"line-color":Te(e.style),"line-width":jr(e.style),"line-opacity":Ne(e.style),...n?{"line-dasharray":n}:{},"line-blur":Ir(e.style)}}}return t&&w(e.style,"markerEnabled")?{type:"symbol",layout:{"icon-image":de(e.id),"icon-size":t.iconSize,"icon-allow-overlap":!0,"icon-ignore-placement":!0},paint:{"icon-opacity":1}}:{type:"circle",paint:{"circle-color":Vr(e.style),"circle-radius":Wr(e.style),"circle-stroke-color":Pr(e.style),"circle-stroke-width":Rr(e.style,w(e.style,"strokeWidth")),"circle-opacity":Ie(e.style,Ae(e.style,"marker-opacity",w(e.style,"fillOpacity"))),"circle-stroke-opacity":Ne(e.style)}}}function Fo(e){if(!e.style.labels?.enabled)return null;const{style:t}=Le({...e,opacity:1,visible:!0},e.geojson??null),r=t.layers.find(s=>s.type==="symbol"&&s.layout?.["text-field"]!==void 0);if(!r)return null;const{id:n,source:i,...o}=r,a={...o.layout};return delete a["text-font"],delete a.visibility,{...o,layout:a}}var At="sha384-t1PE7x+ltzMRnLBdPzuY56UPewCP9ZGEFqEuaEa579Mq61Q0psO4LM+lNUFP5WqP",Pt=`        // Labels borrow a font the basemap style already serves glyphs for (as
        // the live map does), falling back to Noto Sans on a public glyph server
        // when the basemap has no text layers (e.g. a blank or raster basemap).
        // resolveLabelFont mirrors resolveTextFontFromStyleLayers in
        // @geolibre/map's text-font.ts; keep the two in step.
        var labelFont = null;
        function addLabelLayer(spec) {
            if (!labelFont) {
                var style = map.getStyle();
                labelFont = resolveLabelFont(style.layers) || ['Noto Sans Regular'];
                // Swap the glyphs only when no basemap label reads them (or there
                // are none), so a basemap label on a default or data-driven font
                // keeps its glyph source.
                var basemapText = (style.layers || []).some(function (layer) {
                    return layer.type === 'symbol' && layer.layout && layer.layout['text-field'];
                });
                if (!style.glyphs || !basemapText) map.setGlyphs(config.labelGlyphs);
            }
            spec.layout['text-font'] = labelFont;
            map.addLayer(spec);
        }
        function resolveLabelFont(layers) {
            var operators = ['literal', 'get', 'has', 'at', 'in', 'case', 'match', 'coalesce', 'step', 'interpolate', 'let', 'var', 'concat', 'to-string', 'string', 'array', 'format'];
            for (var i = 0; i < (layers || []).length; i++) {
                var layer = layers[i];
                if (layer.type !== 'symbol' || !layer.layout || !layer.layout['text-field']) continue;
                var font = layer.layout['text-font'];
                if (!Array.isArray(font)) continue;
                var fonts = font[0] === 'literal' && Array.isArray(font[1]) ? font[1] : font;
                if (fonts.length > 0 && fonts.every(function (f) { return typeof f === 'string'; }) && operators.indexOf(fonts[0]) === -1) return fonts;
            }
            return null;
        }
`,Rt=`        // Feature popups and hover tooltips, from content resolved at export
        // time (#2597). Everything is drawn as text; image and link URLs were
        // validated as http(s) or inline raster images before export.
        function popupRows(parent, rows, properties) {
            (rows || []).forEach(function (row) {
                var line = document.createElement('div'); line.className = 'sm-popup-row';
                var label = document.createElement('span'); label.className = 'sm-popup-label'; label.textContent = row.l;
                var value = document.createElement('span'); value.className = 'sm-popup-value';
                // A "p" row was validated as an inline raster image at export.
                var src = row.u || (row.p && properties && typeof properties[row.p] === 'string' ? properties[row.p].trim() : '');
                if (row.k === 'image' && src) {
                    var img = document.createElement('img'); img.src = src; img.alt = row.l; img.loading = 'lazy';
                    value.appendChild(img);
                } else if (row.k === 'link' && row.u) {
                    var a = document.createElement('a'); a.href = row.u; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = row.v;
                    value.appendChild(a);
                } else {
                    value.textContent = row.v;
                }
                line.appendChild(label); line.appendChild(value); parent.appendChild(line);
            });
        }
        function popupElement(title, body, rows, properties) {
            var root = document.createElement('div'); root.className = 'sm-popup';
            var heading = document.createElement('div'); heading.className = 'sm-popup-title'; heading.textContent = title;
            root.appendChild(heading);
            if (body) { var b = document.createElement('div'); b.className = 'sm-popup-body'; b.textContent = body; root.appendChild(b); }
            popupRows(root, rows, properties);
            return root;
        }
        // config.popupLayers (optional) maps a project layer's other MapLibre
        // layers, such as a polygon's outline, to the id its popups are under.
        function popupAt(layerId, feature) {
            var list = config.popups[layerId] || config.popups[(config.popupLayers || {})[layerId]];
            return list && feature && typeof feature.id === 'number' ? list[feature.id] : null;
        }
        function setupPopups() {
            var ids = Object.keys(config.popups || {}).concat(Object.keys(config.popupLayers || {})).filter(function (id) { return map.getLayer(id); });
            if (ids.length === 0) return;
            var tooltip = new maplibregl.Popup({ closeButton: false, closeOnClick: false, className: 'sm-tooltip', offset: 12 });
            map.on('click', function (e) {
                var hits = map.queryRenderedFeatures(e.point, { layers: ids });
                for (var i = 0; i < hits.length; i++) {
                    var entry = popupAt(hits[i].layer.id, hits[i]);
                    if (entry && entry.t !== undefined) {
                        tooltip.remove();
                        new maplibregl.Popup({ maxWidth: '320px' }).setLngLat(e.lngLat).setDOMContent(popupElement(entry.t, entry.b, entry.r, hits[i].properties)).addTo(map);
                        return;
                    }
                }
            });
            map.on('mousemove', function (e) {
                var hits = map.queryRenderedFeatures(e.point, { layers: ids });
                var entry = null;
                for (var i = 0; i < hits.length && !entry; i++) {
                    var candidate = popupAt(hits[i].layer.id, hits[i]);
                    if (candidate && (candidate.ht !== undefined || candidate.t !== undefined)) entry = candidate;
                }
                map.getCanvas().style.cursor = entry ? 'pointer' : '';
                if (entry && entry.ht !== undefined) {
                    tooltip.setLngLat(e.lngLat).setDOMContent(popupElement(entry.ht, null, entry.hr)).addTo(map);
                } else {
                    tooltip.remove();
                }
            });
            // Moving straight onto a chapter card fires no further map
            // mousemove, so clear the tooltip when the pointer leaves the map.
            map.on('mouseout', function () {
                map.getCanvas().style.cursor = '';
                tooltip.remove();
            });
        }
`,Nt=`        .sm-popup { font-size: 12px; line-height: 1.4; max-width: 300px; color: #222; }
        .sm-popup-title { font-weight: 600; margin: 0 16px 6px 0; }
        .sm-popup-body { white-space: pre-wrap; }
        .sm-popup-row { display: flex; gap: 6px; padding: 2px 0; border-top: 1px solid rgba(127,127,127,0.2); }
        .sm-popup-label { flex: 0 0 40%; color: #666; overflow-wrap: anywhere; }
        .sm-popup-value { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
        .sm-popup-value img { display: block; max-width: 100%; max-height: 200px; border-radius: 2px; }
        .sm-tooltip .maplibregl-popup-content { pointer-events: none; }
`;function Oo(e,t,r){const n=r?`
    <script src='https://unpkg.com/@geomatico/maplibre-cog-protocol@0.10.0/dist/index.js' integrity='${At}' crossorigin='anonymous'><\/script>`:"",i=P(e,4);return`<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset='utf-8' />
    <title>${zt(String(e.title||"Story Map"))}</title>
    <meta name='viewport' content='initial-scale=1,maximum-scale=1,user-scalable=no' />
    <!-- SRI hashes are pinned to the versions above; update both together. -->
    <script src='https://unpkg.com/maplibre-gl@5.24.0/dist/maplibre-gl.js' integrity='sha384-5+cfbwT0iiub6VsQAdn6yz16nr6sDiQoHx6tm4O8OVYXHYOxcffFmCJBL0dgdvGp' crossorigin='anonymous'><\/script>
    <link href='https://unpkg.com/maplibre-gl@5.24.0/dist/maplibre-gl.css' rel='stylesheet' integrity='sha384-uTttxo/aOKbdE5RlD/SPzSDoDmNvGlUYPjONi2MN/b7c9HPSvW07OIuyP7uL6jxK' crossorigin='anonymous' />
    <script src="https://unpkg.com/scrollama@3.2.0/build/scrollama.js" integrity="sha384-cQr5Cx9W8UDNyE09swPH4QMork1pq5sHUzY32DbxJ/WpWFSpr2MG8FGs/3pMjp2S" crossorigin="anonymous"><\/script>${n}
    <style>
        body { margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
        a, a:hover, a:visited { color: #0071bc; }
        #map { top: 0; height: 100vh; width: 100vw; position: fixed; }
        #header { margin: auto; width: 100%; position: relative; z-index: 5; }
        #header h1, #header h2, #header p { margin: 0; padding: 2vh 2vw; text-align: center; }
        #footer { width: 100%; min-height: 5vh; padding: 2vh 0; text-align: center; line-height: 25px; font-size: 13px; position: relative; z-index: 5; }
        #features { padding-top: 10vh; padding-bottom: 10vh; }
        .hidden { visibility: hidden; }
        .centered { width: 50vw; margin: 0 auto; }
        .lefty { width: 33vw; margin-left: 5vw; }
        .righty { width: 33vw; margin-left: 62vw; }
        .fully { width: 100%; margin: auto; }
        .light { color: #444; background-color: #fafafa; }
        .dark { color: #fafafa; background-color: #444; }
        .step { padding-bottom: 50vh; opacity: 0.25; transition: opacity 0.3s; }
        .step.active { opacity: 0.95; }
        /* Start/closing slides are empty full-height scroll targets (#998). */
        .sm-slide-step { min-height: 90vh; padding-bottom: 0; }
        /* Solid cover painted over the map for a blank/black slide; below the
           nav, and pointer-events:none so the page still scrolls. */
        #slide-cover { position: fixed; inset: 0; z-index: 15; display: none; pointer-events: none; }
        /* The start slide keeps the story's title block, above its cover. */
        #header.sm-over-cover { z-index: 16; }
        .sm-card { position: relative; display: flex; flex-direction: column; max-height: 70vh; line-height: 22px; font-size: 14px; border-radius: 6px; box-shadow: 0 6px 20px rgba(0,0,0,0.25); overflow: hidden; }
        .sm-bar { display: flex; align-items: center; gap: 6px; padding: 7px 10px; cursor: move; user-select: none; touch-action: none; font-weight: 600; font-size: 13px; border-bottom: 1px solid rgba(127,127,127,0.25); }
        .sm-grip { opacity: 0.5; flex-shrink: 0; }
        .sm-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .sm-body { flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 14px 18px; }
        .sm-body p { margin: 0; }
        .sm-body img { width: 100%; max-height: 38vh; object-fit: cover; border-radius: 2px; }
        .sm-resize { position: absolute; right: 0; bottom: 0; width: 18px; height: 18px; cursor: nwse-resize; touch-action: none; }
        .sm-resize::after { content: ''; position: absolute; right: 4px; bottom: 4px; width: 7px; height: 7px; border-right: 2px solid currentColor; border-bottom: 2px solid currentColor; opacity: 0.5; }
        #nav { position: fixed; left: 12px; top: 52px; max-height: calc(100vh - 64px); width: 220px; overflow-y: auto; z-index: 20; border-radius: 6px; padding: 6px; box-shadow: 0 4px 16px rgba(0,0,0,0.3); font-size: 13px; }
        #nav.dark { background: rgba(40,40,40,0.85); color: #fafafa; }
        #nav.light { background: rgba(250,250,250,0.92); color: #444; }
        #nav.hidden-nav { display: none; }
        /* Toggle button for the chapter list (#995). */
        #nav-toggle { position: fixed; left: 12px; top: 12px; z-index: 21; width: 32px; height: 32px; border: none; border-radius: 6px; cursor: pointer; display: flex; align-items: center; justify-content: center; font-size: 16px; box-shadow: 0 4px 16px rgba(0,0,0,0.3); }
        #nav-toggle.dark { background: rgba(40,40,40,0.85); color: #fafafa; }
        #nav-toggle.light { background: rgba(250,250,250,0.92); color: #444; }
        .nav-item { display: flex; gap: 8px; align-items: center; padding: 7px 9px; border-radius: 4px; cursor: pointer; }
        .nav-item:hover { background: rgba(127,127,127,0.18); }
        .nav-item.active { background: rgba(63,177,206,0.22); font-weight: 600; }
        .nav-num { width: 20px; height: 20px; border-radius: 50%; background: rgba(127,127,127,0.3); display: inline-flex; align-items: center; justify-content: center; font-size: 11px; flex-shrink: 0; }
        .nav-item.active .nav-num { background: #3fb1ce; color: #fff; }
        .nav-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        /* Keep the nav toggle reachable on small screens so the chapter list
           stays discoverable; only cap the pane width to the viewport. */
        @media (max-width: 750px) { .centered, .lefty, .righty, .fully { width: 90vw; margin: 0 auto; } #nav { width: auto; max-width: calc(100vw - 24px); } }
        /* While the chapter list is open, start left-hand and full-width cards
           past it (12px inset + 220px list + 12px gap) so the list never covers
           a card's title (#3477). Small screens keep the centered column. */
        @media (min-width: 751px) {
            body.sm-nav-open .lefty { margin-left: max(5vw, 244px); }
            body.sm-nav-open .fully { margin-left: 244px; width: calc(100% - 244px); }
        }
        .maplibregl-canvas-container.maplibregl-touch-zoom-rotate.maplibregl-touch-drag-pan,
        .maplibregl-canvas-container.maplibregl-touch-zoom-rotate.maplibregl-touch-drag-pan .maplibregl-canvas { touch-action: unset; }
        #inset-map { position: fixed; width: 180px; height: 180px; border: 2px solid rgba(255, 255, 255, 0.8); border-radius: 4px; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.3); z-index: 10; }
        #inset-map.top-left { top: 10px; left: 10px; }
        #inset-map.top-right { top: 10px; right: 10px; }
        #inset-map.bottom-left { bottom: 30px; left: 10px; }
        #inset-map.bottom-right { bottom: 30px; right: 10px; }
        /* The story column scrolls over the fixed map; let clicks outside the
           cards reach the map so feature popups open (#2597). Wheel and touch
           scrolling still move the page. */
        #story { pointer-events: none; }
        #header, #footer, .sm-card { pointer-events: auto; }
${Nt}        .inset-marker { width: 12px; height: 12px; background-color: #ff6b6b; border: 2px solid white; border-radius: 50%; box-shadow: 0 2px 4px rgba(0, 0, 0, 0.3); }
    </style>
</head>

<body>
    <div id="map"></div>
    <div id="story"></div>

    <script>
        var config = ${i};
    <\/script>
    <script>
        var layerTypes = {
            'fill': ['fill-opacity'],
            'line': ['line-opacity'],
            'circle': ['circle-opacity', 'circle-stroke-opacity'],
            'symbol': ['icon-opacity', 'text-opacity'],
            'raster': ['raster-opacity'],
            'fill-extrusion': ['fill-extrusion-opacity'],
            'heatmap': ['heatmap-opacity'],
            'hillshade': ['hillshade-exaggeration']
        };
        var alignments = { 'left': 'lefty', 'center': 'centered', 'right': 'righty', 'full': 'fully' };

        function getLayerPaintType(layer) { var sl = map.getLayer(layer); return sl ? layerTypes[sl.type] : null; }
        // Mirrors scaleStoryOpacity in storymap-export.ts; keep the two in step.
        function scaleOpacity(base, opacity) {
            if (base === undefined || base === null) return opacity;
            if (typeof base === 'number') return base * opacity;
            if (opacity === 1) return base;
            var scale = function (output) { return typeof output === 'number' ? output * opacity : ['*', output, opacity]; };
            if (Array.isArray(base) && base[0] === 'step' && Array.isArray(base[1]) && base[1][0] === 'zoom') {
                var out = ['step', base[1], scale(base[2])];
                for (var i = 3; i < base.length; i += 2) out.push(base[i], scale(base[i + 1]));
                return out;
            }
            return scale(base);
        }
        function fadeLayer(id, opacity, duration) {
            if (!map.getLayer(id)) return;
            var paintProps = getLayerPaintType(id);
            if (!paintProps) return;
            var base = (config.fadeBase && config.fadeBase[id]) || {};
            paintProps.forEach(function (prop) {
                if (duration) {
                    map.setPaintProperty(id, prop + '-transition', { duration: duration });
                }
                // Hillshade exaggeration is not an opacity the style scales.
                var value = /-opacity$/.test(prop) ? scaleOpacity(base[prop], opacity) : opacity;
                map.setPaintProperty(id, prop, value);
            });
        }
        // A layer's text labels live in a companion symbol layer that fades with it.
        function setLayerOpacity(layer) {
            fadeLayer(layer.layer, layer.opacity, layer.duration);
            fadeLayer(layer.layer + config.labelLayerSuffix, layer.opacity, layer.duration);
        }
${Pt}
        var story = document.getElementById('story');
        var features = document.createElement('div');
        features.setAttribute('id', 'features');
        var header = document.createElement('div');

        if (config.title) { var t = document.createElement('h1'); t.innerText = config.title; header.appendChild(t); }
        if (config.subtitle) { var s = document.createElement('h2'); s.innerText = config.subtitle; header.appendChild(s); }
        if (config.byline) { var b = document.createElement('p'); b.innerText = config.byline; header.appendChild(b); }
        if (header.children.length > 0) { header.classList.add(config.theme); header.setAttribute('id', 'header'); story.appendChild(header); }

        function makeDraggable(handle, card) {
            var dx = 0, dy = 0;
            handle.addEventListener('pointerdown', function (e) {
                e.preventDefault();
                var sx = e.clientX, sy = e.clientY, bx = dx, by = dy;
                function move(ev) { dx = bx + (ev.clientX - sx); dy = by + (ev.clientY - sy); card.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; }
                function up() { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); }
                window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
            });
            handle.addEventListener('dblclick', function () { dx = 0; dy = 0; card.style.transform = ''; });
        }
        function makeResizable(handle, card) {
            handle.addEventListener('pointerdown', function (e) {
                e.preventDefault(); e.stopPropagation();
                var sx = e.clientX, sy = e.clientY, r = card.getBoundingClientRect(), bw = r.width, bh = r.height;
                function move(ev) { card.style.width = Math.max(200, bw + (ev.clientX - sx)) + 'px'; card.style.height = Math.max(120, bh + (ev.clientY - sy)) + 'px'; }
                function up() { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); }
                window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
            });
        }

        // Optional intro/outro slides are empty full-height scroll targets;
        // their treatment (cover or camera) is applied on enter (#998).
        function makeSlideStep(id) {
            var s = document.createElement('div');
            s.className = 'step sm-slide-step';
            s.setAttribute('id', id);
            return s;
        }
        if (config.startSlide && config.startSlide !== 'none') features.appendChild(makeSlideStep(config.startStepId));

        config.chapters.forEach(function (record, idx) {
            var container = document.createElement('div');
            container.setAttribute('id', record.id);
            container.classList.add('step');
            container.classList.add(alignments[record.alignment] || 'centered');
            // Don't pre-activate chapter 1 when a start slide opens the story, so
            // its active state isn't shown during the intro slide (#998 review).
            if (idx === 0 && !(config.startSlide && config.startSlide !== 'none')) container.classList.add('active');
            if (record.hidden) container.classList.add('hidden');

            var card = document.createElement('div');
            card.className = 'sm-card ' + config.theme;

            var bar = document.createElement('div');
            bar.className = 'sm-bar';
            var grip = document.createElement('span'); grip.className = 'sm-grip'; grip.textContent = '☰';
            var barTitle = document.createElement('span'); barTitle.className = 'sm-title'; barTitle.innerText = record.title || ('Chapter ' + (idx + 1));
            bar.appendChild(grip); bar.appendChild(barTitle);
            makeDraggable(bar, card);
            card.appendChild(bar);

            var body = document.createElement('div');
            body.className = 'sm-body';
            if (record.image) { var img = new Image(); img.src = record.image; body.appendChild(img); }
            if (record.description) { var p = document.createElement('p'); p.innerHTML = record.description; body.appendChild(p); }
            card.appendChild(body);

            var rz = document.createElement('div'); rz.className = 'sm-resize';
            makeResizable(rz, card);
            card.appendChild(rz);

            container.appendChild(card);
            features.appendChild(container);
        });
        if (config.endSlide && config.endSlide !== 'none') features.appendChild(makeSlideStep(config.endStepId));
        story.appendChild(features);

        // Navigation pane: list chapters and jump to one on click.
        var nav = document.createElement('div');
        nav.id = 'nav';
        nav.className = config.theme;
        config.chapters.forEach(function (record, idx) {
            var item = document.createElement('div');
            item.className = 'nav-item' + ((idx === 0 && !(config.startSlide && config.startSlide !== 'none')) ? ' active' : '');
            item.setAttribute('data-id', record.id);
            var num = document.createElement('span'); num.className = 'nav-num'; num.innerText = (idx + 1);
            var t = document.createElement('span'); t.className = 'nav-title'; t.innerText = record.title || ('Chapter ' + (idx + 1));
            item.appendChild(num); item.appendChild(t);
            item.addEventListener('click', function () {
                var c = document.getElementById(record.id);
                var card = c && c.querySelector('.sm-card');
                (card || c).scrollIntoView({ block: 'center' });
            });
            nav.appendChild(item);
        });
        document.body.appendChild(nav);
        var navItems = nav.querySelectorAll('.nav-item');

        // Toggle button so the chapter list can be opened/closed; it starts
        // collapsed for a "discoverable chapters" story (#995).
        var navToggle = document.createElement('button');
        navToggle.id = 'nav-toggle';
        navToggle.className = config.theme;
        navToggle.type = 'button';
        navToggle.title = config.navToggleLabel;
        navToggle.setAttribute('aria-label', config.navToggleLabel);
        // aria-pressed mirrors the in-app presenter so assistive tech announces
        // whether the chapter list is open (#995). It is true when the nav shows.
        navToggle.setAttribute('aria-pressed', config.hideChapterNav ? 'false' : 'true');
        navToggle.textContent = '☰';
        navToggle.addEventListener('click', function () {
            var nowHidden = nav.classList.toggle('hidden-nav');
            document.body.classList.toggle('sm-nav-open', !nowHidden);
            navToggle.setAttribute('aria-pressed', nowHidden ? 'false' : 'true');
        });
        document.body.appendChild(navToggle);
        if (config.hideChapterNav) nav.classList.add('hidden-nav');
        else document.body.classList.add('sm-nav-open');

        // Solid cover for a blank/black start or closing slide (#998).
        var cover = document.createElement('div');
        cover.id = 'slide-cover';
        document.body.appendChild(cover);
        function slideBg(mode) {
            if (mode === 'black') return '#000000';
            if (mode === 'blank') return config.theme === 'light' ? '#fafafa' : '#444444';
            return null;
        }

        var footer = document.createElement('div');
        if (config.footer) { var f = document.createElement('p'); f.innerHTML = config.footer; footer.appendChild(f); }
        if (footer.children.length > 0) { footer.classList.add(config.theme); footer.setAttribute('id', 'footer'); story.appendChild(footer); }

        // Apply the start slide's initial state during DOM construction (before
        // map load) so a slow style/tile load can't flash the story footer or an
        // uncovered map on the start slide (#998 review). The start slide is the
        // story's opening screen, so its title block stays, above the cover.
        if (config.startSlide && config.startSlide !== 'none') {
            var startHeaderEl = document.getElementById('header');
            if (startHeaderEl) startHeaderEl.classList.add('sm-over-cover');
            var startFooterEl = document.getElementById('footer');
            if (startFooterEl) startFooterEl.classList.add('hidden');
            var startBg = slideBg(config.startSlide);
            if (startBg) { cover.style.background = startBg; cover.style.display = 'block'; }
        }

        // Shape right-to-left scripts (Arabic, Hebrew, Persian, …) correctly so
        // basemap labels are not rendered reversed. Lazy-loaded, so it only
        // downloads when an RTL label is actually encountered. The URL is loaded
        // by a Web Worker via importScripts(), which (unlike a <script> tag)
        // cannot carry an SRI integrity hash; we pin the exact version instead,
        // matching the CDN trust already extended to maplibre-gl/scrollama above.
        if (maplibregl.getRTLTextPluginStatus?.() === 'unavailable') {
            // MapLibre GL v4+ signature is (url, lazy?) returning a Promise; the
            // lazy flag is the SECOND arg, and the Promise must be caught.
            maplibregl.setRTLTextPlugin('https://unpkg.com/@mapbox/mapbox-gl-rtl-text@0.4.0/dist/mapbox-gl-rtl-text.js', true).catch(function (e) { console.error('[GeoLibre] RTL plugin failed', e); });
        }

        // For a global start slide, open the map (and inset/markers) at the
        // global view rather than chapter 0, so a slow style/tile load doesn't
        // flash chapter 0's view before the load handler flies out (#998 review).
        var openLocation = config.startSlide === 'global' ? config.globalView : config.chapters[0].location;

        // Read Cloud Optimized GeoTIFF layers straight from their URL (#2597).
        if (typeof MaplibreCOGProtocol !== 'undefined') {
            maplibregl.addProtocol('cog', MaplibreCOGProtocol.cogProtocol);
        }

        var map = new maplibregl.Map({
            container: 'map',
            style: config.style,
            center: openLocation.center,
            zoom: openLocation.zoom,
            bearing: openLocation.bearing,
            pitch: openLocation.pitch,
            interactive: false
        });

        var insetMap = null, insetMarker = null;
        if (config.inset) {
            var insetContainer = document.createElement('div');
            insetContainer.id = 'inset-map';
            insetContainer.classList.add(config.insetPosition || 'bottom-left');
            document.body.appendChild(insetContainer);
            insetMap = new maplibregl.Map({ container: 'inset-map', style: config.insetStyle, center: openLocation.center, zoom: config.insetZoom || 1, interactive: false, attributionControl: false });
            var markerEl = document.createElement('div');
            markerEl.className = 'inset-marker';
            insetMarker = new maplibregl.Marker({ element: markerEl }).setLngLat(openLocation.center).addTo(insetMap);
            // The global overview shows no marker; hide it immediately.
            if (config.startSlide === 'global') insetMarker.getElement().style.visibility = 'hidden';
        }

        var marker = null;
        if (config.showMarkers) {
            marker = new maplibregl.Marker({ color: config.markerColor });
            marker.setLngLat(openLocation.center).addTo(map);
            if (config.startSlide === 'global') marker.getElement().style.visibility = 'hidden';
        }

${Rt}
        var scroller = scrollama();
        var cameraToken = 0;
        // Set once the start slide is initialized synchronously on load, so the
        // first (redundant) Scrollama enter for it is skipped (#998 review).
        var startSlideInitialized = false;

        map.once('load', function () {
            // Match the in-app projection (globe by default) so the exported
            // story does not silently fall back to 2D Mercator (#917).
            try {
                map.setProjection({ type: config.projection || 'globe' });
            } catch (e) {
                console.error('[GeoLibre] projection failed', e);
            }
            // Register the baked marker sprites. Symbol layers added below lay
            // out again once their image arrives, so no need to wait (#2597).
            Object.keys(config.markerImages || {}).forEach(function (id) {
                var entry = config.markerImages[id];
                var img = new Image();
                img.onload = function () {
                    if (!map.hasImage(id)) map.addImage(id, img, { pixelRatio: entry.pixelRatio });
                };
                img.src = entry.url;
            });
${t}
            setupPopups();

            // Drive a start/closing slide (#998): blank/black paint a solid
            // cover over the map; global zooms out; "adjacent" previews the
            // first chapter (start) or holds the last chapter (end) with the
            // text hidden.
            // Hide/show the map (and inset) markers. The "global" overview slide
            // is a clean world view, so its marker is hidden; chapters and the
            // adjacent preview keep theirs.
            function setMarkersVisible(visible) {
                var value = visible ? '' : 'hidden';
                if (marker) marker.getElement().style.visibility = value;
                if (insetMarker) insetMarker.getElement().style.visibility = value;
            }

            // Hide/show the story title/byline/footer chrome, matching the
            // in-app presenter. Slides carry no chapter text: the closing slide
            // hides the header and footer, while the start slide keeps the
            // title block (raised above a blank/black cover) and hides the footer.
            function setChromeHidden(hidden, keepTitle) {
                var headerEl = document.getElementById('header');
                var footerEl = document.getElementById('footer');
                if (headerEl) {
                    headerEl.classList.toggle('hidden', hidden && !keepTitle);
                    headerEl.classList.toggle('sm-over-cover', hidden && !!keepTitle);
                }
                if (footerEl) footerEl.classList.toggle('hidden', hidden);
            }

            function enterSlide(mode, isStart) {
                navItems.forEach(function (it) { it.classList.remove('active'); });
                map.stop();
                ++cameraToken;
                setChromeHidden(true, isStart);
                var bg = slideBg(mode);
                if (bg) { cover.style.background = bg; cover.style.display = 'block'; return; }
                cover.style.display = 'none';
                // The export never ships with zero chapters (buildStoryMapHtml
                // throws first), but fall back to the global view defensively so
                // an "adjacent" slide can never read an undefined location.
                var adjacent = isStart
                    ? config.chapters[0]
                    : config.chapters[config.chapters.length - 1];
                var loc = mode === 'global'
                    ? config.globalView
                    : ((adjacent && adjacent.location) || config.globalView);
                map.flyTo(loc);
                // Global overview shows no marker; adjacent preview keeps it.
                if (mode === 'global') {
                    setMarkersVisible(false);
                } else {
                    setMarkersVisible(true);
                    if (config.showMarkers && marker) marker.setLngLat(loc.center);
                    if (insetMap && insetMarker) { insetMap.setCenter(loc.center); insetMarker.setLngLat(loc.center); }
                }
            }

            scroller.setup({ step: '.step', offset: 0.5 })
                .onStepEnter(function (response) {
                    var id = response.element.id;
                    response.element.classList.add('active');
                    if (id === config.startStepId || id === config.endStepId) {
                        // Skip the redundant first enter for the start slide that
                        // was already initialized synchronously on load, so
                        // global/adjacent modes don't fly the camera twice.
                        if (id === config.startStepId && startSlideInitialized) {
                            startSlideInitialized = false;
                            return;
                        }
                        enterSlide(id === config.startStepId ? config.startSlide : config.endSlide, id === config.startStepId);
                        return;
                    }
                    cover.style.display = 'none';
                    setChromeHidden(false);
                    var idx = config.chapters.findIndex(function (c) { return c.id === id; });
                    var chapter = config.chapters[idx];
                    if (!chapter) return;
                    navItems.forEach(function (it) { it.classList.toggle('active', it.getAttribute('data-id') === id); });
                    // Cancel any in-progress move (e.g. a prior chapter's rotation)
                    // and bump the token so its pending moveend handler is ignored.
                    map.stop();
                    var token = ++cameraToken;
                    map[chapter.mapAnimation || 'flyTo'](chapter.location);
                    // Re-show the marker in case a preceding global slide hid it.
                    setMarkersVisible(true);
                    if (config.showMarkers && marker) marker.setLngLat(chapter.location.center);
                    if (insetMap && insetMarker) { insetMap.setCenter(chapter.location.center); insetMarker.setLngLat(chapter.location.center); }
                    if (chapter.onChapterEnter.length > 0) chapter.onChapterEnter.forEach(setLayerOpacity);
                    if (chapter.rotateAnimation) {
                        map.once('moveend', function () {
                            if (token !== cameraToken) return;
                            var bearing = map.getBearing();
                            map.rotateTo(bearing + 180, { duration: 30000, easing: function (t) { return t; } });
                        });
                    }
                })
                .onStepExit(function (response) {
                    response.element.classList.remove('active');
                    var chapter = config.chapters.find(function (c) { return c.id === response.element.id; });
                    if (!chapter) return;
                    if (chapter.onChapterExit.length > 0) chapter.onChapterExit.forEach(setLayerOpacity);
                });

            // Set the start slide's camera deterministically on load, mirroring
            // the in-app presenter's first step (#998). This runs synchronously
            // before Scrollama's first (async) onStepEnter fires for the in-view
            // start slide, so the flag below skips that redundant second enter
            // (which would otherwise fly the camera twice for global/adjacent).
            if (config.startSlide && config.startSlide !== 'none') {
                enterSlide(config.startSlide, true);
                startSlideInitialized = true;
            }
        });

        window.addEventListener('resize', scroller.resize);
    <\/script>
</body>

</html>
`}function zt(e){return e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}var _o="::label";function Ft(e,t=[]){return Ee(e,t).filter(r=>r.visible)}function $o(e){return!!e&&typeof e=="object"&&e.type==="FeatureCollection"&&Array.isArray(e.features)}function jo(e,t){const r=new Map(t.map(o=>[o.id,o]));let n=!1;const i=e.layers.map(o=>{if(o.type!=="geojson"||z(o,{cache:!0}))return o;const a=o.metadata?.embeddedGeoJSON,s=$o(a)?a:z(r.get(o.id));return s?(n=!0,{...o,geojson:s}):o});return n?{...e,layers:i}:e}function Bo(e,t){const r=Jt({identify:t})?.identify;return r===void 0?e:{...e,interaction:{...e.interaction,identify:r}}}function Vo(e,t,r){return e.filter(n=>!n.hidden&&(n.standalone||t.has(n.id))).map(n=>({name:n.name,shape:n.shape,color:n.rows.length===0&&!n.gradient?n.headerSwatch?.color??null:null,...n.fieldLabel?{caption:n.fieldLabel}:{},rows:n.rows.filter(i=>!i.hidden).map(i=>({label:i.label,color:i.color,shape:i.shape,...i.size!==void 0?{size:i.size}:{}})),gradient:n.gradient?{colors:n.gradient.colors,min:n.gradient.minLabel??r.low,max:n.gradient.maxLabel??r.high}:null,opacity:n.opacity}))}function Go(e){const t=Cr(Er(e.project)),r=e.markerImages??{},n=t.mapView,i={zoom:n.zoom,locale:ke()},o=[],a=[],s={},l={},d={},u=[];let p=!1;const m=new Set;for(const y of Ft(t.layers,t.layerGroups??[])){const f=Et(y),c=Tt(f,r[f.id]);if(!c){o.push(f.name);continue}m.add(f.id);const h=Ct(Uo(f,t.interaction?.identify),i);h&&(s[f.id]=h,c.source.generateId=!0),typeof c.source.url=="string"&&c.source.url.startsWith("cog://")&&(p=!0);const b=r[f.id];c.layerSpec.type==="symbol"&&b&&(d[de(f.id)]={url:b.dataUrl,pixelRatio:b.pixelRatio});const v={layerOpacity:f.opacity},x=`${f.id}-source`;u.push(`            map.addSource(${P(x)}, ${P(c.source)});`);const E=Do(f,c,b);if(E.unclustered&&a.push(f.name),E.specs.forEach((C,M)=>{const L=M===0?f.id:`${f.id}::${C.type}`;M>0&&h&&(l[L]=f.id);const S={...C,id:L,source:x};u.push(`            addProjectLayer(${P(S)}, ${P(f.beforeId??null)});`)}),c.labelSpec){const C={...c.labelSpec,id:`${f.id}${_o}`,source:x,paint:D(c.labelSpec.paint,["text-opacity"],v)};u.push(`            addLabelLayer(${P(C)});`)}}const g=t.preferences?.map?.projection??"globe";return{html:qo({style:t.basemapVisible!==!1&&t.basemapStyleUrl?t.basemapStyleUrl:Lt,projection:g,view:{center:n.center,zoom:n.zoom,bearing:n.bearing,pitch:n.pitch},labelGlyphs:Mt,markerImages:d,popups:s,popupLayers:l,legend:Wo(e.legend,m)},u.join(`
`),{title:e.title,lang:e.lang,usesCog:p}),skippedLayers:o,unclusteredLayers:a}}function Do(e,t,r){const n={layerOpacity:e.opacity},i=t.source.type==="geojson"?t.source.data:null;if(e.type!=="geojson"||!i)return{specs:[{...t.layerSpec,...Ho(e),paint:D(t.layerSpec.paint,K(t.layerSpec.type),n)}],unclustered:!1};const{style:o}=Le({...e,visible:!0},i),a=[];for(const s of o.layers){const{id:l,source:d,layout:u,...p}=s,{visibility:m,...g}=u??{};if(!(p.type==="symbol"&&g["text-field"]!==void 0)){if(p.type==="circle"&&t.layerSpec.type==="symbol"&&r){a.push({...t.layerSpec,...p.minzoom!==void 0?{minzoom:p.minzoom}:{},...p.maxzoom!==void 0?{maxzoom:p.maxzoom}:{},...p.filter!==void 0?{filter:p.filter}:{},paint:D(t.layerSpec.paint,K("symbol"),n)});continue}a.push(Object.keys(g).length>0?{...p,layout:g}:p)}}return{specs:a,unclustered:w(e.style,"pointRenderer")==="cluster"&&a.length>0&&a.every(s=>s.type==="circle"||s.type==="symbol")}}function Uo(e,t){const r=t===void 0||t==="all"||(Array.isArray(t)?t.includes(e.id):t===e.id),n=e.popup??{};return{...e,popup:r?n:{...n,click:!1}}}function Wo(e,t){if(!e)return null;const r=Vo(e.entries,t,e);return r.length>0?{title:e.title,entries:r}:null}function Ho(e){const t=(o,a)=>Number.isFinite(o)?Math.min(24,Math.max(0,o)):a,r=t(w(e.style,"minZoom"),0),n=t(w(e.style,"maxZoom"),24),i={};return Math.min(r,n)>0&&(i.minzoom=Math.min(r,n)),Math.max(r,n)<24&&(i.maxzoom=Math.max(r,n)),i}function Yo(e){return e&&/^[a-z]{2,3}(-[a-z0-9]{1,8})*$/i.test(e)?e:"en"}function qo(e,t,r){const n=r.usesCog?`
    <script src='https://unpkg.com/@geomatico/maplibre-cog-protocol@0.10.0/dist/index.js' integrity='${At}' crossorigin='anonymous'><\/script>`:"";return`<!DOCTYPE html>
<html lang="${Yo(r.lang)}">

<head>
    <meta charset='utf-8' />
    <title>${zt(r.title||"Map")}</title>
    <meta name='viewport' content='width=device-width, initial-scale=1' />
    <meta name='generator' content='GeoLibre' />
    <!-- SRI hashes are pinned to the versions above; update both together. -->
    <script src='https://unpkg.com/maplibre-gl@5.24.0/dist/maplibre-gl.js' integrity='sha384-5+cfbwT0iiub6VsQAdn6yz16nr6sDiQoHx6tm4O8OVYXHYOxcffFmCJBL0dgdvGp' crossorigin='anonymous'><\/script>
    <link href='https://unpkg.com/maplibre-gl@5.24.0/dist/maplibre-gl.css' rel='stylesheet' integrity='sha384-uTttxo/aOKbdE5RlD/SPzSDoDmNvGlUYPjONi2MN/b7c9HPSvW07OIuyP7uL6jxK' crossorigin='anonymous' />${n}
    <style>
        html, body { margin: 0; padding: 0; height: 100%; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
        #map { position: absolute; inset: 0; }
${Nt}        .gl-legend { position: absolute; left: 10px; bottom: 30px; z-index: 2; max-width: min(280px, calc(100vw - 20px)); max-height: calc(100% - 60px); overflow-y: auto; background: rgba(255,255,255,0.95); color: #222; border-radius: 6px; box-shadow: 0 2px 10px rgba(0,0,0,0.2); font-size: 12px; line-height: 1.35; }
        .gl-legend summary { cursor: pointer; padding: 8px 10px; font-weight: 600; font-size: 13px; }
        .gl-legend-body { padding: 0 10px 8px; }
        .gl-legend-entry { margin-top: 6px; }
        .gl-legend-name, .gl-legend-row { display: flex; align-items: center; gap: 6px; }
        .gl-legend-name { font-weight: 600; }
        .gl-legend-caption { color: #666; margin: 2px 0; }
        .gl-legend-row { padding: 1px 0 1px 4px; }
        .gl-swatch { flex: 0 0 auto; display: inline-block; width: 14px; height: 14px; border-radius: 2px; }
        .gl-swatch.circle { border-radius: 50%; }
        .gl-swatch.line { height: 3px; border-radius: 1px; }
        .gl-gradient { height: 10px; border-radius: 2px; margin-top: 4px; }
        .gl-gradient-ends { display: flex; justify-content: space-between; color: #666; }
    </style>
</head>

<body>
    <div id="map"></div>

    <script>
        var config = ${P(e,4)};
    <\/script>
    <script>
${Pt}
        // Layers keep the app's order: each goes on top of the last, or just
        // below its beforeId basemap layer (e.g. under the place labels).
        function addProjectLayer(spec, beforeId) {
            map.addLayer(spec, beforeId && map.getLayer(beforeId) ? beforeId : undefined);
        }
        // Legend: built with DOM nodes and textContent, never innerHTML, so
        // layer and class names are shown as text.
        function swatch(shape, color, opacity, size) {
            var el = document.createElement('span');
            el.className = 'gl-swatch ' + (shape || 'square');
            el.style.background = color;
            el.style.opacity = opacity;
            if (shape === 'circle' && size) { el.style.width = el.style.height = Math.min(28, Math.max(4, size * 2)) + 'px'; }
            if (shape === 'line' && size) { el.style.height = Math.min(10, Math.max(1, size)) + 'px'; }
            return el;
        }
        function buildLegend(legend) {
            var root = document.createElement('details');
            root.className = 'gl-legend';
            // Open on wide screens; a phone starts with the map uncovered.
            if (window.matchMedia('(min-width: 600px)').matches) root.open = true;
            var summary = document.createElement('summary');
            summary.textContent = legend.title;
            root.appendChild(summary);
            var body = document.createElement('div');
            body.className = 'gl-legend-body';
            legend.entries.forEach(function (entry) {
                var block = document.createElement('div');
                block.className = 'gl-legend-entry';
                var name = document.createElement('div');
                name.className = 'gl-legend-name';
                if (entry.color) name.appendChild(swatch(entry.shape, entry.color, entry.opacity));
                name.appendChild(document.createTextNode(entry.name));
                block.appendChild(name);
                if (entry.caption) {
                    var caption = document.createElement('div');
                    caption.className = 'gl-legend-caption';
                    caption.textContent = entry.caption;
                    block.appendChild(caption);
                }
                entry.rows.forEach(function (row) {
                    var line = document.createElement('div');
                    line.className = 'gl-legend-row';
                    line.appendChild(swatch(row.shape, row.color, entry.opacity, row.size));
                    line.appendChild(document.createTextNode(row.label));
                    block.appendChild(line);
                });
                if (entry.gradient) {
                    var bar = document.createElement('div');
                    bar.className = 'gl-gradient';
                    bar.style.background = 'linear-gradient(to right, ' + entry.gradient.colors.join(', ') + ')';
                    bar.style.opacity = entry.opacity;
                    block.appendChild(bar);
                    var ends = document.createElement('div');
                    ends.className = 'gl-gradient-ends';
                    var min = document.createElement('span'); min.textContent = entry.gradient.min;
                    var max = document.createElement('span'); max.textContent = entry.gradient.max;
                    ends.appendChild(min); ends.appendChild(max);
                    block.appendChild(ends);
                }
                body.appendChild(block);
            });
            root.appendChild(body);
            document.body.appendChild(root);
        }

        // Shape right-to-left scripts in basemap labels; loaded only when needed.
        if (maplibregl.getRTLTextPluginStatus?.() === 'unavailable') {
            maplibregl.setRTLTextPlugin('https://unpkg.com/@mapbox/mapbox-gl-rtl-text@0.4.0/dist/mapbox-gl-rtl-text.js', true).catch(function (e) { console.error('[GeoLibre] RTL plugin failed', e); });
        }
        // Read Cloud Optimized GeoTIFF layers straight from their URL.
        if (typeof MaplibreCOGProtocol !== 'undefined') {
            maplibregl.addProtocol('cog', MaplibreCOGProtocol.cogProtocol);
        }

        var map = new maplibregl.Map({
            container: 'map',
            style: config.style,
            center: config.view.center,
            zoom: config.view.zoom,
            bearing: config.view.bearing,
            pitch: config.view.pitch
        });
        map.addControl(new maplibregl.NavigationControl(), 'top-right');
        map.addControl(new maplibregl.ScaleControl(), 'bottom-right');
${Rt}
        map.once('load', function () {
            try {
                map.setProjection({ type: config.projection || 'globe' });
            } catch (e) {
                console.error('[GeoLibre] projection failed', e);
            }
            Object.keys(config.markerImages || {}).forEach(function (id) {
                var entry = config.markerImages[id];
                var img = new Image();
                img.onload = function () {
                    if (!map.hasImage(id)) map.addImage(id, img, { pixelRatio: entry.pixelRatio });
                };
                img.src = entry.url;
            });
${t}
            setupPopups();
        });
        if (config.legend) buildLegend(config.legend);
    <\/script>
</body>

</html>
`}async function Ot(e){const t={};return await Promise.all(e.map(async r=>{if(!(r.type!=="geojson"||!w(r.style,"markerEnabled")))try{const n=await Lr(r.style);if(!n)return;t[r.id]={dataUrl:n.canvas.toDataURL("image/png"),pixelRatio:n.pixelRatio,iconSize:Sr(r.style)}}catch{}})),t}async function _t(e,t,r=k.getState().layers){const n=jo(e,r),i=n.layerGroups??[],o=yt(Ee(n.layers,i),n.legend??ye,{locale:U.language,resolveColormapColors:en});return Go({project:n,title:t,lang:U.language,markerImages:await Ot(Ft(n.layers,i)),legend:{title:n.legend?.title||ye.title,entries:o,low:U.t("legendPanel.low"),high:U.t("legendPanel.high")}})}var $t=["navigation","fullscreen","compass","geolocate","globe","scale","attribution","logo"],jt=["bookmark","search","measure","minimap","print"],Bt="geolibre-script-map-control",Z=new Map;function Xo(e,t){Z.set(e,t)}function Jo(){return[...Z]}function Ko(e){pe(e)&&Z.delete(e)}function Zo(){Z.clear()}function pe(e){return $t.includes(e)}function Vt(e){return jt.includes(e)}function Qo(e){const t=k.getState();if(e==null)return t.setIdentifyLayer(null),null;const r=Array.isArray(e)?e:[e];if(r.length===0||r.some(i=>typeof i!="string"||!i))throw new Error('setIdentify: layerId must be a layer id, a list of layer ids, "all", or null');if(e==="all")return t.setIdentifyLayer(Kt),"all";const n=r.find(i=>!t.layers.some(o=>o.id===i));if(n!==void 0)throw new Error(`No layer with id "${n}"`);return t.setIdentifyState(Zt(r,t.layers.map(i=>i.id))),Gt()}function Gt(){const{identifyLayerId:e,identifyLayerIds:t}=k.getState();return e!=="__geolibre_identify_all_layers__"?e:t?[...t]:"all"}function ei(e){if(!e||typeof e!="object"||Array.isArray(e))return null;const t=e;return Object.keys(t).length>0?t:null}function Dt(e,t){if(typeof t!="string"||!/^https?:\/\//i.test(t))throw new Error(`${e}: url must be an http(s) URL string`);return t}function ti(e){let t;try{t=atob(e)}catch{throw new Error("addRasterBytes: data is not valid base64")}return Uint8Array.from(t,r=>r.charCodeAt(0))}function Ut(e){if(!e||typeof e!="object"||Array.isArray(e))return{};const t=e,r={};typeof t.bands=="string"&&(r.bands=t.bands),typeof t.colormap=="string"&&(r.colormap=t.colormap),typeof t.zoomTo=="boolean"&&(r.zoomTo=t.zoomTo),typeof t.beforeLayerId=="string"&&(r.beforeLayerId=t.beforeLayerId),(t.engine==="auto"||t.engine==="maplibre-gl-raster"||t.engine==="cog-tiler-wasm"||t.engine==="titiler")&&(r.engine=t.engine);for(const n of["rescaleMin","rescaleMax","nodata","opacity"]){const i=t[n];typeof i=="number"&&Number.isFinite(i)&&(r[n]=i)}return r}function ri(e){if(!e||typeof e!="object"||Array.isArray(e))return{};const t=e,r={};typeof t.attribution=="string"&&(r.attribution=t.attribution),typeof t.visible=="boolean"&&(r.visible=t.visible),(t.scheme==="xyz"||t.scheme==="tms")&&(r.scheme=t.scheme),typeof t.beforeLayerId=="string"&&(r.beforeLayerId=t.beforeLayerId),t.metadata&&typeof t.metadata=="object"&&!Array.isArray(t.metadata)&&(r.metadata=t.metadata);for(const i of["tileSize","minzoom","maxzoom","opacity"]){const o=t[i];typeof o=="number"&&Number.isFinite(o)&&(r[i]=o)}const n=t.bounds;return Array.isArray(n)&&n.length===4&&n.every(i=>typeof i=="number"&&Number.isFinite(i))&&(r.bounds=n),r}function _(e){return{get current(){return e()}}}function ni(e,t,r,n){const i=new File([t],n,{type:"image/tiff"});return ve(j(_(e)),i,{name:r})}function fe(e){return e.display_name||e.id.replace(/_/g," ")}async function me(){const[e,t]=await Promise.allSettled([Qr(),ar()]);e.status==="rejected"&&console.warn("[GeoLibre] Could not load Whitebox catalog snapshot:",e.reason),t.status==="rejected"&&console.warn("[GeoLibre] Could not enumerate WASM tool manifests:",t.reason);const r=e.status==="fulfilled"?e.value.filter(i=>!i.locked):[],n=t.status==="fulfilled"?t.value:[];return ir(r,n)}function ge(){return[...pr,...be,...or]}function N(e){const t=e.layerId;if(typeof t!="string"||!t)throw new Error("layerId must be a non-empty string");return t}function Q(e){if(!e||typeof e!="object")return null;const t=e;if(t.type==="FeatureCollection"&&Array.isArray(t.features))return t.features.length>0?Q(t.features[0]):null;if(t.type==="Feature")return Q(t.geometry);if(t.type==="Point"&&Array.isArray(t.coordinates)&&t.coordinates.length>=2&&Number.isFinite(t.coordinates[0])&&Number.isFinite(t.coordinates[1]))return{type:"Point",coordinates:[Number(t.coordinates[0]),Number(t.coordinates[1])]};if(t.type==="Polygon"&&Array.isArray(t.coordinates)&&t.coordinates.length>0){for(const r of t.coordinates){if(!Array.isArray(r)||r.length<4||!r.every(i=>Array.isArray(i)&&Number.isFinite(i[0])&&Number.isFinite(i[1])&&Math.abs(i[0])<=180&&Math.abs(i[1])<=90))return null;const n=r.at(-1);if(r[0][0]!==n[0]||r[0][1]!==n[1])return null}return t}if(t.type==="MultiPolygon"&&Array.isArray(t.coordinates)&&t.coordinates.length>0){const r=t.coordinates[0];if(Array.isArray(r)&&r.length>0)return Q({type:"Polygon",coordinates:r})}return null}function oi(e){const t=Wt(e);if(t.invalid||t.count===0)return null;const r=t.maxLon>180&&t.maxLon-t.minLon<360?t.maxLon-360:t.maxLon;return we([t.minLon,t.minLat,r,t.maxLat])}var he=new WeakMap;function ii(e){const{getController:t}=e;let r=null;const n=o=>{const a=o?he.get(o):void 0;o&&he.delete(o),a?.(),r&&r!==a&&r(),r=null},i={getView:()=>t()?.readView()??null,getCenter:()=>t()?.readView().center??null,getBounds:()=>t()?.readView().bbox??null,flyTo:o=>(t()?.flyTo(o),null),fitBounds:o=>(t()?.fitBounds(o.bounds),null),setView:o=>(k.getState().setMapView(o),null),focusLocation:o=>{if(o.clear===!0)return n(t()),{cleared:!0};const a=t();let s=typeof o.lat=="number"&&Number.isFinite(o.lat)?o.lat:null,l=typeof o.lon=="number"&&Number.isFinite(o.lon)?o.lon:null,d=we(o.bbox);const u=Q(o.geojson),p=typeof o.label=="string"?o.label:void 0;if(u?.type==="Polygon"){const f=oi(u);if(!f)throw new Error("Invalid focusLocation polygon");d??=f}if(u?.type==="Point")[l,s]=u.coordinates;else if(d&&(s===null||l===null)){const[f,c]=mr(d);l??=f,s??=c}if(s===null||l===null||Math.abs(s)>90||Math.abs(l)>180)throw new Error("focusLocation requires valid coordinates, bbox, or geojson");n(a);const m=gr(a,[l,s],d,u?.type==="Polygon"?u:void 0,typeof o.zoom=="number"?o.zoom:void 0,13,typeof o.pitch=="number"?o.pitch:void 0);let g=!1;const y=m?()=>{g||(g=!0,m())}:null;return r=y,a&&y&&he.set(a,y),{focused:!0,...p?{label:p}:{},center:[l,s],...d?{bbox:d}:{}}},identify:o=>{const a=o.lngLat,s=typeof o.layerId=="string"?o.layerId:void 0;return t()?.identifyFeatures(a,s)??[]},getLayerFeatures:o=>{const a=N(o),s=k.getState().layers.find(l=>l.id===a);if(!s)throw new Error(`No layer with id "${a}"`);return z(s)?.features??[]},getSelectedFeatures:()=>{const o=k.getState(),{selectedLayerId:a,selectedFeatureId:s}=o;if(!a||!s)return[];const l=o.layers.find(u=>u.id===a),d=(z(l)?.features??[]).find((u,p)=>String(u.id??p)===s);return d?[d]:[]},getDrawnFeatures:()=>{const o=[];for(const a of k.getState().layers)a.metadata.sourceKind==="geoeditor-sketches"&&o.push(...a.geojson?.features??[]);return o},listLayers:()=>k.getState().layers.map(o=>({id:o.id,name:o.name,type:o.type,visible:o.visible,opacity:o.opacity})),addGeoJsonLayer:o=>{const a=String(o.name??"GeoJSON"),s=o.geojson,l=k.getState().addGeoJsonLayer(a,s),d=ei(o.style);return d&&k.getState().setLayerStyle(l,d),l},addTileLayer:o=>{const a=Dt("addTileLayer",o.url),s=j(_(t));if(!s.addTileLayer)throw new Error("addTileLayer: not available in this app");return s.addTileLayer(String(o.name??"Tile layer"),a,ri(o.options))},addCogLayer:async o=>{const a=Dt("addCogLayer",o.url),s=j(_(t));if(!s.addCogLayer)throw new Error("addCogLayer: not available in this app");return s.addCogLayer(String(o.name??"COG"),a,Ut(o.options))},addRasterBytes:async o=>{if(typeof o.data!="string"||!o.data)throw new Error("addRasterBytes: data must be a base64-encoded GeoTIFF");const a=String(o.name??"Raster"),s=new File([ti(o.data)],`${a}.tif`,{type:"image/tiff"}),{colormap:l,rescaleMin:d,rescaleMax:u,nodata:p,opacity:m,beforeLayerId:g,zoomTo:y}=Ut(o.options);return ve(j(_(t)),s,{name:a,...g?{beforeId:g}:{},...y!==void 0?{zoomTo:y}:{},state:{...l!==void 0?{colormap:l}:{},...d!==void 0&&u!==void 0?{rescale:[[d,u]]}:{},...p!==void 0?{nodata:p}:{},...m!==void 0?{opacity:m}:{}}})},removeLayer:o=>(k.getState().removeLayer(N(o)),null),setVisibility:o=>(k.getState().setLayerVisibility(N(o),!!o.visible),null),setOpacity:o=>{const a=N(o),s=Number(o.opacity);if(!Number.isFinite(s))throw new Error("setOpacity: opacity must be a finite number");return k.getState().setLayerOpacity(a,Math.min(1,Math.max(0,s))),null},setStyle:o=>(k.getState().setLayerStyle(N(o),o.style),null),setLabels:o=>{const a=N(o),s=k.getState().layers.find(u=>u.id===a);if(!s)throw new Error(`No layer with id "${a}"`);const l=o.labels;if(!l||typeof l!="object"||Array.isArray(l))throw new Error("setLabels: labels must be an object");const d={...s.style.labels,...l};if(typeof d.minZoom=="number"&&typeof d.maxZoom=="number"&&d.minZoom>d.maxZoom)throw new Error(`setLabels: merged minZoom (${d.minZoom}) must be <= maxZoom (${d.maxZoom})`);return k.getState().setLayerStyle(a,{labels:d}),d},setFilter:o=>{const a=N(o);if(!k.getState().layers.find(l=>l.id===a))throw new Error(`No layer with id "${a}"`);let s=o.expression;if(typeof s=="string"){const l=s.trim();if(!l)s=null;else try{s=JSON.parse(l)}catch{throw new Error("setFilter: expression string is not valid JSON")}}if(s==null)return k.getState().setLayerFilterExpression(a,null),null;if(!Array.isArray(s))throw new Error("setFilter: expression must be a MapLibre expression array or null");if(s.length===0)return k.getState().setLayerFilterExpression(a,null),null;if(typeof s[0]!="string"||!s[0].trim())throw new Error("setFilter: expression must start with an operator string");return k.getState().setLayerFilterExpression(a,s),s},setRenderer:o=>{const a=o.renderer;if(a!=="maplibre"&&a!=="cesium"&&a!=="mapbox"&&a!=="arcgis")throw new Error(`setRenderer: renderer must be "maplibre", "cesium", "mapbox", or "arcgis", got ${JSON.stringify(a)}`);return k.getState().setPrimaryRenderer(a),a},setBasemap:o=>{const a=o.url;if(typeof a!="string"||!/^https?:\/\//i.test(a)&&!a.startsWith("/"))throw new Error("setBasemap: url must be an http(s) or root-relative URL string");return k.getState().setBasemapStyleUrl(a),null},setIdentify:o=>Qo(o.layerId),getIdentify:()=>Gt(),setControlVisible:o=>{const a=o.control,s=!!o.visible,l=o.options;if(l!==void 0&&(l===null||typeof l!="object"||Array.isArray(l)))throw new Error("setControlVisible: options must be an object");if(Vt(a)){const d=j(_(t));return s?l===void 0?d.openControlPanel(a):d.openControlPanel(a,l):d.closeControlPanel(a),s}if(l!==void 0)throw new Error("setControlVisible: options are only supported for measure and minimap");if(pe(a))return Xo(a,s),t()?.setBuiltInControlVisible(a,s),window.dispatchEvent(new CustomEvent(Bt,{detail:{control:a,visible:s}})),s;throw new Error(`setControlVisible: unknown control ${JSON.stringify(a)}; expected one of ${[...jt,...$t].join(", ")}`)},zoomToLayer:o=>{const a=N(o),s=k.getState().layers.find(l=>l.id===a);if(!s)throw new Error(`No layer with id "${a}"`);return t()?.fitLayer(s),null},listAlgorithms:()=>ge().map(o=>({id:o.id,name:o.name,group:o.group,description:o.description,parameters:o.parameters})),runAlgorithm:async o=>{const a=o.id,s=ge().find(m=>m.id===a);if(!s)throw new Error(`Unknown algorithm "${a}"`);const l=[],d=[],u=xe({kind:"algorithm",toolId:s.id,toolName:s.name,engine:"client",parameters:o.params??{}});let p=null;try{const{createDuckDbCapability:m}=await sn(async()=>{const{createDuckDbCapability:y}=await import("./duckdb-processing-DcHmnan1.js");return{createDuckDbCapability:y}},__vite__mapDeps([0,1,2,3,4])),g={layers:k.getState().layers,parameters:o.params??{},log:y=>{y.startsWith("Error:")&&(p=y.slice(6).trim()),l.push(y)},fitBounds:y=>t()?.fitBounds(y),addResultLayer:(y,f)=>{if(!f.features.length){l.push(`No features produced for "${y}"`);return}const c=k.getState().addGeoJsonLayer(y,f);u.addOutputLayer(y),d.push(c);const h=k.getState().layers.find(b=>b.id===c);h&&t()?.fitLayer(h)},duckdb:m(),viewportBounds:()=>t()?.readView()?.bbox??null};await dr(s,g)}catch(m){throw u.finish("error",m instanceof Error?m.message:String(m)),m}return p?u.finish("error",p):u.finish("success"),{logs:l,resultLayerIds:d}},listWhiteboxTools:async()=>(await me()).map(o=>({id:o.id,name:fe(o),category:o.category??o.taxonomy_category??"General",description:o.summary??"",parameters:o.params??[]})),runWhiteboxTool:async o=>{const a=String(o.id??""),s=(await me()).find(g=>g.id===a);if(!s)throw new Error(`Unknown Whitebox tool "${a}"`);const l=o.params??{},d={...l},u={},p=k.getState().layers;for(const g of s.params??[]){const y=Se(g);if(!y.endsWith("_in"))continue;const f=l[g.name],c=(Array.isArray(f)?f:[f]).map(v=>typeof v=="string"?p.find(x=>x.id===v):void 0);if(c.every(v=>!v))continue;if(c.some(v=>!v))throw new Error(`Not every layer supplied for "${g.name}" could be resolved`);const h=c.filter(v=>v!==void 0),b=[];for(const v of h){if(!br(v,g))throw new Error(`Layer "${v.name}" (${v.type}) cannot be used as ${y} for "${g.name}"`);if(y==="vector_in"){const x=z(v);if(!x)throw new Error(`Layer "${v.name}" has no in-memory GeoJSON for "${g.name}"`);b.push({name:v.name,kind:y,geojson:x})}else{const x=await yr(v,{maxBytes:sr(y==="raster_in"||y==="lidar_in"?y:"file_in"),inputName:g.name});if(!x)throw new Error(`Layer "${v.name}" is not fetchable for "${g.name}"`);b.push({name:v.name,kind:y,bytes:x})}}delete d[g.name],u[g.name]=b.length===1?b[0]:b}const m=xe({kind:"whitebox",toolId:s.id,toolName:fe(s),engine:"wasm",parameters:l});try{const g=await ur({tool_id:s.id,parameters:d,tool:s,layer_inputs:u,include_pro:!1,tier:"open"});if(g.status!=="succeeded")throw new Error(g.error||g.messages.join(`
`)||`Whitebox tool ${a} failed`);const y=[],f=[];for(const[c,h]of Object.entries(g.outputs)){const b=`${fe(s)} ${c.replace(/_/g," ")}`;if(h&&typeof h=="object"&&h.type==="FeatureCollection"){const v=k.getState().addGeoJsonLayer(b,h);y.push(v),m.addOutputLayer(b)}else if(h instanceof Uint8Array){const v=s.params?.find(E=>E.name===c),x=v?Se(v):"";if((x==="file_out"||x==="vector_out")&&!hr(h))f.push(`Output "${c}" (${x}, ${h.length} bytes) is a file, not a map layer; run this tool from Processing to download it.`);else{const E=await ni(t,h,b,`${s.id}_${c}.tif`);y.push(E),m.addOutputLayer(b)}}}return m.finish("success"),{logs:[...g.messages,...f],resultLayerIds:y}}catch(g){const y=g instanceof Error?g.message:String(g);throw m.finish("error",y),g}},runModelBuilder:async o=>{const a=Xt(o.graph);if(!a)throw new Error("runModelBuilder: graph is invalid");const s=xr(be,await me()),l=new Map(s.map(c=>[c.key,c])),d=(c,h)=>c&&h?l.get(`${c}:${h}`):void 0;for(const c of a.nodes)if(c.kind==="iterate-features"||c.kind==="iterate-rasters"||c.kind==="collect-results")throw new Error(`runModelBuilder: Iteration nodes ("${c.kind}") are not supported via scripting API execution; run this model in Model Builder to execute iterators.`);const u=nr(a,d);if(u.length)throw new Error(u.map(c=>c.message).join(`
`));const p=rr(a);if(!p)throw new Error("The model contains a loop.");const m=new Map;for(const c of a.edges){const h=m.get(c.to)??[];h.push(c),m.set(c.to,h)}const g="__SKIPPED__",y=new Map,f=[];for(const c of p){const h=m.get(c.id)??[];let b=!1,v=!1,x=h.length>0;for(const L of h){const S=y.get(L.from)?.get(L.fromPort);S===g?v=!0:(S!==void 0&&(b=!0),x=!1)}if(c.kind==="conditional-merge"?b&&(x=!1):v&&(x=!0),x){const L=c.kind==="tool"?d(c.provider,c.toolId):void 0,S=cr(c,L),T=new Map;for(const A of S.outputs)T.set(A.id,g);y.set(c.id,T);continue}if(c.kind==="input"){const L=c.layerId??"";if(!k.getState().layers.some(S=>S.id===L))throw new Error(`No layer with id "${L}"`);y.set(c.id,new Map([["out",L]]));continue}if(c.kind==="output"){const L=m.get(c.id)?.[0],S=L?y.get(L.from)?.get(L.fromPort):void 0;if(S===g)continue;if(!S)throw new Error(`No result reached output "${c.name??c.id}"`);c.name?.trim()&&k.getState().updateLayer(S,{name:c.name}),f.push(S);continue}if(c.kind==="conditional-switch"){const L=m.get(c.id)?.find(R=>R.toPort==="input")??m.get(c.id)?.[0],S=L?y.get(L.from)?.get(L.fromPort):lr(c);if(!S||S===g){y.set(c.id,new Map([["true",g],["false",g]]));continue}const T=k.getState().layers.find(R=>R.id===S),A=T?.type==="geojson"&&T.geojson;tr({inputValue:A?{kind:"vector",geojson:T.geojson}:T?{kind:"raster",bytes:new Uint8Array,name:T.name}:void 0,parameters:c.parameters})?y.set(c.id,new Map([["true",S],["false",g]])):y.set(c.id,new Map([["true",g],["false",S]]));continue}if(c.kind==="conditional-merge"){const L=m.get(c.id)?.find($=>$.toPort==="true"),S=m.get(c.id)?.find($=>$.toPort==="false"),T=L?y.get(L.from)?.get(L.fromPort):void 0,A=S?y.get(S.from)?.get(S.fromPort):void 0,R=T&&T!==g?T:A&&A!==g?A:void 0;R?y.set(c.id,new Map([["out",R]])):y.set(c.id,new Map([["out",g]]));continue}const E=d(c.provider,c.toolId);if(!E||!c.provider||!c.toolId)throw new Error(`Unknown Model Builder tool "${c.toolId??""}"`);const C={...c.parameters??{}};for(const L of m.get(c.id)??[]){const S=y.get(L.from)?.get(L.fromPort);if(!S)throw new Error(`No result reached "${E.name}"`);C[L.toPort]=S}const M=(await(c.provider==="whitebox"?i.runWhiteboxTool:i.runAlgorithm)({id:c.toolId,params:C}))?.resultLayerIds;if(!Array.isArray(M)||M.length<E.outputs.length)throw new Error(`"${E.name}" did not produce its expected map outputs.`);y.set(c.id,new Map(E.outputs.map((L,S)=>[L.id,String(M[S])])))}return{outputLayerIds:f}},toImage:async()=>{const o=t();if(!o)throw new Error("The map is not ready yet");return Mr(await o.captureImage())},toLightweightHtml:async o=>{const{layers:a,projectGeneration:s}=k.getState(),l=await Ue(a);if(k.getState().projectGeneration!==s)throw new Error("The project changed while the page was being built; export again.");const d=Bo(wr(_(t),{layers:l}),o.identify);return _t(d,typeof o.title=="string"&&o.title.trim()?o.title:d.name,a)}};return i}export{ro as A,De as B,So as C,zn as D,Nn as E,hn as F,un as G,je as H,Sn as I,dn as K,xn as L,Qn as M,Pn as N,Hn as O,bn as P,vn as R,xo as S,to as T,pn as U,Ue as V,cn as W,ko as _,Ko as a,Eo as b,Vt as c,Co as d,kt as f,wt as g,vt as h,Zo as i,lt as j,Zn as k,_t as l,St as m,ii as n,Jo as o,xt as p,Ge as q,Bt as r,pe as s,ge as t,Ot as u,yt as v,wo as w,Lo as x,I as y,wn as z};
