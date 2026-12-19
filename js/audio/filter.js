/* Filter: two cascaded 12 dB lowpass biquads give a 24 dB/octave slope, like a Moog ladder.
   Every voice has its own pair; the cutoff and resonance knobs update all of them. */
(function(WS){
  WS.createFilter=function(host){
    var p={cutoff:400,res:0.3};
    var parts=[];

    function apply(pt,now){
      var t=pt.ctx.currentTime,q1=p.res*6,q2=Math.pow(p.res,1.5)*24;
      if(now){pt.f1.frequency.value=pt.f2.frequency.value=p.cutoff;pt.f1.Q.value=q1;pt.f2.Q.value=q2;return}
      pt.f1.frequency.setTargetAtTime(p.cutoff,t,0.01);pt.f2.frequency.setTargetAtTime(p.cutoff,t,0.01);
      pt.f1.Q.setTargetAtTime(q1,t,0.01);pt.f2.Q.setTargetAtTime(q2,t,0.01);
    }

    WS.Knob(host,{label:"Cutoff",min:20,max:18000,log:true,value:p.cutoff,fmt:WS.fmt.hz,onInput:function(v){p.cutoff=v;parts.forEach(function(pt){apply(pt)})}});
    WS.Knob(host,{label:"Resonance",min:0,max:1,value:p.res,fmt:WS.fmt.pct,onInput:function(v){p.res=v;parts.forEach(function(pt){apply(pt)})}});

    return{
      // Returns {output, detune}: detune is the list of AudioParams (cents) the filter envelope modulates.
      createVoice:function(ctx,input){
        var f1=ctx.createBiquadFilter(),f2=ctx.createBiquadFilter(),pt={ctx:ctx,f1:f1,f2:f2};
        f1.type=f2.type="lowpass";apply(pt,true);
        input.connect(f1);f1.connect(f2);
        parts.push(pt);
        return{output:f2,detune:[f1.detune,f2.detune]};
      }
    };
  };
})(window.WS=window.WS||{});
