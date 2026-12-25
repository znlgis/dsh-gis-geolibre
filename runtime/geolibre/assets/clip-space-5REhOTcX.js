import{n as f,r as v,t as _}from"./stats-manager-BHoCJ2PJ.js";import{d as w}from"./dynamic-buffer-B6a8l87V.js";import{b as s}from"./array-utils-flat-Dw4mwYaA.js";import{s as A,t as b}from"./model-CHz4T7Rf.js";import{n as P,r as C}from"./normalize-byte-colors-CSH6MYEm.js";var T="set luma.log.level=1 (or higher) to trace rendering",c="No matching device found. Ensure `@luma.gl/webgl` and/or `@luma.gl/webgpu` modules are imported.",m=new class a{static defaultProps={...f,type:"best-available",adapters:void 0,waitForPageLoad:!0};stats=_;log=s;VERSION="9.4.2";spector;preregisteredAdapters=new Map;constructor(){if(globalThis.luma){if(globalThis.luma.VERSION!==this.VERSION)throw s.error(`Found luma.gl ${globalThis.luma.VERSION} while initialzing ${this.VERSION}`)(),s.error("'yarn why @luma.gl/core' can help identify the source of the conflict")(),new Error("luma.gl - multiple versions detected: see console log");s.error("This version of luma.gl has already been initialized")()}s.log(1,`${this.VERSION} - ${T}`)(),globalThis.luma=this}async createDevice(i={}){const e={...a.defaultProps,...i},n=this.selectAdapter(e.type,e.adapters);if(!n)throw new Error(c);return e.waitForPageLoad&&await n.pageLoaded,await n.create(e)}async attachDevice(i,e){const n=this._getTypeFromHandle(i,e.adapters),o=n&&this.selectAdapter(n,e.adapters);if(!o)throw new Error(c);return await o?.attach?.(i,e)}registerAdapters(i){for(const e of i)this.preregisteredAdapters.set(e.type,e)}getSupportedAdapters(i=[]){const e=this._getAdapterMap(i);return Array.from(e).map(([,n])=>n).filter(n=>n.isSupported?.()).map(n=>n.type)}getBestAvailableAdapterType(i=[]){const e=["webgpu","webgl","null"],n=this._getAdapterMap(i);for(const o of e)if(n.get(o)?.isSupported?.())return o;return null}selectAdapter(i,e=[]){let n=i;i==="best-available"&&(n=this.getBestAvailableAdapterType(e));const o=this._getAdapterMap(e);return n&&o.get(n)||null}enforceWebGL2(i=!0,e=[]){const n=this._getAdapterMap(e).get("webgl");n||s.warn("enforceWebGL2: webgl adapter not found")(),n?.enforceWebGL2?.(i)}setDefaultDeviceProps(i){Object.assign(a.defaultProps,i)}_getAdapterMap(i=[]){const e=new Map(this.preregisteredAdapters);for(const n of i)e.set(n.type,n);return e}_getTypeFromHandle(i,e=[]){return i instanceof WebGL2RenderingContext?"webgl":typeof GPUDevice<"u"&&i instanceof GPUDevice||i?.queue?"webgpu":i===null?"null":(i instanceof WebGLRenderingContext?s.warn("WebGL1 is not supported",i)():s.warn("Unknown handle type",i)(),null)}},F={props:{},uniforms:{},name:"picking",uniformTypes:{isActive:"f32",isAttribute:"f32",isHighlightActive:"f32",useByteColors:"f32",highlightedObjectColor:"vec3<f32>",highlightColor:"vec4<f32>"},defaultUniforms:{isActive:!1,isAttribute:!1,isHighlightActive:!1,useByteColors:!0,highlightedObjectColor:[0,0,0],highlightColor:[0,1,1,1]},vs:`layout(std140) uniform pickingUniforms {
  float isActive;
  float isAttribute;
  float isHighlightActive;
  float useByteColors;
  vec3 highlightedObjectColor;
  vec4 highlightColor;
} picking;

out vec4 picking_vRGBcolor_Avalid;

// Normalize unsigned byte color to 0-1 range
vec3 picking_normalizeColor(vec3 color) {
  return picking.useByteColors > 0.5 ? color / 255.0 : color;
}

// Normalize unsigned byte color to 0-1 range
vec4 picking_normalizeColor(vec4 color) {
  return picking.useByteColors > 0.5 ? color / 255.0 : color;
}

bool picking_isColorZero(vec3 color) {
  return dot(color, vec3(1.0)) < 0.00001;
}

bool picking_isColorValid(vec3 color) {
  return dot(color, vec3(1.0)) > 0.00001;
}

// Check if this vertex is highlighted 
bool isVertexHighlighted(vec3 vertexColor) {
  vec3 highlightedObjectColor = picking_normalizeColor(picking.highlightedObjectColor);
  return
    bool(picking.isHighlightActive) && picking_isColorZero(abs(vertexColor - highlightedObjectColor));
}

// Set the current picking color
void picking_setPickingColor(vec3 pickingColor) {
  pickingColor = picking_normalizeColor(pickingColor);

  if (bool(picking.isActive)) {
    // Use alpha as the validity flag. If pickingColor is [0, 0, 0] fragment is non-pickable
    picking_vRGBcolor_Avalid.a = float(picking_isColorValid(pickingColor));

    if (!bool(picking.isAttribute)) {
      // Stores the picking color so that the fragment shader can render it during picking
      picking_vRGBcolor_Avalid.rgb = pickingColor;
    }
  } else {
    // Do the comparison with selected item color in vertex shader as it should mean fewer compares
    picking_vRGBcolor_Avalid.a = float(isVertexHighlighted(pickingColor));
  }
}

void picking_setPickingAttribute(float value) {
  if (bool(picking.isAttribute)) {
    picking_vRGBcolor_Avalid.r = value;
  }
}

void picking_setPickingAttribute(vec2 value) {
  if (bool(picking.isAttribute)) {
    picking_vRGBcolor_Avalid.rg = value;
  }
}

void picking_setPickingAttribute(vec3 value) {
  if (bool(picking.isAttribute)) {
    picking_vRGBcolor_Avalid.rgb = value;
  }
}
`,fs:`layout(std140) uniform pickingUniforms {
  float isActive;
  float isAttribute;
  float isHighlightActive;
  float useByteColors;
  vec3 highlightedObjectColor;
  vec4 highlightColor;
} picking;

in vec4 picking_vRGBcolor_Avalid;

/*
 * Returns highlight color if this item is selected.
 */
vec4 picking_filterHighlightColor(vec4 color) {
  // If we are still picking, we don't highlight
  if (picking.isActive > 0.5) {
    return color;
  }

  bool selected = bool(picking_vRGBcolor_Avalid.a);

  if (selected) {
    // Blend in highlight color based on its alpha value
    float highLightAlpha = picking.highlightColor.a;
    float blendedAlpha = highLightAlpha + color.a * (1.0 - highLightAlpha);
    float highLightRatio = highLightAlpha / blendedAlpha;

    vec3 blendedRGB = mix(color.rgb, picking.highlightColor.rgb, highLightRatio);
    return vec4(blendedRGB, blendedAlpha);
  } else {
    return color;
  }
}

/*
 * Returns picking color if picking enabled else unmodified argument.
 */
vec4 picking_filterPickingColor(vec4 color) {
  if (bool(picking.isActive)) {
    if (picking_vRGBcolor_Avalid.a == 0.0) {
      discard;
    }
    return picking_vRGBcolor_Avalid;
  }
  return color;
}

/*
 * Returns picking color if picking is enabled if not
 * highlight color if this item is selected, otherwise unmodified argument.
 */
vec4 picking_filterColor(vec4 color) {
  vec4 highlightColor = picking_filterHighlightColor(color);
  return picking_filterPickingColor(highlightColor);
}
`,getUniforms:y};function y(t={},i){const e={},n=C(t.useByteColors,!0);return t.highlightedObjectColor===void 0||(t.highlightedObjectColor===null?e.isHighlightActive=!1:(e.isHighlightActive=!0,e.highlightedObjectColor=t.highlightedObjectColor.slice(0,3))),t.highlightColor&&(e.highlightColor=P(t.highlightColor,n)),t.isActive!==void 0&&(e.isActive=!!t.isActive,e.isAttribute=!!t.isAttribute),t.useByteColors!==void 0&&(e.useByteColors=!!t.useByteColors),e}var k=1,R=1,E=class{time=0;channels=new Map;animations=new Map;playing=!1;lastEngineTime=-1;constructor(){}addChannel(t){const{delay:i=0,duration:e=Number.POSITIVE_INFINITY,rate:n=1,repeat:o=1}=t,r=k++,h={time:0,delay:i,duration:e,rate:n,repeat:o};return this._setChannelTime(h,this.time),this.channels.set(r,h),r}removeChannel(t){this.channels.delete(t);for(const[i,e]of this.animations)e.channel===t&&this.detachAnimation(i)}isFinished(t){const i=this.channels.get(t);return i===void 0?!1:this.time>=i.delay+i.duration*i.repeat}getTime(t){if(t===void 0)return this.time;const i=this.channels.get(t);return i===void 0?-1:i.time}setTime(t){this.time=Math.max(0,t);const i=this.channels.values();for(const n of i)this._setChannelTime(n,this.time);const e=this.animations.values();for(const n of e){const{animation:o,channel:r}=n;o.setTime(this.getTime(r))}}play(){this.playing=!0}pause(){this.playing=!1,this.lastEngineTime=-1}reset(){this.setTime(0)}attachAnimation(t,i){const e=R++;return this.animations.set(e,{animation:t,channel:i}),t.setTime(this.getTime(i)),e}detachAnimation(t){this.animations.delete(t)}update(t){this.playing&&(this.lastEngineTime===-1&&(this.lastEngineTime=t),this.setTime(this.time+(t-this.lastEngineTime)),this.lastEngineTime=t)}_setChannelTime(t,i){const e=i-t.delay;e>=t.duration*t.repeat?t.time=t.duration*t.rate:(t.time=Math.max(0,e)%t.duration,t.time*=t.rate)}};function d(t){const i=typeof window<"u"?window.requestAnimationFrame||window.webkitRequestAnimationFrame||window.mozRequestAnimationFrame:null;return i?i.call(window,t):setTimeout(()=>t(typeof performance<"u"?performance.now():Date.now()),1e3/60)}function p(t){const i=typeof window<"u"?window.cancelAnimationFrame||window.webkitCancelAnimationFrame||window.mozCancelAnimationFrame:null;if(i){i.call(window,t);return}clearTimeout(t)}var S=0,x="Animation Loop",u={requestAnimationFrame:t=>d(t),cancelAnimationFrame:t=>p(t)},z=class l{static defaultAnimationLoopProps={device:null,onAddHTML:()=>"",onInitialize:async()=>null,onRender:()=>{},onFinalize:()=>{},onError:i=>{console.error(i)},stats:void 0,autoResizeViewport:!1,animationFrameProvider:u};device=null;canvas=null;props;animationProps=null;timeline=null;stats;sharedStats;cpuTime;gpuTime;frameRate;display;_needsRedraw="initialized";_initialized=!1;_running=!1;_animationFrameId=null;_nextFramePromise=null;_resolveNextFrame=null;_cpuStartTime=0;_error=null;_lastFrameTime=0;constructor(i){if(this.props={...l.defaultAnimationLoopProps,...i},i=this.props,!i.device)throw new Error("No device provided");this.stats=i.stats||new v({id:`animation-loop-${S++}`}),this.sharedStats=m.stats.get(x),this.frameRate=this.stats.get("Frame Rate"),this.frameRate.setSampleSize(1),this.cpuTime=this.stats.get("CPU Time"),this.gpuTime=this.stats.get("GPU Time"),this.setProps({autoResizeViewport:i.autoResizeViewport,animationFrameProvider:i.animationFrameProvider}),this.start=this.start.bind(this),this.stop=this.stop.bind(this),this._onMousemove=this._onMousemove.bind(this),this._onMouseleave=this._onMouseleave.bind(this)}destroy(){this.stop(),this._setDisplay(null),this.device?._disableDebugGPUTime()}delete(){this.destroy()}reportError(i){this._error=i,this.props.onError(i),this.props.onError===l.defaultAnimationLoopProps.onError&&typeof window<"u"&&typeof ErrorEvent<"u"&&window.dispatchEvent(new ErrorEvent("error",{error:i,message:i.message}))}setNeedsRedraw(i){return this._needsRedraw=this._needsRedraw||i,this}needsRedraw(){const i=this._needsRedraw;return this._needsRedraw=!1,i}setProps(i){if("autoResizeViewport"in i&&(this.props.autoResizeViewport=i.autoResizeViewport||!1),"animationFrameProvider"in i){const e=i.animationFrameProvider||u;if(e!==this.props.animationFrameProvider){const n=this._animationFrameId!==null;n&&this._cancelAnimationFrame(),this.props.animationFrameProvider=e,n&&this._requestAnimationFrame()}}return this}async start(){if(this._running)return this;this._running=!0;try{if(!this._initialized){if(this._initialized=!0,await this._initDevice(),this._initialize(),!this._running)return null;await this.props.onInitialize(this._getAnimationProps())}return this._running?(this._cancelAnimationFrame(),this._requestAnimationFrame(),this):null}catch(i){const e=i instanceof Error?i:new Error("Unknown error");throw this.props.onError(e),e}}stop(){if(this._running){const i=this.animationProps;this._cancelAnimationFrame(),this._nextFramePromise=null,this._resolveNextFrame=null,this._running=!1,this._lastFrameTime=0,i&&this.props.onFinalize(i)}return this}redraw(i,e=null){return this.device?.isLost||this._error?this:(this._beginFrameTimers(i),this._setupFrame(),this.animationProps&&(this.animationProps.animationFrame=e),this._updateAnimationProps(),this._renderFrame(this._getAnimationProps()),this._clearNeedsRedraw(),this._resolveNextFrame&&(this._resolveNextFrame(this),this._nextFramePromise=null,this._resolveNextFrame=null),this._endFrameTimers(),this)}attachTimeline(i){return this.timeline=i,this.timeline}detachTimeline(){this.timeline=null}waitForRender(){return this.setNeedsRedraw("waitForRender"),this._nextFramePromise||(this._nextFramePromise=new Promise(i=>{this._resolveNextFrame=i})),this._nextFramePromise}async toDataURL(){if(this.setNeedsRedraw("toDataURL"),await this.waitForRender(),this.canvas instanceof HTMLCanvasElement)return this.canvas.toDataURL();throw new Error("OffscreenCanvas")}_initialize(){this._startEventHandling(),this._initializeAnimationProps(),this._updateAnimationProps(),this._resizeViewport(),this.device?._enableDebugGPUTime()}_setDisplay(i){this.display&&(this.display.destroy(),this.display.animationLoop=null),i&&(i.animationLoop=this),this.display=i}_requestAnimationFrame(){this._running&&(this._animationFrameId=this.props.animationFrameProvider.requestAnimationFrame(this._animationFrame.bind(this)))}_cancelAnimationFrame(){this._animationFrameId!==null&&(this.props.animationFrameProvider.cancelAnimationFrame(this._animationFrameId),this._animationFrameId=null)}_animationFrame(i,e){if(this._running)try{this.redraw(i,e??null),this._requestAnimationFrame()}catch(n){const o=n instanceof Error?n:new Error(String(n));this.reportError(o),this.stop()}}_renderFrame(i){if(this.display){this.display._renderFrame(i);return}const e=this.props.onRender(this._getAnimationProps());this.device&&e!==!1&&this.device.submit()}_clearNeedsRedraw(){this._needsRedraw=!1}_setupFrame(){this._resizeViewport()}_initializeAnimationProps(){const i=this.device?.getDefaultCanvasContext();if(!this.device||!i)throw new Error("loop");const e=i?.canvas,n=i.props.useDevicePixels;this.animationProps={animationLoop:this,device:this.device,canvasContext:i,canvas:e,useDevicePixels:n,timeline:this.timeline,needsRedraw:!1,width:1,height:1,aspect:1,time:0,startTime:Date.now(),engineTime:0,tick:0,tock:0,animationFrame:null,_mousePosition:null}}_getAnimationProps(){if(!this.animationProps)throw new Error("animationProps");return this.animationProps}_updateAnimationProps(){if(!this.animationProps)return;const{width:i,height:e,aspect:n}=this._getSizeAndAspect();(i!==this.animationProps.width||e!==this.animationProps.height)&&this.setNeedsRedraw("drawing buffer resized"),n!==this.animationProps.aspect&&this.setNeedsRedraw("drawing buffer aspect changed"),this.animationProps.width=i,this.animationProps.height=e,this.animationProps.aspect=n,this.animationProps.needsRedraw=this._needsRedraw,this.animationProps.engineTime=Date.now()-this.animationProps.startTime,this.timeline&&this.timeline.update(this.animationProps.engineTime),this.animationProps.tick=Math.floor(this.animationProps.time/1e3*60),this.animationProps.tock++,this.animationProps.time=this.timeline?this.timeline.getTime():this.animationProps.engineTime}async _initDevice(){if(this.device=await this.props.device,!this.device)throw new Error("No device provided");this.canvas=this.device.getDefaultCanvasContext().canvas||null}_createInfoDiv(){if(this.canvas&&this.props.onAddHTML){const i=document.createElement("div");document.body.appendChild(i),i.style.position="relative";const e=document.createElement("div");e.style.position="absolute",e.style.left="10px",e.style.bottom="10px",e.style.width="300px",e.style.background="white",this.canvas instanceof HTMLCanvasElement&&i.appendChild(this.canvas),i.appendChild(e);const n=this.props.onAddHTML(e);n&&(e.innerHTML=n)}}_getSizeAndAspect(){if(!this.device)return{width:1,height:1,aspect:1};const[i,e]=this.device.getDefaultCanvasContext().getDrawingBufferSize();return{width:i,height:e,aspect:i>0&&e>0?i/e:1}}_resizeViewport(){this.props.autoResizeViewport&&this.device.gl&&this.device.gl.viewport(0,0,this.device.gl.drawingBufferWidth,this.device.gl.drawingBufferHeight)}_beginFrameTimers(i){const e=i??(typeof performance<"u"?performance.now():Date.now());if(this._lastFrameTime){const n=e-this._lastFrameTime;n>0&&this.frameRate.addTime(n)}this._lastFrameTime=e,this.device?._isDebugGPUTimeEnabled()&&this._consumeEncodedGpuTime(),this.cpuTime.timeStart()}_endFrameTimers(){this.device?._isDebugGPUTimeEnabled()&&this._consumeEncodedGpuTime(),this.cpuTime.timeEnd(),this._updateSharedStats()}_consumeEncodedGpuTime(){if(!this.device)return;const i=this.device.commandEncoder._gpuTimeMs;i!==void 0&&(this.gpuTime.addTime(i),this.device.commandEncoder._gpuTimeMs=void 0)}_updateSharedStats(){if(this.stats!==this.sharedStats){for(const i of Object.keys(this.sharedStats.stats))this.stats.stats[i]||delete this.sharedStats.stats[i];this.stats.forEach(i=>{const e=this.sharedStats.get(i.name,i.type);e.sampleSize=i.sampleSize,e.time=i.time,e.count=i.count,e.samples=i.samples,e.lastTiming=i.lastTiming,e.lastSampleTime=i.lastSampleTime,e.lastSampleCount=i.lastSampleCount,e._count=i._count,e._time=i._time,e._samples=i._samples,e._startTime=i._startTime,e._timerPending=i._timerPending})}}_startEventHandling(){this.canvas&&(this.canvas.addEventListener("mousemove",this._onMousemove.bind(this)),this.canvas.addEventListener("mouseleave",this._onMouseleave.bind(this)))}_onMousemove(i){i instanceof MouseEvent&&(this._getAnimationProps()._mousePosition=[i.offsetX,i.offsetY])}_onMouseleave(i){this._getAnimationProps()._mousePosition=null}},L=`struct VertexInputs {
  @location(0) clipSpacePositions: vec2<f32>,
  @location(1) texCoords: vec2<f32>,
  @location(2) coordinates: vec2<f32>
}

struct FragmentInputs {
  @builtin(position) Position : vec4<f32>,
  @location(0) position : vec2<f32>,
  @location(1) coordinate : vec2<f32>,
  @location(2) uv : vec2<f32>
};

@vertex
fn vertexMain(inputs: VertexInputs) -> FragmentInputs {
  var outputs: FragmentInputs;
  outputs.Position = vec4(inputs.clipSpacePositions, 0., 1.);
  outputs.position = inputs.clipSpacePositions;
  outputs.coordinate = inputs.coordinates;
  outputs.uv = inputs.texCoords;
  return outputs;
}
`,M=`#version 300 es
in vec2 clipSpacePositions;
in vec2 texCoords;
in vec2 coordinates;

out vec2 position;
out vec2 coordinate;
out vec2 uv;

void main(void) {
  gl_Position = vec4(clipSpacePositions, 0., 1.);
  position = clipSpacePositions;
  coordinate = coordinates;
  uv = texCoords;
}
`,g=[-1,-1,1,-1,-1,1,1,1],D=class extends b{constructor(t,i){const e=g.map(n=>n===-1?0:n);i.source&&(i={...i,source:`${L}
${i.source}`}),super(t,{id:i.id||w("clip-space"),...i,vs:M,vertexCount:4,geometry:new A({topology:"triangle-strip",vertexCount:4,attributes:{clipSpacePositions:{size:2,value:new Float32Array(g)},texCoords:{size:2,value:new Float32Array(e)},coordinates:{size:2,value:new Float32Array(e)}}})})}};export{E as a,d as i,z as n,F as o,p as r,m as s,D as t};
