/* Filter envelope: an ADSR that moves each voice's cutoff up or down from its resting value. */
(function(WS){
  WS.createFilterEnvelope=function(host){
    var RANGE=7;                                   // octaves of sweep at Amount = ±1
    var p={amount:0.6,a:0.01,d:0.4,s:0.2,r:0.5};
    var parts=[];

    WS.Knob(host,{label:"Amount",min:-1,max:1,value:p.amount,
      fmt:function(v){return (v>=0?"+":"")+(v*RANGE).toFixed(1)+" oct"},
      onInput:function(v){p.amount=v;parts.forEach(function(pt){pt.amt.gain.setTargetAtTime(v*RANGE*1200,pt.ctx.currentTime,0.01)})}});
    WS.adsr.addKnobs(host,p);

    return{
      // targets: the voice filter's detune AudioParams. Returns {gateOn, gateOff}.
      createVoice:function(ctx,targets){
        var src=ctx.createConstantSource();src.offset.value=0;
        var amt=ctx.createGain();amt.gain.value=p.amount*RANGE*1200;
        src.connect(amt);targets.forEach(function(t){amt.connect(t)});
        src.start();
        parts.push({ctx:ctx,amt:amt});
        return{
          gateOn:function(){WS.adsr.attack(ctx,src.offset,p.a,p.d,p.s)},
          gateOff:function(){WS.adsr.release(ctx,src.offset,p.r)}
        };
      }
    };
  };
})(window.WS=window.WS||{});
