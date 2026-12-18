/* Filter envelope: an ADSR that moves the filter cutoff up or down from its resting value. */
(function(WS){
  WS.createFilterEnvelope=function(host){
    var RANGE=7;                                   // octaves of sweep at Amount = ±1
    var p={amount:0.6,a:0.01,d:0.4,s:0.2,r:0.5};
    var ctx,src,amt;

    WS.Knob(host,{label:"Amount",min:-1,max:1,value:p.amount,
      fmt:function(v){return (v>=0?"+":"")+(v*RANGE).toFixed(1)+" oct"},
      onInput:function(v){p.amount=v;if(amt)amt.gain.setTargetAtTime(v*RANGE*1200,ctx.currentTime,0.01)}});
    WS.adsr.addKnobs(host,p);

    return{
      // targets: AudioParams (detune, in cents) to modulate.
      build:function(c,targets){
        ctx=c;
        src=ctx.createConstantSource();src.offset.value=0;
        amt=ctx.createGain();amt.gain.value=p.amount*RANGE*1200;
        src.connect(amt);targets.forEach(function(t){amt.connect(t)});
        src.start();
      },
      gateOn:function(){if(src)WS.adsr.attack(ctx,src.offset,p.a,p.d,p.s)},
      gateOff:function(){if(src)WS.adsr.release(ctx,src.offset,p.r)}
    };
  };
})(window.WS=window.WS||{});
