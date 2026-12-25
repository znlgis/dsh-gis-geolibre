import{_ as tt,a as X,c as it,d as rt,f as nt,g as ot,h as st,i as at,l as ct,m as lt,n as ht,o as ut,p as dt,r as gt,s as ft,t as pt,u as mt,v as xt}from"./mesh-simplification-By145s-Y.js";import{a as It,i as bt,n as Pe,o as vt,r as _t,s as Tt,t as Z}from"./clip-space-5REhOTcX.js";import{a as Pt,i as Ct,o as yt,s as H,t as Ce}from"./model-CHz4T7Rf.js";import{t as kt}from"./buffer-transform-CWLwUqpD.js";import{t as At}from"./texture-transform-B9sDUzy-.js";import{a as Q,d as j,t as Ot,x as Et}from"./dynamic-buffer-B6a8l87V.js";import{S as Mt,i as wt}from"./normalize-byte-colors-CSH6MYEm.js";import{t as St}from"./cube-geometry-CmTi4-PE.js";import{l as C}from"./get-attribute-from-layouts-BFAQ0ju9.js";import{_ as F,u as ee}from"./array-utils-flat-Dw4mwYaA.js";import{t as ye}from"./computation-DaLPoaGc.js";var Rt=class{startIndex=-1;endIndex=-1;factor=0;times=[];values=[];_lastTime=-1;constructor(e){this.setKeyFrames(e),this.setTime(0)}setKeyFrames(e){const t=e.length;this.times.length=t,this.values.length=t;for(let i=0;i<t;++i)this.times[i]=e[i][0],this.values[i]=e[i][1];this._calculateKeys(this._lastTime)}setTime(e){e=Math.max(0,e),e!==this._lastTime&&(this._calculateKeys(e),this._lastTime=e)}getStartTime(){return this.times[this.startIndex]}getEndTime(){return this.times[this.endIndex]}getStartData(){return this.values[this.startIndex]}getEndData(){return this.values[this.endIndex]}_calculateKeys(e){let t=0;const i=this.times.length;for(t=0;t<i-2&&!(this.times[t+1]>e);++t);this.startIndex=t,this.endIndex=t+1;const r=this.times[this.startIndex],n=this.times[this.endIndex];this.factor=Math.min(Math.max(0,(e-r)/(n-r)),1)}},Lt=class{constructor(e){}async onInitialize(e){return null}};function Nt(e,t){let i=null;const r=t?.device||Tt.createDevice({id:"animation-loop",adapters:t?.adapters,createCanvasContext:!0}),n=new Pe({...t,device:r,async onInitialize(a){jt(a.animationLoop.device);try{return i=new e(a),await i?.onInitialize(a)}catch(s){console.error(s),i=null;const c=s instanceof Error?s:new Error(String(s));return Dt(a.animationLoop.device,c),a.animationLoop.reportError(c),a.animationLoop.stop(),null}},onRender(a){const s=i?.onRender(a),c=t?.onAfterRender?.(a,i);return t?.onAfterRender?s!==!1||c!==!1:s},onFinalize(a){try{i?.onFinalize(a)}finally{i=null}}}),o=n;return o.getAnimationLoopTemplate=()=>i,n.getInfo=()=>this.AnimationLoopTemplateCtor.info,o}function Dt(e,t){if(!e)return;const i=e.getDefaultCanvasContext().canvas;if(i instanceof HTMLCanvasElement){i.style.overflow="visible";let r=document.getElementById("animation-loop-error");r?.remove(),r=document.createElement("h1"),r.id="animation-loop-error",r.innerHTML=t.message,r.style.position="absolute",r.style.top="10px",r.style.left="10px",r.style.color="black",r.style.backgroundColor="red",i.parentElement?.appendChild(r)}}function jt(e){if(!e)return;const t=document.getElementById("animation-loop-error");t&&t.remove()}var Ft={target:[0,0,0],distance:10,yaw:0,pitch:.25,minDistance:1,maxDistance:100,minPitch:-Math.PI/2+.01,maxPitch:Math.PI/2-.01,rotateSpeed:.006,zoomSpeed:.001,enabled:!0,enableZoom:!0,enablePan:!1,panSpeed:.0018,autoRotate:!1,autoRotateSpeed:.1},zt=class{canvas;props;yaw;pitch;distance;dragging=!1;activePointers=new Map;lastPointer=[0,0];previousPinchDistance=null;previousTimeMilliseconds=null;previousCursor;previousTouchAction;constructor(e,t={}){this.canvas=e,this.props={...Ft,...t},this.props.target=[...this.props.target],this.yaw=this.props.yaw,this.pitch=R(this.props.pitch,this.props.minPitch,this.props.maxPitch),this.distance=R(this.props.distance,this.props.minDistance,this.props.maxDistance),this.previousCursor=e.style.cursor,this.previousTouchAction=e.style.touchAction,e.style.cursor="grab",e.style.touchAction="none",e.addEventListener("pointerdown",this.handlePointerDown),e.addEventListener("pointermove",this.handlePointerMove),e.addEventListener("pointerup",this.handlePointerUp),e.addEventListener("pointercancel",this.handlePointerUp),e.addEventListener("wheel",this.handleWheel,{passive:!1})}update(e){if(this.previousTimeMilliseconds!==null&&this.props.enabled&&this.props.autoRotate&&!this.dragging){const t=Math.min(Math.max(e-this.previousTimeMilliseconds,0)/1e3,.1);this.yaw+=this.props.autoRotateSpeed*t}this.previousTimeMilliseconds=e}getEyePosition(){const e=this.distance*Math.cos(this.pitch);return[this.props.target[0]+e*Math.sin(this.yaw),this.props.target[1]+this.distance*Math.sin(this.pitch),this.props.target[2]+e*Math.cos(this.yaw)]}setAutoRotate(e){this.props.autoRotate=e}setProps(e){Object.assign(this.props,e),e.enabled===!1&&this.dragging&&this.endPointerInteraction(),e.target&&(this.props.target=[...e.target]),e.yaw!==void 0&&(this.yaw=e.yaw),(e.pitch!==void 0||e.minPitch!==void 0||e.maxPitch!==void 0)&&(this.pitch=R(e.pitch??this.pitch,this.props.minPitch,this.props.maxPitch)),(e.distance!==void 0||e.minDistance!==void 0||e.maxDistance!==void 0)&&(this.distance=R(e.distance??this.distance,this.props.minDistance,this.props.maxDistance))}reset(){this.yaw=this.props.yaw,this.pitch=R(this.props.pitch,this.props.minPitch,this.props.maxPitch),this.distance=R(this.props.distance,this.props.minDistance,this.props.maxDistance)}destroy(){this.canvas.removeEventListener("pointerdown",this.handlePointerDown),this.canvas.removeEventListener("pointermove",this.handlePointerMove),this.canvas.removeEventListener("pointerup",this.handlePointerUp),this.canvas.removeEventListener("pointercancel",this.handlePointerUp),this.canvas.removeEventListener("wheel",this.handleWheel),this.endPointerInteraction(),this.canvas.style.cursor=this.previousCursor,this.canvas.style.touchAction=this.previousTouchAction}handlePointerDown=e=>{if(!(!this.props.enabled||e.button!==0||this.activePointers.has(e.pointerId)||this.activePointers.size>=2||this.activePointers.size>0&&e.pointerType!=="touch")){if(this.activePointers.size===0&&this.props.onInteractionStart?.(),this.dragging=!0,this.activePointers.set(e.pointerId,[e.clientX,e.clientY]),this.activePointers.size===1)this.lastPointer=[e.clientX,e.clientY];else{const{center:t,distance:i}=this.getMultiPointerState();this.lastPointer=t,this.previousPinchDistance=i}this.canvas.setPointerCapture(e.pointerId),this.canvas.style.cursor="grabbing"}};handlePointerMove=e=>{if(!this.props.enabled||!this.dragging||!this.activePointers.has(e.pointerId))return;if(this.activePointers.set(e.pointerId,[e.clientX,e.clientY]),this.activePointers.size>1){const{center:r,distance:n}=this.getMultiPointerState();this.props.enablePan&&this.panTarget(r[0]-this.lastPointer[0],r[1]-this.lastPointer[1]),this.props.enableZoom&&this.previousPinchDistance&&n>0&&(this.distance=R(this.distance*this.previousPinchDistance/n,this.props.minDistance,this.props.maxDistance)),this.lastPointer=r,this.previousPinchDistance=n;return}const t=e.clientX-this.lastPointer[0],i=e.clientY-this.lastPointer[1];this.lastPointer=[e.clientX,e.clientY],this.props.enablePan&&e.shiftKey?this.panTarget(t,i):(this.yaw-=t*this.props.rotateSpeed,this.pitch=R(this.pitch-i*(this.props.pitchSpeed??this.props.rotateSpeed),this.props.minPitch,this.props.maxPitch))};handlePointerUp=e=>{if(!this.activePointers.has(e.pointerId))return;this.canvas.hasPointerCapture(e.pointerId)&&this.canvas.releasePointerCapture(e.pointerId),this.activePointers.delete(e.pointerId),this.previousPinchDistance=null;const t=this.activePointers.entries().next().value;if(t){this.lastPointer=t[1];return}this.endPointerInteraction()};endPointerInteraction(){this.dragging=!1;for(const e of this.activePointers.keys())this.canvas.hasPointerCapture(e)&&this.canvas.releasePointerCapture(e);this.activePointers.clear(),this.previousPinchDistance=null,this.canvas.style.cursor="grab"}getMultiPointerState(){const[e,t]=this.activePointers.values(),i=t[0]-e[0],r=t[1]-e[1];return{center:[(e[0]+t[0])/2,(e[1]+t[1])/2],distance:Math.hypot(i,r)}}panTarget(e,t){const i=this.distance*this.props.panSpeed;this.props.target=[this.props.target[0]-Math.cos(this.yaw)*e*i,this.props.target[1]+t*i,this.props.target[2]+Math.sin(this.yaw)*e*i]}handleWheel=e=>{if(!this.props.enabled||!this.props.enableZoom)return;e.preventDefault(),this.props.onInteractionStart?.();const t=R(e.deltaY,-240,240);this.distance=R(this.distance*Math.exp(t*this.props.zoomSpeed),this.props.minDistance,this.props.maxDistance)}};function R(e,t,i){return Math.min(Math.max(e,t),i)}var Bt={name:"background",uniformTypes:{scale:"vec2<f32>",flipY:"i32"}},Gt=`@group(0) @binding(auto) var backgroundTexture: texture_2d<f32>;
@group(0) @binding(auto) var backgroundTextureSampler: sampler;
struct backgroundUniforms {
  scale: vec2<f32>,
  flipY: i32,
};
@group(0) @binding(auto) var<uniform> background: backgroundUniforms;

fn billboardTexture_getTextureUV(uv: vec2<f32>) -> vec2<f32> {
  let scale: vec2<f32> = background.scale;
  var position: vec2<f32> = (uv - vec2<f32>(0.5, 0.5)) / scale + vec2<f32>(0.5, 0.5);
  if (background.flipY != 0) {
    position.y = 1.0 - position.y;
  }
  return position;
}

@fragment
fn fragmentMain(inputs: FragmentInputs) -> @location(0) vec4<f32> {
  let position: vec2<f32> = billboardTexture_getTextureUV(inputs.uv);
  return textureSample(backgroundTexture, backgroundTextureSampler, position);
}
`,Xt=`#version 300 es
precision highp float;

uniform sampler2D backgroundTexture;

layout(std140) uniform backgroundUniforms {
  vec2 scale;
  int flipY;
} background;

in vec2 coordinate;
out vec4 fragColor;

vec2 billboardTexture_getTextureUV(vec2 coord) {
  vec2 position = (coord - 0.5) / background.scale + 0.5;
  if (background.flipY != 0) {
    position.y = 1.0 - position.y;
  }
  return position;
}

void main(void) {
  vec2 position = billboardTexture_getTextureUV(coordinate);
  fragColor = texture(backgroundTexture, position);
}
`,ke=class extends Z{backgroundTexture=null;flipY=!1;constructor(e,t){if(super(e,{...t,id:t.id||"background-texture-model",source:Gt,fs:Xt,modules:[...t.modules||[],Bt],parameters:{depthWriteEnabled:!1,...t.parameters||{},...t.blend?{blend:!0,blendColorOperation:"add",blendAlphaOperation:"add",blendColorSrcFactor:"one-minus-dst-alpha",blendColorDstFactor:"one",blendAlphaSrcFactor:"one-minus-dst-alpha",blendAlphaDstFactor:"one"}:{}}}),!t.backgroundTexture)throw new Error("BackgroundTextureModel requires a backgroundTexture prop");this.setProps(t)}setProps(e){const{backgroundTexture:t}=e;if(e.flipY!==void 0&&(this.flipY=e.flipY,this.backgroundTexture&&this.updateScale(this.backgroundTexture)),t)if(this.setBindings({backgroundTexture:t}),t.isReady){const i=t instanceof X?t.texture:t;this.backgroundTexture=i,this.updateScale(i)}else t.ready.then(i=>{this.backgroundTexture=i,this.updateScale(i)})}predraw(e){super.predraw(e)}updateScale(e){if(!e){this.shaderInputs.setProps({background:{scale:[1,1],flipY:0}});return}const[t,i]=this.device.getCanvasContext().getDrawingBufferSize(),r=e.width,n=e.height,o=t/i,a=r/n;let s=1,c=1;o>a?c=o/a:s=a/o,this.shaderInputs.setProps({background:{scale:[s,c],flipY:this.flipY?1:0}})}},Ae=class extends H{constructor(e={}){const{id:t=j("sphere-geometry")}=e,{indices:i,attributes:r}=Ht(e);super({...e,id:t,topology:"triangle-list",indices:i,attributes:{...r,...e.attributes}})}};function Ht(e){const{nlat:t=10,nlong:i=10}=e,r=Math.PI-0,n=2*Math.PI-0,o=(t+1)*(i+1),a=(l,f,p,u,v)=>e.radius||1,s=new Float32Array(o*3),c=new Float32Array(o*3),g=new Float32Array(o*2),d=new(o>65535?Uint32Array:Uint16Array)(t*i*6);for(let l=0;l<=t;l++)for(let f=0;f<=i;f++){const p=f/i,u=l/t,v=f+l*(i+1),y=v*2,A=v*3,b=n*p,m=r*u,I=Math.sin(b),T=Math.cos(b),E=Math.sin(m),S=Math.cos(m),O=T*E,M=S,x=I*E,_=a(O,M,x,p,u);s[A+0]=_*O,s[A+1]=_*M,s[A+2]=_*x,c[A+0]=O,c[A+1]=M,c[A+2]=x,g[y+0]=p,g[y+1]=1-u}const h=i+1;for(let l=0;l<i;l++)for(let f=0;f<t;f++){const p=(l*t+f)*6;d[p+0]=f*h+l,d[p+1]=f*h+l+1,d[p+2]=(f+1)*h+l,d[p+3]=(f+1)*h+l,d[p+4]=f*h+l+1,d[p+5]=(f+1)*h+l+1}return{indices:{size:1,value:d},attributes:{POSITION:{size:3,value:s},NORMAL:{size:3,value:c},TEXCOORD_0:{size:2,value:g}}}}var $t=.02,Ut=.12,Vt=.15,Kt=.2,te=[0,1,0],Yt=[255,255,255],Wt=1,ie=.35,re=255,qt=1,Jt=.01,Zt={depthCompare:"less-equal",depthWriteEnabled:!1,cullMode:"none"},Qt=[{name:"instancePosition",format:"float32x3",stepMode:"instance"},{name:"instanceDirection",format:"float32x3",stepMode:"instance"},{name:"instanceScale",format:"float32x3",stepMode:"instance"},{name:"instanceColor",format:"float32x4",stepMode:"instance"}],ei={name:"lightMarker",props:{},uniforms:{},uniformTypes:{viewProjectionMatrix:"mat4x4<f32>"}},ti="inputs.positions * inputs.instanceScale",ii="vec3<f32>(inputs.positions.x * inputs.instanceScale.x, (inputs.positions.y - 0.5) * inputs.instanceScale.y, inputs.positions.z * inputs.instanceScale.z)",ri="positions * instanceScale",ni="vec3(positions.x * instanceScale.x, (positions.y - 0.5) * instanceScale.y, positions.z * instanceScale.z)",ne=class extends Ce{lightModelProps;_instanceData;_managedBuffers;buildInstanceData;sizePropNames;constructor(e,t,i){const r=i.buildInstanceData(t),n=we(e,t.id||i.idPrefix,r),o=new Q({lightMarker:ei});o.setProps({lightMarker:{viewProjectionMatrix:Re(t)}});const{source:a,vs:s,fs:c}=di(i.anchorMode);super(e,{...t,id:t.id||i.idPrefix,source:a,vs:s,fs:c,geometry:i.geometry,shaderInputs:o,bufferLayout:[...Qt],attributes:n,instanceCount:r.instanceCount,parameters:Le(t.parameters)}),this.lightModelProps=t,this._instanceData=r,this._managedBuffers=n,this.buildInstanceData=i.buildInstanceData,this.sizePropNames=i.sizePropNames}destroy(){super.destroy(),Se(this._managedBuffers),this._managedBuffers={}}draw(e){return this.instanceCount===0?!0:super.draw(e)}setProps(e){this.lightModelProps={...this.lightModelProps,...e},e.parameters&&this.setParameters(Le(this.lightModelProps.parameters)),("viewMatrix"in e||"projectionMatrix"in e)&&(this.shaderInputs.setProps({lightMarker:{viewProjectionMatrix:Re(this.lightModelProps)}}),this.setNeedsRedraw("lightMarker camera")),ui(e,this.sizePropNames)&&this.rebuildInstanceData()}rebuildInstanceData(){const e=this.buildInstanceData(this.lightModelProps),t=we(this.device,this.id,e);this.setAttributes(t),this.setInstanceCount(e.instanceCount),Se(this._managedBuffers),this._managedBuffers=t,this._instanceData=e}};function oi(e){const t=Oe(e.lights),i=oe(e),r=e.pointLightRadius??$t*i.sceneScale*i.markerScale;return ae(t.length,(n,o)=>({color:se(n),direction:te,position:n.position,scale:[r,r,r]}),t)}function si(e){const t=Ee(e.lights),i=oe(e),r=e.spotLightLength??Ut*i.sceneScale*i.markerScale;return ae(t.length,(n,o)=>{const a=$(n.outerConeAngle??Math.PI/4,0,Math.PI/2-Jt),s=Math.tan(a)*r;return{color:se(n),direction:Me(n.direction),position:n.position,scale:[s,r,s]}},t)}function ai(e){const t=ci(e.lights),i=oe(e),r=e.directionalLightLength??Vt*i.sceneScale*i.markerScale,n=r*Kt;return ae(t.length,(o,a)=>{const s=Me(o.direction),c=[i.sceneCenter[0]-s[0]*i.sceneScale*ie,i.sceneCenter[1]-s[1]*i.sceneScale*ie,i.sceneCenter[2]-s[2]*i.sceneScale*ie];return{color:se(o),direction:s,position:c,scale:[n,r,n]}},t)}function Oe(e){return e.filter(t=>t.type==="point")}function Ee(e){return e.filter(t=>t.type==="spot")}function ci(e){return e.filter(t=>t.type==="directional")}function oe(e){const t=li(e.lights,e.bounds),i=[(t[0][0]+t[1][0])/2,(t[0][1]+t[1][1])/2,(t[0][2]+t[1][2])/2],r=Math.max(Math.hypot(t[1][0]-t[0][0],t[1][1]-t[0][1],t[1][2]-t[0][2]),qt);return{bounds:t,markerScale:Math.max(e.markerScale??Wt,0),sceneCenter:i,sceneScale:r}}function se(e){const t=e.color||Yt,i=Math.max(e.intensity??1,0),r=$(.35+.3*Math.log10(i+1),.35,1);return[$(t[0]/re,0,1)*r,$(t[1]/re,0,1)*r,$(t[2]/re,0,1)*r,1]}function Me(e){const[t,i,r]=e||te,n=Math.hypot(t,i,r);return n===0?[...te]:[t/n,i/n,r/n]}function ae(e,t,i=[]){const r=new Float32Array(e*3),n=new Float32Array(e*3),o=new Float32Array(e*3),a=new Float32Array(e*4);for(const[s,c]of i.entries()){const g=t(c,s);r.set(g.position,s*3),n.set(g.direction,s*3),o.set(g.scale,s*3),a.set(g.color,s*4)}return{instanceCount:e,instancePositions:r,instanceDirections:n,instanceScales:o,instanceColors:a}}function li(e,t){if(t)return hi(t);const i=[...Oe(e).map(o=>o.position),...Ee(e).map(o=>o.position)];if(i.length===0)return[[-.5,-.5,-.5],[.5,.5,.5]];const r=[...i[0]],n=[...i[0]];for(const o of i.slice(1))r[0]=Math.min(r[0],o[0]),r[1]=Math.min(r[1],o[1]),r[2]=Math.min(r[2],o[2]),n[0]=Math.max(n[0],o[0]),n[1]=Math.max(n[1],o[1]),n[2]=Math.max(n[2],o[2]);return[r,n]}function hi(e){return[[...e[0]],[...e[1]]]}function we(e,t,i){return{instancePosition:e.createBuffer({id:`${t}-instance-position`,data:q(i.instancePositions,3)}),instanceDirection:e.createBuffer({id:`${t}-instance-direction`,data:q(i.instanceDirections,3)}),instanceScale:e.createBuffer({id:`${t}-instance-scale`,data:q(i.instanceScales,3)}),instanceColor:e.createBuffer({id:`${t}-instance-color`,data:q(i.instanceColors,4)})}}function q(e,t){return e.length>0?e:new Float32Array(t)}function Se(e){for(const t of Object.values(e))t?.destroy()}function Re(e){return new wt(e.projectionMatrix).multiplyRight(e.viewMatrix)}function ui(e,t){return"lights"in e||"bounds"in e||"markerScale"in e?!0:t.some(i=>i in e)}function Le(e){return{...Zt,...e||{}}}function di(e){const t=e==="apex"?ii:ti,i=e==="apex"?ni:ri;return{source:`struct lightMarkerUniforms {
  viewProjectionMatrix: mat4x4<f32>,
};

@group(0) @binding(auto) var<uniform> lightMarker : lightMarkerUniforms;

struct VertexInputs {
  @location(0) positions : vec3<f32>,
  @location(1) instancePosition : vec3<f32>,
  @location(2) instanceDirection : vec3<f32>,
  @location(3) instanceScale : vec3<f32>,
  @location(4) instanceColor : vec4<f32>,
};

struct FragmentInputs {
  @builtin(position) Position : vec4<f32>,
  @location(0) color : vec4<f32>,
};

fn lightMarker_rotate(localPosition: vec3<f32>, direction: vec3<f32>) -> vec3<f32> {
  let forward = normalize(direction);
  var helperAxis = vec3<f32>(0.0, 1.0, 0.0);
  if (abs(forward.y) > 0.999) {
    helperAxis = vec3<f32>(1.0, 0.0, 0.0);
  }

  let tangent = normalize(cross(helperAxis, forward));
  let bitangent = cross(forward, tangent);
  return tangent * localPosition.x + forward * localPosition.y + bitangent * localPosition.z;
}

@vertex
fn vertexMain(inputs: VertexInputs) -> FragmentInputs {
  var outputs : FragmentInputs;
  let localPosition = ${t};
  let worldPosition = inputs.instancePosition + lightMarker_rotate(localPosition, inputs.instanceDirection);
  outputs.Position = lightMarker.viewProjectionMatrix * vec4<f32>(worldPosition, 1.0);
  outputs.color = inputs.instanceColor;
  return outputs;
}

@fragment
fn fragmentMain(inputs: FragmentInputs) -> @location(0) vec4<f32> {
  return inputs.color;
}
`,vs:`#version 300 es

in vec3 positions;
in vec3 instancePosition;
in vec3 instanceDirection;
in vec3 instanceScale;
in vec4 instanceColor;

layout(std140) uniform lightMarkerUniforms {
  mat4 viewProjectionMatrix;
} lightMarker;

out vec4 vColor;

vec3 lightMarker_rotate(vec3 localPosition, vec3 direction) {
  vec3 forward = normalize(direction);
  vec3 helperAxis = abs(forward.y) > 0.999 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
  vec3 tangent = normalize(cross(helperAxis, forward));
  vec3 bitangent = cross(forward, tangent);
  return tangent * localPosition.x + forward * localPosition.y + bitangent * localPosition.z;
}

void main(void) {
  vec3 localPosition = ${i};
  vec3 worldPosition = instancePosition + lightMarker_rotate(localPosition, instanceDirection);
  gl_Position = lightMarker.viewProjectionMatrix * vec4(worldPosition, 1.0);
  vColor = instanceColor;
}
`,fs:`#version 300 es
precision highp float;

in vec4 vColor;
out vec4 fragColor;

void main(void) {
  fragColor = vColor;
}
`}}function $(e,t,i){return Math.min(i,Math.max(t,e))}var gi=new Ae({nlat:8,nlong:12,radius:1}),fi=class extends ne{constructor(e,t){super(e,t,{anchorMode:"centered",buildInstanceData:oi,geometry:gi,idPrefix:"point-light-model",sizePropNames:["pointLightRadius"]})}},pi={x:[2,0,1],y:[0,1,2],z:[1,2,0]},ce=class extends H{constructor(e={}){const{id:t=j("truncated-code-geometry")}=e,{indices:i,attributes:r}=mi(e);super({...e,id:t,topology:"triangle-list",indices:i,attributes:{POSITION:{size:3,value:r.POSITION},NORMAL:{size:3,value:r.NORMAL},TEXCOORD_0:{size:2,value:r.TEXCOORD_0},...e.attributes}})}};function mi(e={}){const{bottomRadius:t=0,topRadius:i=0,height:r=1,nradial:n=10,nvertical:o=10,verticalAxis:a="y",topCap:s=!1,bottomCap:c=!1}=e,g=(s?2:0)+(c?2:0),d=(n+1)*(o+1+g),h=Math.atan2(t-i,r),l=Math.sin,f=Math.cos,p=Math.PI,u=f(h),v=l(h),y=s?-2:0,A=o+(c?2:0),b=n+1,m=new Uint16Array(n*(o+g)*6),I=pi[a],T=new Float32Array(d*3),E=new Float32Array(d*3),S=new Float32Array(d*2);let O=0,M=0;for(let x=y;x<=A;x++){let _=x/o,k=r*_,L;x<0?(k=0,_=1,L=t):x>o?(k=r,_=1,L=i):L=t+(i-t)*(x/o),(x===-2||x===o+2)&&(L=0,_=0),k-=r/2;for(let N=0;N<b;N++){const G=l(N*p*2/n),D=f(N*p*2/n);T[O+I[0]]=G*L,T[O+I[1]]=k,T[O+I[2]]=D*L,E[O+I[0]]=x<0||x>o?0:G*u,E[O+I[1]]=x<0?-1:x>o?1:v,E[O+I[2]]=x<0||x>o?0:D*u,S[M+0]=N/n,S[M+1]=_,M+=2,O+=3}}for(let x=0;x<o+g;x++)for(let _=0;_<n;_++){const k=(x*n+_)*6;m[k+0]=b*(x+0)+0+_,m[k+1]=b*(x+0)+1+_,m[k+2]=b*(x+1)+1+_,m[k+3]=b*(x+0)+0+_,m[k+4]=b*(x+1)+1+_,m[k+5]=b*(x+1)+0+_}return{indices:m,attributes:{POSITION:T,NORMAL:E,TEXCOORD_0:S}}}var le=class extends ce{constructor(e={}){const{id:t=j("cone-geometry"),radius:i=1,cap:r=!0}=e;super({...e,id:t,topRadius:0,topCap:!!r,bottomCap:!!r,bottomRadius:i})}},xi=new le({cap:!0,nradial:16,nvertical:1,radius:1}),Ii=class extends ne{constructor(e,t){super(e,t,{anchorMode:"apex",buildInstanceData:si,geometry:xi,idPrefix:"spot-light-model",sizePropNames:["spotLightLength"]})}},bi=new le({cap:!0,nradial:12,nvertical:1,radius:1}),vi=class extends ne{constructor(e,t){super(e,t,{anchorMode:"apex",buildInstanceData:ai,geometry:bi,idPrefix:"directional-light-model",sizePropNames:["directionalLightLength"]})}},_i=class extends ce{constructor(e={}){const{id:t=j("cylinder-geometry"),radius:i=1}=e;super({...e,id:t,bottomRadius:i,topRadius:i})}},Ti=[-1,0,0,0,1,0,0,0,-1,0,0,1,0,-1,0,1,0,0],Pi=[3,4,5,3,5,1,3,1,0,3,0,4,4,0,2,4,2,5,2,0,1,5,2,1],Ci=class extends H{constructor(e={}){const{id:t=j("ico-sphere-geometry")}=e,{indices:i,attributes:r}=yi(e);super({...e,id:t,topology:"triangle-list",indices:i,attributes:{...r,...e.attributes}})}};function yi(e){const{iterations:t=0}=e,i=Math.PI,r=i*2,n=[...Ti];let o=[...Pi];n.push(),o.push();const a=(()=>{const d={};return(h,l)=>{h*=3,l*=3;const f=`${h<l?h:l}|${h>l?h:l}`;if(f in d)return d[f];const p=n[h],u=n[h+1],v=n[h+2],y=n[l],A=n[l+1],b=n[l+2];let m=(p+y)/2,I=(u+A)/2,T=(v+b)/2;const E=Math.sqrt(m*m+I*I+T*T);m/=E,I/=E,T/=E,n.push(m,I,T);const S=n.length/3-1;return d[f]=S,S}})();for(let d=0;d<t;d++){const h=[];for(let l=0;l<o.length;l+=3){const f=a(o[l+0],o[l+1]),p=a(o[l+1],o[l+2]),u=a(o[l+2],o[l+0]);h.push(u,o[l+0],f,f,o[l+1],p,p,o[l+2],u,f,p,u)}o=h}const s=new Array(n.length),c=new Array(n.length/3*2),g=o.length;for(let d=g-3;d>=0;d-=3){const h=o[d+0],l=o[d+1],f=o[d+2],p=h*3,u=l*3,v=f*3,y=h*2,A=l*2,b=f*2,m=n[p+0],I=n[p+1],T=n[p+2],E=Math.acos(T/Math.sqrt(m*m+I*I+T*T)),S=Math.atan2(I,m)+i,O=E/i,M=1-S/r,x=n[u+0],_=n[u+1],k=n[u+2],L=Math.acos(k/Math.sqrt(x*x+_*_+k*k)),N=Math.atan2(_,x)+i,G=L/i,D=1-N/r,V=n[v+0],K=n[v+1],Y=n[v+2],Je=Math.acos(Y/Math.sqrt(V*V+K*K+Y*Y)),Ze=Math.atan2(K,V)+i,Te=Je/i,W=1-Ze/r,Qe=[V-x,K-_,Y-k],et=[m-x,I-_,T-k],w=new Mt(Qe).cross(et).normalize();let P;(M===0||D===0||W===0)&&(M===0||M>.5)&&(D===0||D>.5)&&(W===0||W>.5)&&(n.push(n[p+0],n[p+1],n[p+2]),P=n.length/3-1,o.push(P),c[P*2+0]=1,c[P*2+1]=O,s[P*3+0]=w.x,s[P*3+1]=w.y,s[P*3+2]=w.z,n.push(n[u+0],n[u+1],n[u+2]),P=n.length/3-1,o.push(P),c[P*2+0]=1,c[P*2+1]=G,s[P*3+0]=w.x,s[P*3+1]=w.y,s[P*3+2]=w.z,n.push(n[v+0],n[v+1],n[v+2]),P=n.length/3-1,o.push(P),c[P*2+0]=1,c[P*2+1]=Te,s[P*3+0]=w.x,s[P*3+1]=w.y,s[P*3+2]=w.z),s[p+0]=s[u+0]=s[v+0]=w.x,s[p+1]=s[u+1]=s[v+1]=w.y,s[p+2]=s[u+2]=s[v+2]=w.z,c[y+0]=M,c[y+1]=O,c[A+0]=D,c[A+1]=G,c[b+0]=W,c[b+1]=Te}return{indices:{size:1,value:new Uint16Array(o)},attributes:{POSITION:{size:3,value:new Float32Array(n)},NORMAL:{size:3,value:new Float32Array(s)},TEXCOORD_0:{size:2,value:new Float32Array(c)}}}}var ki=class extends H{constructor(e={}){const{id:t=j("plane-geometry")}=e,{indices:i,attributes:r}=Ai(e);super({...e,id:t,topology:"triangle-list",indices:i,attributes:{...r,...e.attributes}})}};function Ai(e){const{type:t="x,y",offset:i=0,flipCull:r=!1,unpack:n=!1}=e,o=t.split(",");let a=e[`${o[0]}len`]||1;const s=e[`${o[1]}len`]||1,c=e[`n${o[0]}`]||1,g=e[`n${o[1]}`]||1,d=(c+1)*(g+1),h=new Float32Array(d*3),l=new Float32Array(d*3),f=new Float32Array(d*2);r&&(a=-a);let p=0,u=0;for(let b=0;b<=g;b++)for(let m=0;m<=c;m++){const I=m/c,T=b/g;switch(f[p+0]=r?1-I:I,f[p+1]=T,t){case"x,y":h[u+0]=a*I-a*.5,h[u+1]=s*T-s*.5,h[u+2]=i,l[u+0]=0,l[u+1]=0,l[u+2]=r?1:-1;break;case"x,z":h[u+0]=a*I-a*.5,h[u+1]=i,h[u+2]=s*T-s*.5,l[u+0]=0,l[u+1]=r?1:-1,l[u+2]=0;break;case"y,z":h[u+0]=i,h[u+1]=a*I-a*.5,h[u+2]=s*T-s*.5,l[u+0]=r?1:-1,l[u+1]=0,l[u+2]=0;break;default:throw new Error("PlaneGeometry: unknown type")}p+=2,u+=3}const v=c+1,y=new Uint16Array(c*g*6);for(let b=0;b<g;b++)for(let m=0;m<c;m++){const I=(b*c+m)*6;y[I+0]=(b+0)*v+m,y[I+1]=(b+1)*v+m,y[I+2]=(b+0)*v+m+1,y[I+3]=(b+1)*v+m,y[I+4]=(b+1)*v+m+1,y[I+5]=(b+0)*v+m+1}const A={indices:{size:1,value:y},attributes:{POSITION:{size:3,value:h},NORMAL:{size:3,value:l},TEXCOORD_0:{size:2,value:f}}};return n?yt(A):A}function Oi(){let e=1,t=1;return()=>(e=Math.sin(t*17.23),t=Math.cos(e*27.92),Ei(Math.abs(e*t)*1432.71))}function Ei(e){return e-Math.floor(e)}var Ne="";function Mi(e){Ne=e}function he(e){return Ri(e)?e:Ne+e}async function wi(e,t){const i=new Image,r=he(e);i.crossOrigin=t?.crossOrigin||"anonymous",i.src=r;try{await i.decode()}catch(n){throw De("decode",r,n)}try{return t?await createImageBitmap(i,t):await createImageBitmap(i)}catch(n){throw De("create",r,n)}}async function Si(e,t){return await new Promise((i,r)=>{try{const n=new Image,o=he(e);n.onload=()=>i(n),n.onerror=()=>r(new Error(`Could not load image ${o}.`)),n.crossOrigin=t?.crossOrigin||"anonymous",n.src=o}catch(n){r(n)}})}function De(e,t,i){const r=i instanceof Error?i.message:String(i),n=e==="decode"?`Could not decode source image "${t}": ${r}`:`Could not create ImageBitmap from decoded image "${t}": ${r}`;return new Error(n,{cause:i})}function Ri(e){return e.startsWith("/")||/^[a-z][a-z\d+\-.]*:/i.test(e)}var Li=class{device;id;destroyed=!1;generation=0;_source;_colorSpace;_sampler;_isReady=!1;_updateTimestamp;_sourceVersion=0;_sourceFrameToken=null;_texture=null;_textureFrameToken=void 0;_externalTexture=null;get source(){return this._source}get isReady(){return this._observeSource(),this._isReady}get updateTimestamp(){return this._observeSource(),this._updateTimestamp}get[Symbol.toStringTag](){return"VideoTexture"}toString(){const e=ue(this._source);return`VideoTexture:"${this.id}":${e.width}x${e.height}px:(${this._isReady?"ready":"loading..."})`}constructor(e,t){ee(U(t?.source)||je(t?.source)),this.device=e,this.id=t.id||j("video-texture"),this._source=t.source,this._colorSpace=t.colorSpace??"srgb",this._sampler=t.sampler??{},this._updateTimestamp=this.device.incrementTimestamp(),this.setSource(t.source)}setSource(e){ee(U(e)||je(e)),this._destroyExternalTexture(),this._source=e,this._sourceVersion++,this._sourceFrameToken=null,this._textureFrameToken=void 0,this._observeSource(),this._touchGeneration()}resolveTextureBinding(e){return this._observeSource(),!this._isReady||this.destroyed?null:e.type==="external-texture"&&this.device.type==="webgpu"?this._createNativeExternalTexture():this._resolveCopiedTexture()}setSampler(e){this._sampler=e,this._texture?.setSampler(e),this._externalTexture?.setSampler?.(e),this._touchGeneration()}destroy(){this.destroyed||(this._destroyExternalTexture(),this._texture?.destroy(),this._texture=null,this._textureFrameToken=void 0,this._isReady=!1,this.destroyed=!0,this._touchGeneration())}_resolveCopiedTexture(){const e=this._getOrCreateCopiedTexture();return Object.is(this._textureFrameToken,this._sourceFrameToken)||(e.copyExternalImage({image:this._source,colorSpace:this._colorSpace}),this._textureFrameToken=this._sourceFrameToken),e}_getOrCreateCopiedTexture(){const e=this._getResolvedSize(),t=this._texture;if(t&&t.width===e.width&&t.height===e.height)return t;t?.destroy();const i=this.device.createTexture({id:`${this.id}-texture`,width:e.width,height:e.height,format:"rgba8unorm",usage:C.SAMPLE|C.COPY_DST,mipLevels:1,sampler:this._sampler});return this._texture=i,this._textureFrameToken=void 0,this._touchGeneration(),i}_createNativeExternalTexture(){return this._destroyExternalTexture(),this._externalTexture=this.device.createExternalTexture({id:`${this.id}-external`,source:this._source,colorSpace:this._colorSpace,sampler:this._sampler}),this.generation++,this._externalTexture}_destroyExternalTexture(){this._externalTexture?.destroy(),this._externalTexture=null}_getResolvedSize(){const e=ue(this._source);return ee(e.width>0&&e.height>0),e}_observeSource(){if(this.destroyed)return;const e=Ni(this._source);if(e!==this._isReady&&(this._isReady=e,this._touch()),!e)return;const t=Di(this._source,this._sourceVersion);Object.is(t,this._sourceFrameToken)||(this._sourceFrameToken=t,this._touch())}_touch(){this._updateTimestamp=this.device.incrementTimestamp()}_touchGeneration(){this.generation++,this._touch()}};function U(e){return!e||typeof e!="object"?!1:typeof HTMLVideoElement<"u"&&e instanceof HTMLVideoElement||"videoWidth"in e&&"videoHeight"in e&&"readyState"in e&&"currentTime"in e}function je(e){return!e||typeof e!="object"?!1:typeof VideoFrame<"u"&&e instanceof VideoFrame||"displayWidth"in e&&"displayHeight"in e&&"timestamp"in e&&!("videoWidth"in e)}function Ni(e){const t=ue(e);return t.width<=0||t.height<=0?!1:U(e)?e.readyState>=2:!0}function ue(e){return U(e)?{width:e.videoWidth,height:e.videoHeight}:{width:e.displayWidth,height:e.displayHeight}}function Di(e,t){return U(e)?`${t}:${e.currentTime}:${e.videoWidth}x${e.videoHeight}`:`${t}:${e.timestamp}:${e.displayWidth}x${e.displayHeight}`}var de=class{id;current;next;constructor(e){this.id=e.id||"swap",this.current=e.current,this.next=e.next}destroy(){this.current?.destroy(),this.next?.destroy()}swap(){const e=this.current;this.current=this.next,this.next=e}},Fe=class extends de{constructor(e,t){t={...t};const{width:i=1,height:r=1}=t;let n=t.colorAttachments?.map(s=>typeof s!="string"?s:e.createTexture({id:`${t.id}-texture-0`,format:s,usage:C.SAMPLE|C.RENDER|C.COPY_SRC|C.COPY_DST,width:i,height:r}));const o=e.createFramebuffer({...t,colorAttachments:n});n=t.colorAttachments?.map(s=>typeof s!="string"?s:e.createTexture({id:`${t.id}-texture-1`,format:s,usage:C.SAMPLE|C.RENDER|C.COPY_SRC|C.COPY_DST,width:i,height:r}));const a=e.createFramebuffer({...t,colorAttachments:n});super({current:o,next:a});for(const[s,c]of(t.colorAttachments||[]).entries())typeof c=="string"&&(o.attachResource(o.colorAttachments[s].texture),a.attachResource(a.colorAttachments[s].texture))}resize(e){if(e.width===this.current.width&&e.height===this.current.height)return!1;const{current:t,next:i}=this;return this.current=t.clone(e),ze(this.current),t.destroy(),this.next=i.clone(e),ze(this.next),i.destroy(),!0}};function ze(e){for(const t of e.colorAttachments)e.attachResource(t.texture);e.depthStencilAttachment&&e.attachResource(e.depthStencilAttachment.texture)}var ji=class extends de{constructor(e,t){super({current:e.createBuffer(t),next:e.createBuffer(t)})}resize(e){if(e.byteLength===this.current.byteLength)return!1;const{current:t,next:i}=this;return this.current=t.clone(e),t.destroy(),this.next=i.clone(e),i.destroy(),!0}};function Fi(e){const{shaderPass:t,action:i,shadingLanguage:r}=e;switch(i){case"filter":const n=`${t.name}_filterColor_ext`;return r==="wgsl"?zi(n):Gi(n);case"sample":const o=`${t.name}_sampleColor`;return r==="wgsl"?Bi(o):Xi(o);default:throw new Error(`${t.name} no fragment shader generated for shader pass`)}}function zi(e){return`@group(0) @binding(auto) var sourceTexture: texture_2d<f32>;
@group(0) @binding(auto) var sourceTextureSampler: sampler;

@fragment
fn fragmentMain(inputs: FragmentInputs) -> @location(0) vec4f {
  let texCoord = shaderPassRenderer_getTextureUV(inputs.coordinate);
  let texSize = vec2f(textureDimensions(sourceTexture));

  var fragColor = textureSample(sourceTexture, sourceTextureSampler, texCoord);
  fragColor = ${e}(fragColor, texSize, texCoord);
  return fragColor;
}
`}function Bi(e){return`@group(0) @binding(auto) var sourceTexture: texture_2d<f32>;
@group(0) @binding(auto) var sourceTextureSampler: sampler;

@fragment
fn fragmentMain(inputs: FragmentInputs) -> @location(0) vec4f {
  let texCoord = shaderPassRenderer_getTextureUV(inputs.coordinate);
  let texSize = vec2f(textureDimensions(sourceTexture));
  return ${e}(sourceTexture, sourceTextureSampler, texSize, texCoord);
}
`}function Gi(e){return`#version 300 es

uniform sampler2D sourceTexture;

in vec2 position;
in vec2 coordinate;
in vec2 uv;

out vec4 fragColor;

void main() {
  vec2 texCoord = shaderPassRenderer_getTextureUV(coordinate);
  ivec2 iTexSize = textureSize(sourceTexture, 0);
  vec2 texSize = vec2(float(iTexSize.x), float(iTexSize.y));

  fragColor = texture(sourceTexture, texCoord);
  fragColor = ${e}(fragColor, texSize, texCoord);
}
`}function Xi(e){return`#version 300 es

uniform sampler2D sourceTexture;

in vec2 position;
in vec2 coordinate;
in vec2 uv;

out vec4 fragColor;

void main() {
  vec2 texCoord = shaderPassRenderer_getTextureUV(coordinate);
  ivec2 iTexSize = textureSize(sourceTexture, 0);
  vec2 texSize = vec2(float(iTexSize.x), float(iTexSize.y));

  fragColor = ${e}(sourceTexture, texSize, texCoord);
}
`}var Hi={name:"textureTransform",source:`
struct textureTransformUniforms {
  scale: vec2<f32>,
  flipY: i32,
};
@group(0) @binding(auto) var<uniform> textureTransform: textureTransformUniforms;

fn shaderPassRenderer_getTextureUV(uv: vec2f) -> vec2f {
  var position = (uv - vec2f(0.5, 0.5)) / textureTransform.scale + vec2f(0.5, 0.5);
  if (textureTransform.flipY != 0) {
    position.y = 1.0 - position.y;
  }
  return position;
}

fn shaderPassRenderer_getRenderTargetUV(textureUV: vec2f) -> vec2f {
  let unscaledCoord = (textureUV - vec2f(0.5, 0.5)) * textureTransform.scale + vec2f(0.5, 0.5);
  return select(vec2f(unscaledCoord.x, 1.0 - unscaledCoord.y), unscaledCoord, textureTransform.flipY != 0);
}
`,fs:`
layout(std140) uniform textureTransformUniforms {
  vec2 scale;
  int flipY;
} textureTransform;

vec2 shaderPassRenderer_getTextureUV(vec2 coord) {
  vec2 position = (coord - 0.5) / textureTransform.scale + 0.5;
  if (textureTransform.flipY != 0) {
    position.y = 1.0 - position.y;
  }
  return position;
}

vec2 shaderPassRenderer_getRenderTargetUV(vec2 textureUV) {
  vec2 unscaledCoord = (textureUV - 0.5) * textureTransform.scale + 0.5;
  return textureTransform.flipY != 0 ? unscaledCoord : vec2(unscaledCoord.x, 1.0 - unscaledCoord.y);
}
`,uniformTypes:{scale:"vec2<f32>",flipY:"i32"}},$i=new Set(["original","previous"]),Ui=class{device;shaderInputs;passRenderers;swapFramebuffers;textureModel;constructor(e,t){this.device=e;const i=Wi(t.shaderPasses);i.map(a=>Et(a));const r=i.reduce((a,s)=>({...a,[s.name]:s}),{});this.shaderInputs=t.shaderInputs||new Q(r);const n=e.getCanvasContext().getDrawingBufferSize();this.swapFramebuffers=new Fe(e,{colorAttachments:[t.colorFormat||e.preferredColorFormat],width:n[0],height:n[1]}),this.textureModel=new ke(e,{backgroundTexture:this.swapFramebuffers.current.colorAttachments[0].texture,flipY:t.flipY??e.type==="webgpu"});const o=t.flipY??e.type==="webgpu";this.passRenderers=t.shaderPasses.map(a=>new Vi(e,a,this.shaderInputs,o))}destroy(){for(const e of this.passRenderers)e.destroy();this.swapFramebuffers.destroy(),this.textureModel.destroy()}resize(e){e||=this.device.getCanvasContext().getDrawingBufferSize(),this.swapFramebuffers.resize({width:e[0],height:e[1]});for(const t of this.passRenderers)t.resize(e)}resetHistory(){for(const e of this.passRenderers)e.resetHistory()}renderToScreen(e){return this.encodeToScreen(this.device.commandEncoder,e)}encodeToScreen(e,t){const i=this.encodeToTexture(e,t);if(!i)return!1;const r=this.device.getDefaultCanvasContext().getCurrentFramebuffer({depthStencilFormat:!1});this.textureModel.setProps({backgroundTexture:i}),this.textureModel.predraw(e);const n=e.beginRenderPass({id:"shader-pass-renderer-to-screen",framebuffer:r,clearDepth:!1});return this.textureModel.draw(n),n.end(),!0}renderToTexture(e){return this.encodeToTexture(this.device.commandEncoder,e)}encodeToTexture(e,t){if(e.device!==this.device)throw new Error("ShaderPassRenderer command encoder must belong to the renderer device");const{sourceTexture:i}=t;if(i instanceof X&&!i.isReady)return null;const r=i instanceof X?i.texture:i;if(this.passRenderers.length===0)return r;t.resetHistory&&this.resetHistory(),this.textureModel.setProps({backgroundTexture:r}),this.textureModel.predraw(e);const n=sr(this.swapFramebuffers,r),o=e.beginRenderPass({id:"shader-pass-renderer-seed-source",framebuffer:n,clearColor:[0,0,0,1],clearDepth:!1});this.textureModel.draw(o),o.end();let a=n,s=pe(n),c=!1;try{for(const g of this.passRenderers){g.initializeHistoryTargets(r,this.textureModel,e),g.runComputeOptimization({commandEncoder:e,originalTexture:r,previousTexture:s,runtimeUniforms:t.uniforms||{}});for(const d of g.subPassExecutions){const h=d.output||"previous",l=h==="previous"?or(this.swapFramebuffers,a):g.getOutputFramebuffer(h),f=pe(l),p=g.resolveBindings({execution:d,originalTexture:r,previousTexture:s,outputTexture:f,externalBindings:t.bindings||{}}),u=Qi(this.shaderInputs,d,t.uniforms||{});d.subPassRenderer.prepare({commandEncoder:e,bindings:p,textureScale:ar(p.sourceTexture||s,f),uniforms:u});const v=e.beginRenderPass({id:"shader-pass-renderer-run-pass",framebuffer:l,clearColor:[0,0,0,1],clearDepth:1});d.subPassRenderer.draw(v),v.end(),h==="previous"?(s=f,a=l):g.markTargetWritten(h)}}c=!0}finally{for(const g of this.passRenderers)g.finishFrame(c)}return s}},Vi=class{device;shaderInputs;passDefinition;renderTargets;subPassExecutions;computeRenderer;constructor(e,t,i,r){if(this.device=e,this.shaderInputs=i,this.passDefinition=t,Be(t)){Ji(t.name,t.renderTargets||{}),this.renderTargets=er(e,t.renderTargets||{}),qi(e,t)&&(this.computeRenderer=new Ki(e,t.compute,this.renderTargets,i));const n=this.computeRenderer?t.steps.filter(o=>!t.compute.replacedPasses.includes(o.shaderPass.name)):t.steps;this.subPassExecutions=n.flatMap(o=>this.createStepExecutions(t,o,r));return}Ge(t,t.name),this.renderTargets={},this.subPassExecutions=this.createPassExecutions(t,{ownerName:t.name,flipY:r})}destroy(){this.computeRenderer?.destroy();for(const e of this.subPassExecutions)e.subPassRenderer.destroy();rr(this.renderTargets)}resize(e){nr(this.device,this.renderTargets,e)}runComputeOptimization(e){if(!this.computeRenderer)return;const t=this.resolveInputTexture(this.computeRenderer.optimization.input,e.originalTexture,e.previousTexture);this.computeRenderer.encode(e.commandEncoder,t,e.runtimeUniforms);for(const i of Object.values(this.computeRenderer.optimization.outputs))this.markTargetWritten(i)}resetHistory(){for(const e of Object.values(this.renderTargets))e.historyInitialized=!1,e.writtenThisFrame=!1}initializeHistoryTargets(e,t,i){for(const r of Object.values(this.renderTargets)){if(r.spec.lifetime!=="history"||r.historyInitialized)continue;const n=Ue(r),o=r.spec.initialize||{clearColor:[0,0,0,0]};if(o==="original"){t.setProps({backgroundTexture:e}),t.predraw(i);const a=i.beginRenderPass({id:`${r.name}-initialize-history`,framebuffer:n,clearColor:[0,0,0,0],clearDepth:!1});t.draw(a),a.end()}else i.beginRenderPass({id:`${r.name}-clear-history`,framebuffer:n,clearColor:o.clearColor,clearDepth:!1}).end();r.historyInitialized=!0}}getOutputFramebuffer(e){return this.getRenderTarget(e).framebuffer}markTargetWritten(e){this.getRenderTarget(e).writtenThisFrame=!0}finishFrame(e){for(const t of Object.values(this.renderTargets)){if(e&&t.spec.lifetime==="history"&&t.writtenThisFrame){const i=$e(t),r=Ue(t);t.historyTexture=t.texture,t.historyFramebuffer=t.framebuffer,t.texture=i,t.framebuffer=r,t.historyInitialized=!0}t.writtenThisFrame=!1}}getRenderTarget(e){const t=this.renderTargets[e];if(!t)throw new Error(`${this.getOwnerName()}: unknown render target "${e}"`);return t}resolveBindings(e){const{execution:t,originalTexture:i,previousTexture:r,outputTexture:n,externalBindings:o}=e,a=t.inputs||{sourceTexture:"previous"},s=this.shaderInputs.getModuleBindingValues(t.shaderPass.name),c=Object.fromEntries(Object.entries(o).filter(([h])=>t.shaderPass.bindingLayout?.some(l=>l.name===h))),g={...s,...c},d=t.output||"previous";for(const[h,l]of Object.entries(a)){if(!l)continue;const f=this.resolveInputTexture(l,i,r),p=l in this.renderTargets?this.renderTargets[l]:null;if(d!=="previous"&&l===d&&p?.spec.lifetime!=="history")throw new Error(`${t.ownerName}: subpass cannot read and write render target "${d}" in the same draw`);if(f===n)throw new Error(`${t.ownerName}: subpass cannot sample from the render target it is writing to`);g[h]=f}return"sourceTexture"in g||(g.sourceTexture=r),g}createStepExecutions(e,t,i){return Ge(t.shaderPass,`${e.name}/${t.shaderPass.name}`),this.createPassExecutions(t.shaderPass,{ownerName:`${e.name}/${t.shaderPass.name}`,firstInputs:t.inputs,lastOutput:t.output,uniformOverrides:t.uniforms,flipY:i})}createPassExecutions(e,t){const i=e.passes||[];return i.map((r,n)=>{const o=n===0,a=n===i.length-1,s=o&&t.firstInputs!==void 0?t.firstInputs:r.inputs,c=a&&t.lastOutput!==void 0?t.lastOutput:r.output;return Zi(t.ownerName,s,c,this.renderTargets),{ownerName:t.ownerName,shaderPass:e,subPassRenderer:new Yi(this.device,e,r,t.flipY),inputs:s,output:c,uniforms:ge(t.uniformOverrides,r.uniforms)}})}resolveInputTexture(e,t,i){switch(e){case"original":return t;case"previous":return i;default:{const r=this.getRenderTarget(e);return r.spec.lifetime==="history"&&!r.writtenThisFrame?$e(r):r.texture}}}getOwnerName(){return this.passDefinition.name}},Ki=class{optimization;renderTargets;shaderInputs;computation;parameterBuffer;constructor(e,t,i,r){this.optimization=t,this.renderTargets=i,this.shaderInputs=r,this.parameterBuffer=e.createBuffer({id:`${t.name}-parameters`,byteLength:Math.max(Math.ceil(t.uniformNames.length/4)*16,16),usage:F.UNIFORM|F.COPY_DST});const n=Object.entries(t.outputs).map(([o,a],s)=>({name:o,type:"storage",group:0,location:s+2,access:"write-only",format:i[a].texture.format}));try{this.computation=new ye(e,{id:t.name,source:t.source,shaderLayout:{bindings:[{name:t.uniformBinding,type:"uniform",group:0,location:0},{name:"sourceTexture",type:"texture",group:0,location:1,sampleType:"unfilterable-float"},...n]}})}catch(o){throw this.parameterBuffer.destroy(),o}}encode(e,t,i){const r={...this.shaderInputs.getUniformValues()[this.optimization.uniformModule]||{},...this.optimization.uniforms,...i[this.optimization.uniformModule]||{}},n=new Float32Array(Math.max(Math.ceil(this.optimization.uniformNames.length/4)*4,4));for(const[g,d]of this.optimization.uniformNames.entries()){const h=r[d];n[g]=typeof h=="number"?h:0}this.parameterBuffer.write(n);const o=Object.entries(this.optimization.outputs),a={[this.optimization.uniformBinding]:this.parameterBuffer,sourceTexture:t.view};for(const[g,d]of o)a[g]=this.renderTargets[d].texture.view;this.computation.setBindings(a),this.computation.predraw(e);const s=this.renderTargets[o[0][1]].texture,c=e.beginComputePass({id:this.optimization.name});this.computation.dispatch(c,Math.ceil(s.width/this.optimization.workgroupSize[0]),Math.ceil(s.height/this.optimization.workgroupSize[1]),1),c.end()}destroy(){this.computation.destroy(),this.parameterBuffer.destroy()}},Yi=class{model;shaderPass;subPass;flipY;constructor(e,t,i,r){this.shaderPass=t,this.subPass=i,this.flipY=r;const n=Fi({shaderPass:t,action:i.action||i.filter&&"filter"||i.sampler&&"sample"||"filter",shadingLanguage:e.info.shadingLanguage});this.model=new Z(e,{id:`${t.name}-subpass`,source:n,fs:n,modules:[Hi,t],parameters:{depthWriteEnabled:!1}})}destroy(){this.model.destroy()}prepare(e){const{commandEncoder:t,bindings:i,textureScale:r,uniforms:n}=e;this.model.shaderInputs.setProps({textureTransform:{scale:r,flipY:this.flipY?1:0}}),this.model.shaderInputs.setProps({[this.shaderPass.name]:this.shaderPass.uniforms||{}}),this.model.shaderInputs.setProps({[this.shaderPass.name]:n||{}}),this.model.setBindings(i||{}),this.model.predraw(t)}draw(e){this.model.draw(e)}};function Wi(e){return e.flatMap(t=>Be(t)?t.steps.map(i=>i.shaderPass):[t])}function Be(e){return"steps"in e}function qi(e,t){const i=t.compute;if(!i||e.type!=="webgpu")return!1;const r=Object.values(i.outputs);return r.length===0||r.length>e.limits.maxStorageTexturesPerShaderStage||i.workgroupSize[0]>e.limits.maxComputeWorkgroupSizeX||i.workgroupSize[1]>e.limits.maxComputeWorkgroupSizeY||i.workgroupSize[0]*i.workgroupSize[1]>e.limits.maxComputeInvocationsPerWorkgroup?!1:r.every(n=>{const o=t.renderTargets?.[n];if(!o?.storage)return!1;const a=o.format||e.preferredColorFormat;return e.getTextureFormatCapabilities(a).store})}function Ge(e,t){const i=e.renderTargets;if(i&&Object.keys(i).length>0)throw new Error(`${t}: ShaderPass.renderTargets is not supported; use ShaderPassPipeline.renderTargets instead`)}function Ji(e,t){for(const i of Object.keys(t))if($i.has(i))throw new Error(`${e}: render target name "${i}" is reserved`)}function Zi(e,t,i,r){const n=t||{sourceTexture:"previous"};for(const o of Object.values(n))if(o&&o!=="original"&&o!=="previous"&&!(o in r))throw new Error(`${e}: unknown input source "${o}"`);if(i&&i!=="previous"&&!(i in r))throw new Error(`${e}: unknown output target "${i}"`)}function ge(e,t){if(!(!e&&!t))return{...e||{},...t||{}}}function Qi(e,t,i){return ge(ge(e.getUniformValues()[t.shaderPass.name],t.uniforms),i[t.shaderPass.name])}function er(e,t){const i=e.getCanvasContext().getDrawingBufferSize(),r={};for(const[n,o]of Object.entries(t)){if(o.aliasFor){const a=r[o.aliasFor];if(!a)throw new Error(`${n}: target alias references an unknown earlier target`);const s=fe(i,o.scale),c=o.format||e.preferredColorFormat;if(o.lifetime==="history"||a.spec.lifetime==="history"||!tr(o,a.spec)||a.texture.width!==s[0]||a.texture.height!==s[1]||a.texture.format!==c||o.storage&&!a.spec.storage||!ir(o,a.spec))throw new Error(`${n}: target alias must match a transient target's size, format, and sampler`);r[n]=a;continue}r[n]=Xe(e,n,o,i)}return r}function tr(e,t){const i=e.scale||[1,1],r=t.scale||[1,1];return i[0]===r[0]&&i[1]===r[1]}function ir(e,t){const i=e.sampler||{},r=t.sampler||{},n=Object.entries(i);return n.length===Object.keys(r).length&&n.every(([o,a])=>r[o]===a)}function rr(e){for(const t of new Set(Object.values(e)))t.framebuffer.destroy(),t.texture.destroy(),t.historyFramebuffer?.destroy(),t.historyTexture?.destroy()}function nr(e,t,i){for(const r of new Set(Object.values(t))){const n=fe(i,r.spec.scale);if(r.texture.width===n[0]&&r.texture.height===n[1])continue;r.framebuffer.destroy(),r.texture.destroy(),r.historyFramebuffer?.destroy(),r.historyTexture?.destroy();const o=Xe(e,r.name,r.spec,i);r.texture=o.texture,r.framebuffer=o.framebuffer,r.historyTexture=o.historyTexture,r.historyFramebuffer=o.historyFramebuffer,r.historyInitialized=!1,r.writtenThisFrame=!1}}function Xe(e,t,i,r){const n=fe(r,i.scale),{texture:o,framebuffer:a}=He(e,t,i,n);let s,c;if(i.lifetime==="history"){const g=He(e,`${t}-history`,i,n);s=g.texture,c=g.framebuffer}return{name:t,spec:i,texture:o,framebuffer:a,historyTexture:s,historyFramebuffer:c,historyInitialized:!1,writtenThisFrame:!1}}function He(e,t,i,r){const n=e.createTexture({id:`${t}-texture`,width:r[0],height:r[1],format:i.format||e.preferredColorFormat,usage:C.SAMPLE|C.RENDER|C.COPY_SRC|C.COPY_DST|(i.storage&&e.type==="webgpu"&&e.getTextureFormatCapabilities(i.format||e.preferredColorFormat).store?C.STORAGE:0),...i.sampler?{sampler:i.sampler}:{}});return{texture:n,framebuffer:e.createFramebuffer({id:`${t}-framebuffer`,width:r[0],height:r[1],colorAttachments:[n]})}}function $e(e){if(!e.historyTexture)throw new Error(`${e.name}: transient render target has no history texture`);return e.historyTexture}function Ue(e){if(!e.historyFramebuffer)throw new Error(`${e.name}: transient render target has no history framebuffer`);return e.historyFramebuffer}function fe(e,t=[1,1]){return[Math.max(1,Math.round(e[0]*t[0])),Math.max(1,Math.round(e[1]*t[1]))]}function pe(e){const t=e.colorAttachments[0]?.texture;if(!t)throw new Error("ShaderPassRenderer: framebuffer is missing a color attachment texture");return t}function or(e,t){return t===e.current?e.next:e.current}function sr(e,t){return pe(e.current)===t?e.next:e.current}function ar(e,t){const i=e.width/e.height,r=t.width/t.height;return r>i?[1,r/i]:[i/r,1]}var cr=[0,1,1,1],lr={isActive:"i32",indexMode:"i32",batchIndex:"i32",isHighlightActive:"i32",highlightedBatchIndex:"i32",highlightedObjectIndex:"i32",highlightColor:"vec4<f32>"},z=`precision highp float;
precision highp int;

layout(std140) uniform pickingUniforms {
  int isActive;
  int indexMode;
  int batchIndex;

  int isHighlightActive;
  int highlightedBatchIndex;
  int highlightedObjectIndex;
  vec4 highlightColor;
} picking;
`,me=`struct pickingUniforms {
  isActive: i32,
  indexMode: i32,
  batchIndex: i32,

  isHighlightActive: i32,
  highlightedBatchIndex: i32,
  highlightedObjectIndex: i32,
  highlightColor: vec4<f32>,
};

@group(0) @binding(auto) var<uniform> picking: pickingUniforms;
`;function hr(e={},t){const i={...t};switch(e.isActive!==void 0&&(i.isActive=!!e.isActive),e.indexMode){case"instance":i.indexMode=0;break;case"attribute":i.indexMode=1;break;case"vertex":i.indexMode=2;break;case void 0:}switch(typeof e.batchIndex=="number"&&(i.batchIndex=e.batchIndex),e.highlightedObjectIndex){case void 0:break;case null:i.isHighlightActive=!1,i.highlightedObjectIndex=-1;break;default:i.isHighlightActive=!0,i.highlightedObjectIndex=e.highlightedObjectIndex}switch(e.highlightedBatchIndex){case void 0:break;case null:i.isHighlightActive=!1,i.highlightedBatchIndex=-1;break;default:i.isHighlightActive=!0,i.highlightedBatchIndex=e.highlightedBatchIndex}return e.highlightColor&&(i.highlightColor=e.highlightColor),i}var J={props:{},uniforms:{},name:"picking",uniformTypes:lr,defaultUniforms:{isActive:!1,indexMode:0,batchIndex:0,isHighlightActive:!1,highlightedBatchIndex:-1,highlightedObjectIndex:-1,highlightColor:cr},getUniforms:hr},Ve=1,ur=new Int32Array([-1,-1,0,0]),Ke=14,B=8;function xe(e,t="color",i=e==="webgpu"){if(t==="auto")return i?"index":"color";if(t==="index"&&!i)throw new Error(`Picking mode "${t}" requires WebGPU or a WebGL device that supports renderable rg32sint textures.`);return t}function Ie(e){return e.type==="webgpu"||e.type==="webgl"&&e.isTextureFormatRenderable("rg32sint")}var dr=xe;function Ye(e){return{objectIndex:e[0]===-1?null:e[0],batchIndex:e[1]===-1?null:e[1]}}function We(e){const t=e[0]+e[1]*256+e[2]*65536;if(t===0)return{objectIndex:null,batchIndex:null};const i=e[3]>0?e[3]-1:0;return{objectIndex:t-1,batchIndex:i}}var gr=class _e{device;props;mode;pickInfo={batchIndex:null,objectIndex:null};framebuffer=null;lastMousePosition=null;tooltipElement=null;static defaultProps={shaderInputs:void 0,onObjectPicked:()=>{},getTooltip:()=>null,mode:"color",backend:"color"};constructor(t,i){this.device=t,this.props={..._e.defaultProps,...i};const r=i.mode??i.backend??_e.defaultProps.mode;this.props.mode=r,this.props.backend=r,this.mode=xe(this.device.type,r,Ie(this.device))}destroy(){this.framebuffer?.destroy(),this.tooltipElement?.remove(),this.tooltipElement=null}getFramebuffer(){return this.framebuffer||(this.framebuffer=this.mode==="index"?this.createIndexFramebuffer():this.createColorFramebuffer()),this.framebuffer}clearPickState(){this.lastMousePosition=null,this.setPickingProps({highlightedBatchIndex:null,highlightedObjectIndex:null}),this.hideTooltip()}shouldPick(t,i={}){if(!t)return this.lastMousePosition&&this.clearPickState(),!1;const[r,n]=t;return!i.force&&this.lastMousePosition&&this.lastMousePosition[0]===r&&this.lastMousePosition[1]===n?!1:(this.lastMousePosition=[r,n],!0)}beginRenderPass(){const t=this.getFramebuffer();return t.resize(this.device.getDefaultCanvasContext().getDevicePixelSize()),this.setPickingProps({isActive:!0}),this.mode==="index"?this.device.beginRenderPass({framebuffer:t,clearColors:[new Float32Array([0,0,0,0]),ur],clearDepth:1}):this.device.beginRenderPass({framebuffer:t,clearColor:[0,0,0,0],clearDepth:1})}async updatePickInfo(t){const i=this.getFramebuffer(),r=this.getPickPosition(t),n=await this.readPickInfo(i,r);return n?(this.hasPickInfoChanged(n)&&(this.pickInfo=n,this.props.onObjectPicked(n)),this.updateTooltip(n,t),this.setPickingProps({isActive:!1,highlightedBatchIndex:n.batchIndex,highlightedObjectIndex:n.objectIndex}),this.pickInfo):null}getPickPosition(t){const i=this.device.type!=="webgpu",r=this.device.getDefaultCanvasContext().cssToDevicePixels(t,i);return[r.x+Math.floor(r.width/2),r.y+Math.floor(r.height/2)]}createIndexFramebuffer(){const t=this.device.createTexture({format:"rgba8unorm",width:1,height:1,usage:C.RENDER_ATTACHMENT}),i=this.device.createTexture({format:"rg32sint",width:1,height:1,usage:C.RENDER_ATTACHMENT|C.COPY_SRC});return this.device.createFramebuffer({colorAttachments:[t,i],depthStencilAttachment:"depth24plus"})}createColorFramebuffer(){const t=this.device.createTexture({format:"rgba8unorm",width:1,height:1,usage:C.RENDER_ATTACHMENT|C.COPY_SRC});return this.device.createFramebuffer({colorAttachments:[t],depthStencilAttachment:"depth24plus"})}setPickingProps(t){this.props.shaderInputs?.setProps({picking:t})}async readPickInfo(t,i){return this.mode==="index"?this.readIndexPickInfo(t,i):this.readColorPickInfo(t,i)}async readIndexPickInfo(t,[i,r]){if(this.device.type==="webgpu"){const o=t.colorAttachments[Ve]?.texture;if(!o)return null;const a=o.computeMemoryLayout({width:1,height:1}),s=this.device.createBuffer({byteLength:a.byteLength,usage:F.COPY_DST|F.MAP_READ});try{o.readBuffer({x:i,y:r,width:1,height:1},s);const c=await s.readAsync(0,a.byteLength);return Ye(new Int32Array(c.buffer,c.byteOffset,2))}finally{s.destroy()}}const n=this.device.readPixelsToArrayWebGL(t,{sourceX:i,sourceY:r,sourceWidth:1,sourceHeight:1,sourceAttachment:Ve});return n?Ye(new Int32Array(n.buffer,n.byteOffset,2)):null}async readColorPickInfo(t,[i,r]){if(this.device.type==="webgpu"){const o=t.colorAttachments[0]?.texture;if(!o)return null;const a=o.computeMemoryLayout({width:1,height:1}),s=this.device.createBuffer({byteLength:a.byteLength,usage:F.COPY_DST|F.MAP_READ});try{o.readBuffer({x:i,y:r,width:1,height:1},s);const c=await s.readAsync(0,a.byteLength);return We(new Uint8Array(c.buffer,c.byteOffset,4))}finally{s.destroy()}}const n=this.device.readPixelsToArrayWebGL(t,{sourceX:i,sourceY:r,sourceWidth:1,sourceHeight:1,sourceAttachment:0});return n?We(new Uint8Array(n.buffer,n.byteOffset,4)):null}hasPickInfoChanged(t){return t.objectIndex!==this.pickInfo.objectIndex||t.batchIndex!==this.pickInfo.batchIndex}updateTooltip(t,i){const r=this.props.getTooltip(t);if(!r){this.hideTooltip();return}const n=this.getOrCreateTooltipElement();n&&(n.textContent=r,n.style.display="block",this.positionTooltip(n,i))}hideTooltip(){this.tooltipElement&&(this.tooltipElement.style.display="none")}getOrCreateTooltipElement(){if(this.tooltipElement)return this.tooltipElement;if(typeof document>"u"||typeof window>"u"||typeof HTMLCanvasElement>"u"||typeof this.device.getDefaultCanvasContext!="function")return null;const t=this.device.getDefaultCanvasContext().canvas;if(!(t instanceof HTMLCanvasElement)||!t.parentElement)return null;const i=document.createElement("div");i.style.position="absolute",i.style.zIndex="12",i.style.display="none",i.style.maxWidth="220px",i.style.padding="8px 10px",i.style.borderRadius="6px",i.style.background="rgba(15, 23, 42, 0.92)",i.style.color="#f8fafc",i.style.font="600 13px/1.35 system-ui, sans-serif",i.style.pointerEvents="none",i.style.whiteSpace="nowrap",i.style.boxShadow="0 10px 24px rgba(15, 23, 42, 0.22)";const r=t.parentElement;return window.getComputedStyle(r).position==="static"&&(r.style.position="relative"),r.appendChild(i),this.tooltipElement=i,i}positionTooltip(t,i){if(typeof HTMLCanvasElement>"u"||typeof this.device.getDefaultCanvasContext!="function")return;const r=this.device.getDefaultCanvasContext().canvas;if(!(r instanceof HTMLCanvasElement))return;const n=Math.max(B,r.clientWidth-t.offsetWidth-B),o=Math.max(B,r.clientHeight-t.offsetHeight-B),a=Math.min(i[0]+Ke,n),s=Math.min(i[1]+Ke,o);t.style.left=`${Math.max(B,a)}px`,t.style.top=`${Math.max(B,s)}px`}},fr=`${me}

const COLOR_PICKING_INVALID_INDEX = -1;
const COLOR_PICKING_MAX_OBJECT_INDEX = 16777214;
const COLOR_PICKING_MAX_BATCH_INDEX = 254;

fn picking_setObjectIndex(objectIndex: i32) -> i32 {
  return objectIndex;
}

fn picking_isObjectHighlighted(objectIndex: i32) -> bool {
  return
    picking.isHighlightActive != 0 &&
    picking.highlightedBatchIndex == picking.batchIndex &&
    picking.highlightedObjectIndex == objectIndex;
}

fn picking_filterHighlightColor(color: vec4<f32>, objectIndex: i32) -> vec4<f32> {
  if (picking.isActive != 0 || !picking_isObjectHighlighted(objectIndex)) {
    return color;
  }

  let highLightAlpha = picking.highlightColor.a;
  let blendedAlpha = highLightAlpha + color.a * (1.0 - highLightAlpha);
  if (blendedAlpha == 0.0) {
    return vec4<f32>(color.rgb, 0.0);
  }

  let highLightRatio = highLightAlpha / blendedAlpha;
  let blendedRGB = mix(color.rgb, picking.highlightColor.rgb, highLightRatio);
  return vec4<f32>(blendedRGB, blendedAlpha);
}

fn picking_canEncodePickInfo(objectIndex: i32) -> bool {
  return
    objectIndex != COLOR_PICKING_INVALID_INDEX &&
    objectIndex >= 0 &&
    objectIndex <= COLOR_PICKING_MAX_OBJECT_INDEX &&
    picking.batchIndex >= 0 &&
    picking.batchIndex <= COLOR_PICKING_MAX_BATCH_INDEX;
}

fn picking_getPickingColor(objectIndex: i32) -> vec4<f32> {
  if (!picking_canEncodePickInfo(objectIndex)) {
    return vec4<f32>(0.0, 0.0, 0.0, 0.0);
  }

  let encodedObjectIndex = objectIndex + 1;
  let red = encodedObjectIndex % 256;
  let green = (encodedObjectIndex / 256) % 256;
  let blue = (encodedObjectIndex / 65536) % 256;
  let alpha = picking.batchIndex + 1;

  return vec4<f32>(
    f32(red) / 255.0,
    f32(green) / 255.0,
    f32(blue) / 255.0,
    f32(alpha) / 255.0
  );
}

fn picking_filterPickingColor(color: vec4<f32>, objectIndex: i32) -> vec4<f32> {
  if (picking.isActive != 0) {
    if (!picking_canEncodePickInfo(objectIndex)) {
      discard;
    }
    return picking_getPickingColor(objectIndex);
  }

  return color;
}
`,pr=`${z}

const int INDEX_PICKING_MODE_INSTANCE = 0;
const int INDEX_PICKING_MODE_CUSTOM = 1;

const int COLOR_PICKING_INVALID_INDEX = -1;

flat out int picking_objectIndex;

void picking_setObjectIndex(int objectIndex) {
  switch (picking.indexMode) {
    case INDEX_PICKING_MODE_INSTANCE:
      picking_objectIndex = gl_InstanceID;
      break;
    case INDEX_PICKING_MODE_CUSTOM:
      picking_objectIndex = objectIndex;
      break;
  }
}
`,mr=`${z}

const int COLOR_PICKING_INVALID_INDEX = -1;
const int COLOR_PICKING_MAX_OBJECT_INDEX = 16777214;
const int COLOR_PICKING_MAX_BATCH_INDEX = 254;

flat in int picking_objectIndex;

bool picking_isFragmentHighlighted() {
  return
    bool(picking.isHighlightActive) &&
    picking.highlightedBatchIndex == picking.batchIndex &&
    picking.highlightedObjectIndex == picking_objectIndex
    ;
}

vec4 picking_filterHighlightColor(vec4 color) {
  if (bool(picking.isActive)) {
    return color;
  }

  if (!picking_isFragmentHighlighted()) {
    return color;
  }

  float highLightAlpha = picking.highlightColor.a;
  float blendedAlpha = highLightAlpha + color.a * (1.0 - highLightAlpha);
  float highLightRatio = highLightAlpha / blendedAlpha;

  vec3 blendedRGB = mix(color.rgb, picking.highlightColor.rgb, highLightRatio);
  return vec4(blendedRGB, blendedAlpha);
}

bool picking_canEncodePickInfo(int objectIndex) {
  return
    objectIndex != COLOR_PICKING_INVALID_INDEX &&
    objectIndex >= 0 &&
    objectIndex <= COLOR_PICKING_MAX_OBJECT_INDEX &&
    picking.batchIndex >= 0 &&
    picking.batchIndex <= COLOR_PICKING_MAX_BATCH_INDEX;
}

vec4 picking_getPickingColor() {
  if (!picking_canEncodePickInfo(picking_objectIndex)) {
    return vec4(0.0);
  }

  int encodedObjectIndex = picking_objectIndex + 1;
  int red = encodedObjectIndex % 256;
  int green = (encodedObjectIndex / 256) % 256;
  int blue = (encodedObjectIndex / 65536) % 256;
  int alpha = picking.batchIndex + 1;

  return vec4(float(red), float(green), float(blue), float(alpha)) / 255.0;
}

vec4 picking_filterPickingColor(vec4 color) {
  if (bool(picking.isActive)) {
    if (!picking_canEncodePickInfo(picking_objectIndex)) {
      discard;
    }
    return picking_getPickingColor();
  }

  return color;
}

vec4 picking_filterColor(vec4 color) {
  vec4 outColor = color;
  outColor = picking_filterHighlightColor(outColor);
  outColor = picking_filterPickingColor(outColor);
  return outColor;
}
`,be={...J,name:"picking",source:fr,vs:pr,fs:mr},xr=`${me}

const COLOR_PICKING_INVALID_INDEX = -1;
const COLOR_PICKING_MAX_OBJECT_INDEX = 16777214;
const COLOR_PICKING_MAX_BATCH_INDEX = 254;

fn picking_getInstanceObjectIndex(instanceIndex: u32) -> i32 {
  return i32(instanceIndex);
}

fn picking_getVertexObjectIndex(vertexIndex: u32) -> i32 {
  return i32(vertexIndex);
}

fn picking_getAttributeObjectIndex(objectIndex: i32) -> i32 {
  return objectIndex;
}

fn picking_setObjectIndex(objectIndex: i32) -> i32 {
  return picking_getAttributeObjectIndex(objectIndex);
}

fn picking_isObjectHighlighted(objectIndex: i32) -> bool {
  return
    picking.isHighlightActive != 0 &&
    picking.highlightedBatchIndex == picking.batchIndex &&
    picking.highlightedObjectIndex == objectIndex;
}

fn picking_filterHighlightColor(color: vec4<f32>, objectIndex: i32) -> vec4<f32> {
  if (picking.isActive != 0 || !picking_isObjectHighlighted(objectIndex)) {
    return color;
  }

  let highLightAlpha = picking.highlightColor.a;
  let blendedAlpha = highLightAlpha + color.a * (1.0 - highLightAlpha);
  if (blendedAlpha == 0.0) {
    return vec4<f32>(color.rgb, 0.0);
  }

  let highLightRatio = highLightAlpha / blendedAlpha;
  let blendedRGB = mix(color.rgb, picking.highlightColor.rgb, highLightRatio);
  return vec4<f32>(blendedRGB, blendedAlpha);
}

fn picking_canEncodePickInfo(objectIndex: i32) -> bool {
  return
    objectIndex != COLOR_PICKING_INVALID_INDEX &&
    objectIndex >= 0 &&
    objectIndex <= COLOR_PICKING_MAX_OBJECT_INDEX &&
    picking.batchIndex >= 0 &&
    picking.batchIndex <= COLOR_PICKING_MAX_BATCH_INDEX;
}

fn picking_getPickingColor(objectIndex: i32) -> vec4<f32> {
  if (!picking_canEncodePickInfo(objectIndex)) {
    return vec4<f32>(0.0, 0.0, 0.0, 0.0);
  }

  let encodedObjectIndex = objectIndex + 1;
  let red = encodedObjectIndex % 256;
  let green = (encodedObjectIndex / 256) % 256;
  let blue = (encodedObjectIndex / 65536) % 256;
  let alpha = picking.batchIndex + 1;

  return vec4<f32>(
    f32(red) / 255.0,
    f32(green) / 255.0,
    f32(blue) / 255.0,
    f32(alpha) / 255.0
  );
}

fn picking_filterPickingColor(color: vec4<f32>, objectIndex: i32) -> vec4<f32> {
  if (picking.isActive != 0) {
    if (!picking_canEncodePickInfo(objectIndex)) {
      discard;
    }
    return picking_getPickingColor(objectIndex);
  }

  return color;
}

fn picking_filterColor(color: vec4<f32>, objectIndex: i32) -> vec4<f32> {
  var outColor = color;
  outColor = picking_filterHighlightColor(outColor, objectIndex);
  outColor = picking_filterPickingColor(outColor, objectIndex);
  return outColor;
}
`,Ir=`${z}

const int INDEX_PICKING_MODE_INSTANCE = 0;
const int INDEX_PICKING_MODE_ATTRIBUTE = 1;
const int INDEX_PICKING_MODE_VERTEX = 2;

flat out int picking_objectIndex;

void picking_setObjectIndex(int objectIndex) {
  switch (picking.indexMode) {
    case INDEX_PICKING_MODE_INSTANCE:
      picking_objectIndex = gl_InstanceID;
      break;
    case INDEX_PICKING_MODE_ATTRIBUTE:
      picking_objectIndex = objectIndex;
      break;
    case INDEX_PICKING_MODE_VERTEX:
      picking_objectIndex = gl_VertexID;
      break;
  }
}
`,br=`${z}

const int COLOR_PICKING_INVALID_INDEX = -1;
const int COLOR_PICKING_MAX_OBJECT_INDEX = 16777214;
const int COLOR_PICKING_MAX_BATCH_INDEX = 254;

flat in int picking_objectIndex;

bool picking_isFragmentHighlighted() {
  return
    bool(picking.isHighlightActive) &&
    picking.highlightedBatchIndex == picking.batchIndex &&
    picking.highlightedObjectIndex == picking_objectIndex
    ;
}

vec4 picking_filterHighlightColor(vec4 color) {
  if (bool(picking.isActive)) {
    return color;
  }

  if (!picking_isFragmentHighlighted()) {
    return color;
  }

  float highLightAlpha = picking.highlightColor.a;
  float blendedAlpha = highLightAlpha + color.a * (1.0 - highLightAlpha);
  float highLightRatio = highLightAlpha / blendedAlpha;

  vec3 blendedRGB = mix(color.rgb, picking.highlightColor.rgb, highLightRatio);
  return vec4(blendedRGB, blendedAlpha);
}

bool picking_canEncodePickInfo(int objectIndex) {
  return
    objectIndex != COLOR_PICKING_INVALID_INDEX &&
    objectIndex >= 0 &&
    objectIndex <= COLOR_PICKING_MAX_OBJECT_INDEX &&
    picking.batchIndex >= 0 &&
    picking.batchIndex <= COLOR_PICKING_MAX_BATCH_INDEX;
}

vec4 picking_getPickingColor() {
  if (!picking_canEncodePickInfo(picking_objectIndex)) {
    return vec4(0.0);
  }

  int encodedObjectIndex = picking_objectIndex + 1;
  int red = encodedObjectIndex % 256;
  int green = (encodedObjectIndex / 256) % 256;
  int blue = (encodedObjectIndex / 65536) % 256;
  int alpha = picking.batchIndex + 1;

  return vec4(float(red), float(green), float(blue), float(alpha)) / 255.0;
}

vec4 picking_filterPickingColor(vec4 color) {
  if (bool(picking.isActive)) {
    if (!picking_canEncodePickInfo(picking_objectIndex)) {
      discard;
    }
    return picking_getPickingColor();
  }

  return color;
}

vec4 picking_filterColor(vec4 color) {
  vec4 outColor = color;
  outColor = picking_filterHighlightColor(outColor);
  outColor = picking_filterPickingColor(outColor);
  return outColor;
}
`,qe={...J,name:"picking",source:xr,vs:Ir,fs:br},vr=`${me}

const INDEX_PICKING_MODE_INSTANCE = 0;
const INDEX_PICKING_MODE_ATTRIBUTE = 1;
const INDEX_PICKING_MODE_VERTEX = 2;
const INDEX_PICKING_INVALID_INDEX = -1; // 2^32 - 1

/**
 * WGSL shaders need to carry the returned object index through their own stage outputs.
 */
fn picking_getInstanceObjectIndex(instanceIndex: u32) -> i32 {
  return i32(instanceIndex);
}

fn picking_getVertexObjectIndex(vertexIndex: u32) -> i32 {
  return i32(vertexIndex);
}

fn picking_getAttributeObjectIndex(objectIndex: i32) -> i32 {
  return objectIndex;
}

fn picking_setObjectIndex(objectIndex: i32) -> i32 {
  return picking_getAttributeObjectIndex(objectIndex);
}

fn picking_isObjectHighlighted(objectIndex: i32) -> bool {
  return
    picking.isHighlightActive != 0 &&
    picking.highlightedBatchIndex == picking.batchIndex &&
    picking.highlightedObjectIndex == objectIndex;
}

fn picking_filterHighlightColor(color: vec4<f32>, objectIndex: i32) -> vec4<f32> {
  if (picking.isActive != 0 || !picking_isObjectHighlighted(objectIndex)) {
    return color;
  }

  let highLightAlpha = picking.highlightColor.a;
  let blendedAlpha = highLightAlpha + color.a * (1.0 - highLightAlpha);
  if (blendedAlpha == 0.0) {
    return vec4<f32>(color.rgb, 0.0);
  }

  let highLightRatio = highLightAlpha / blendedAlpha;
  let blendedRGB = mix(color.rgb, picking.highlightColor.rgb, highLightRatio);
  return vec4<f32>(blendedRGB, blendedAlpha);
}

fn picking_filterPickingColor(color: vec4<f32>, objectIndex: i32) -> vec4<f32> {
  if (picking.isActive != 0 && objectIndex == INDEX_PICKING_INVALID_INDEX) {
    discard;
  }
  return color;
}

fn picking_getPickingColor(objectIndex: i32) -> vec2<i32> {
  return vec2<i32>(objectIndex, picking.batchIndex);
}

`,_r=`${z}

const int INDEX_PICKING_MODE_INSTANCE = 0;
const int INDEX_PICKING_MODE_ATTRIBUTE = 1;
const int INDEX_PICKING_MODE_VERTEX = 2;

const int INDEX_PICKING_INVALID_INDEX = -1; // 2^32 - 1

flat out int picking_objectIndex;

/**
 * Vertex shaders should call this function to set the object index.
 * If using instance or vertex mode, the argument is ignored and 0 can be supplied.
 */
void picking_setObjectIndex(int objectIndex) {
  switch (picking.indexMode) {
    case INDEX_PICKING_MODE_INSTANCE:
      picking_objectIndex = gl_InstanceID;
      break;
    case INDEX_PICKING_MODE_ATTRIBUTE:
      picking_objectIndex = objectIndex;
      break;
    case INDEX_PICKING_MODE_VERTEX:
      picking_objectIndex = gl_VertexID;
      break;
  }
}
`,Tr=`${z}

const int INDEX_PICKING_INVALID_INDEX = -1; // 2^32 - 1

flat in int picking_objectIndex;

/**
 * Check if this vertex is highlighted (part of the selected batch and object)
 */ 
bool picking_isFragmentHighlighted() {
  return 
    bool(picking.isHighlightActive) &&
    picking.highlightedBatchIndex == picking.batchIndex &&
    picking.highlightedObjectIndex == picking_objectIndex
    ;
}

/**
 * Returns highlight color if this item is selected.
 */
vec4 picking_filterHighlightColor(vec4 color) {
  // If we are still picking, we don't highlight
  if (bool(picking.isActive)) {
    return color;
  }

  // If we are not highlighted, return color as is
  if (!picking_isFragmentHighlighted()) {
    return color;
  }
   
  // Blend in highlight color based on its alpha value
  float highLightAlpha = picking.highlightColor.a;
  float blendedAlpha = highLightAlpha + color.a * (1.0 - highLightAlpha);
  float highLightRatio = highLightAlpha / blendedAlpha;

  vec3 blendedRGB = mix(color.rgb, picking.highlightColor.rgb, highLightRatio);
  return vec4(blendedRGB, blendedAlpha);
}

/*
 * Returns picking color if picking enabled else unmodified argument.
 */
ivec4 picking_getPickingColor() {
  // Assumes that colorAttachment0 is rg32int
  // TODO? - we could render indices into a second color attachment and not mess with fragColor
  return ivec4(picking_objectIndex, picking.batchIndex, 0, 0);
}

vec4 picking_filterPickingColor(vec4 color) {
  if (bool(picking.isActive)) {
    if (picking_objectIndex == INDEX_PICKING_INVALID_INDEX) {
      discard;
    }
  }
  return color;
}

/*
 * Returns picking color if picking is enabled if not
 * highlight color if this item is selected, otherwise unmodified argument.
 */
vec4 picking_filterColor(vec4 color) {
  vec4 outColor = color;
  outColor = picking_filterHighlightColor(outColor);
  outColor = picking_filterPickingColor(outColor);
  return outColor;
}
`,ve={...J,name:"picking",source:vr,vs:_r,fs:Tr},Pr={...J,name:"picking",source:ve.source,vs:be.vs,fs:be.fs};function Cr(e){return Ie(e)?ve:qe}var yr=class{device;framebuffer=null;shaderInputs;constructor(e,t){this.device=e,this.shaderInputs=t}destroy(){this.framebuffer?.destroy()}getFramebuffer(){return this.framebuffer||(this.framebuffer=this.device.createFramebuffer({colorAttachments:["rgba8unorm"],depthStencilAttachment:"depth24plus"})),this.framebuffer}clearPickState(){this.shaderInputs.setProps({picking:{highlightedObjectColor:null}})}beginRenderPass(){const e=this.getFramebuffer();return e.resize(this.device.getCanvasContext().getDevicePixelSize()),this.shaderInputs.setProps({picking:{isActive:!0}}),this.device.beginRenderPass({framebuffer:e,clearColor:[0,0,0,0],clearDepth:1})}updatePickState(e){const t=this.getFramebuffer(),[i,r]=this.getPickPosition(e);let n=[...this.device.readPixelsToArrayWebGL(t,{sourceX:i,sourceY:r,sourceWidth:1,sourceHeight:1})].map(o=>o/255);n[0]+n[1]+n[2]>0||(n=null),this.shaderInputs.setProps({picking:{isActive:!1,highlightedObjectColor:n}})}getPickPosition(e){const t=this.device.getCanvasContext().cssToDevicePixels(e);return[t.x+Math.floor(t.width/2),t.y+Math.floor(t.height/2)]}},kr=vt,Ar=X;export{nt as AnimationAction,lt as AnimationClip,tt as AnimationClipController,Pe as AnimationLoop,Lt as AnimationLoopTemplate,dt as AnimationMixer,st as AnimationTrack,xt as Animator,Ar as AsyncTexture,ke as BackgroundTextureModel,kt as BufferTransform,Z as ClipSpace,ye as Computation,le as ConeGeometry,St as CubeGeometry,_i as CylinderGeometry,vi as DirectionalLightModel,Ot as DynamicBuffer,X as DynamicTexture,Ct as GPUGeometry,H as Geometry,gt as GroupNode,Ci as IcoSphereGeometry,Rt as KeyFrames,yr as LegacyPickingManager,ut as Material,ft as MaterialFactory,Ce as Model,ht as ModelNode,zt as OrbitControls,gr as PickingManager,ki as PlaneGeometry,fi as PointLightModel,at as ScenegraphNode,Q as ShaderInputs,Ui as ShaderPassRenderer,Ae as SphereGeometry,Ii as SpotLightModel,de as Swap,ji as SwapBuffers,Fe as SwapFramebuffers,At as TextureTransform,It as Timeline,ce as TruncatedConeGeometry,Li as VideoTexture,he as _resolveLoadFileUrl,ct as applyMorphTargets,_t as cancelAnimationFramePolyfill,be as colorPicking,mt as decodeMorphTargetAttribute,ot as evaluateAnimationSampler,Cr as getIndexPickingModule,qe as indexColorPicking,ve as indexPicking,kr as legacyColorPicking,Si as loadImage,wi as loadImageBitmap,Nt as makeAnimationLoop,Pt as makeInterleavedGeometry,Oi as makeRandomGenerator,Pr as picking,bt as requestAnimationFramePolyfill,dr as resolvePickingBackend,xe as resolvePickingMode,Mi as setPathPrefix,pt as simplifyMesh,Ie as supportsIndexPicking,rt as updateMorphTargetBuffers,it as updateSkinJointMatrices};
