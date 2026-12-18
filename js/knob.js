/* Knob widget and value formatters, shared by every module that has controls. */
(function(WS){
  WS.fmt={
    hz:function(v){return v<1000?v.toFixed(v<100?1:0)+" Hz":(v/1000).toFixed(2)+" kHz"},
    sec:function(v){return v<1?Math.round(v*1000)+" ms":v.toFixed(2)+" s"},
    pct:function(v){return Math.round(v*100)+"%"}
  };

  // o: {label, min, max, value, log, fmt(value)->text, onInput(value)}
  WS.Knob=function(host,o){
    var el=document.createElement("div");
    el.className="knob";el.tabIndex=0;el.setAttribute("role","slider");el.setAttribute("aria-label",o.label);
    el.innerHTML='<svg viewBox="0 0 64 64"><circle class="arc" cx="32" cy="32" r="30"/><circle class="body" cx="32" cy="32" r="22"/><line class="ptr" x1="32" y1="32" x2="32" y2="14"/></svg><div class="val"></div><div class="lbl">'+o.label+'</div>';
    host.appendChild(el);
    var ptr=el.querySelector(".ptr"),val=el.querySelector(".val");
    function toT(v){return o.log?Math.log(v/o.min)/Math.log(o.max/o.min):(v-o.min)/(o.max-o.min)}
    function toV(t){return o.log?o.min*Math.pow(o.max/o.min,t):o.min+t*(o.max-o.min)}
    var def=o.value,value=o.value,t=toT(value);
    function draw(){
      ptr.setAttribute("transform","rotate("+(-135+t*270)+" 32 32)");
      val.textContent=o.fmt(value);
      el.setAttribute("aria-valuetext",o.fmt(value));
    }
    function set(n){t=Math.max(0,Math.min(1,n));value=toV(t);draw();if(o.onInput)o.onInput(value)}
    var y0=null,t0=0;
    el.addEventListener("pointerdown",function(e){y0=e.clientY;t0=t;el.setPointerCapture(e.pointerId);e.preventDefault()});
    el.addEventListener("pointermove",function(e){if(y0!==null)set(t0+(y0-e.clientY)/160)});
    el.addEventListener("pointerup",function(){y0=null});
    el.addEventListener("pointercancel",function(){y0=null});
    el.addEventListener("wheel",function(e){e.preventDefault();set(t-Math.sign(e.deltaY)*0.03)},{passive:false});
    el.addEventListener("dblclick",function(){set(toT(def))});
    el.addEventListener("keydown",function(e){
      if(e.key==="ArrowUp"||e.key==="ArrowRight"){set(t+0.02);e.preventDefault()}
      if(e.key==="ArrowDown"||e.key==="ArrowLeft"){set(t-0.02);e.preventDefault()}
    });
    draw();
    return el;
  };
})(window.WS=window.WS||{});
