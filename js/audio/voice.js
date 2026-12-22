/* One voice: a source -> filter -> amplitude envelope, plus a filter envelope on the filter.
   The source is whatever mods.osc.createVoice() makes: a wave generator for the keyboard voices,
   or the camera source for the camera voice. All voices read the same shared filter and envelope settings. */
(function(WS){
  // mods: {osc (source), filter, fenv, aenv}. The voice's output is connected to `dest`.
  WS.createVoice=function(ctx,mods,dest){
    var o=mods.osc.createVoice(ctx);
    var f=mods.filter.createVoice(ctx,o.output);
    var fe=mods.fenv.createVoice(ctx,f.detune);
    var a=mods.aenv.createVoice(ctx,f.output);
    a.output.connect(dest);

    var v={midi:null,freq:110,gate:false,age:0,releasedAt:0};
    v.setWave=function(pw){if(o.setWave)o.setWave(pw)};                  // only the camera source has a custom wave
    v.setPitch=function(freq){v.freq=freq;o.setFrequency(freq,false)};   // smooth change, no retrigger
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
