/* ADSR helpers shared by the amplitude envelope and the filter envelope. */
(function(WS){
  WS.adsr={
    // Ramp an AudioParam to 1 over `a`, then settle to `s` with decay time `d`.
    attack:function(ctx,param,a,d,s){
      var t=ctx.currentTime;
      param.cancelScheduledValues(t);param.setValueAtTime(param.value,t);
      param.linearRampToValueAtTime(1,t+a);
      param.setTargetAtTime(s,t+a,d/3);
    },
    // Fade an AudioParam to 0 from wherever it currently is.
    release:function(ctx,param,r){
      var t=ctx.currentTime;
      if(param.cancelAndHoldAtTime){param.cancelAndHoldAtTime(t)}
      else{var v=param.value;param.cancelScheduledValues(t);param.setValueAtTime(v,t)}
      param.setTargetAtTime(0,t,r/4);
    },
    // Adds Attack/Decay/Sustain/Release knobs to `host`; they write into p.a, p.d, p.s, p.r.
    addKnobs:function(host,p){
      var K=WS.Knob,f=WS.fmt;
      K(host,{label:"Attack", min:0.001,max:4,log:true,value:p.a,fmt:f.sec,onInput:function(v){p.a=v}});
      K(host,{label:"Decay",  min:0.005,max:4,log:true,value:p.d,fmt:f.sec,onInput:function(v){p.d=v}});
      K(host,{label:"Sustain",min:0,max:1,value:p.s,fmt:f.pct,onInput:function(v){p.s=v}});
      K(host,{label:"Release",min:0.005,max:6,log:true,value:p.r,fmt:f.sec,onInput:function(v){p.r=v}});
    }
  };
})(window.WS=window.WS||{});
