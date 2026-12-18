/* Filter: two cascaded 12 dB lowpass biquads give a 24 dB/octave slope, like a Moog ladder. */
(function(WS){
  WS.createFilter=function(host){
    var p={cutoff:400,res:0.3};
    var ctx,f1,f2;

    function apply(now){
      if(!ctx)return;
      var t=ctx.currentTime,q1=p.res*6,q2=Math.pow(p.res,1.5)*24;
      if(now){f1.frequency.value=f2.frequency.value=p.cutoff;f1.Q.value=q1;f2.Q.value=q2;return}
      f1.frequency.setTargetAtTime(p.cutoff,t,0.01);f2.frequency.setTargetAtTime(p.cutoff,t,0.01);
      f1.Q.setTargetAtTime(q1,t,0.01);f2.Q.setTargetAtTime(q2,t,0.01);
    }

    WS.Knob(host,{label:"Cutoff",min:20,max:18000,log:true,value:p.cutoff,fmt:WS.fmt.hz,onInput:function(v){p.cutoff=v;apply()}});
    WS.Knob(host,{label:"Resonance",min:0,max:1,value:p.res,fmt:WS.fmt.pct,onInput:function(v){p.res=v;apply()}});

    return{
      // Wires input -> filter and returns the output node.
      build:function(c,input){
        ctx=c;f1=ctx.createBiquadFilter();f2=ctx.createBiquadFilter();
        f1.type=f2.type="lowpass";apply(true);
        input.connect(f1);f1.connect(f2);
        return f2;
      },
      // AudioParams (in cents) that the filter envelope modulates.
      detuneParams:function(){return [f1.detune,f2.detune]}
    };
  };
})(window.WS=window.WS||{});
