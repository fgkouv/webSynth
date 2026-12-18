/* One voice: its own oscillator -> filter -> amplitude envelope, plus a filter envelope.
   All voices read the same shared settings from the modules. */
(function(WS){
  // mods: {osc, filter, fenv, aenv}. The voice's output is connected to `dest`.
  WS.createVoice=function(ctx,mods,dest){
    var o=mods.osc.createVoice(ctx);
    var f=mods.filter.createVoice(ctx,o.output);
    var fe=mods.fenv.createVoice(ctx,f.detune);
    var a=mods.aenv.createVoice(ctx,f.output);
    a.output.connect(dest);

    var v={midi:null,freq:110,gate:false,age:0,releasedAt:0};
    v.noteOn=function(midi,freq){
      v.midi=midi;v.freq=freq;v.gate=true;
      o.setFrequency(freq,true);a.gateOn();fe.gateOn();
    };
    v.noteOff=function(){
      v.gate=false;v.releasedAt=ctx.currentTime;
      a.gateOff();fe.gateOff();
    };
    return v;
  };
})(window.WS=window.WS||{});
