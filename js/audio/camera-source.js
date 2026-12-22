/* The camera as a sound source. It replaces the wave generators while Camera mode is on.
   The wave shape comes from your body (js/input/gesture-map.js) and is played here as a custom waveform.
   Loudness is NOT taken from the camera: the level follows the same Volume knob as the wave generators.
   Same shape as the oscillator module's createVoice(), so it plugs into a voice the same way. */
(function(WS){
  // volume: the oscillator module (used only for its Volume knob: level() and onLevel())
  WS.createCameraSource=function(volume){
    return{
      createVoice:function(ctx){
        var osc=ctx.createOscillator(),out=ctx.createGain();
        out.gain.value=volume.level()*0.5;
        volume.onLevel(function(v){out.gain.setTargetAtTime(v*0.5,ctx.currentTime,0.01)});
        osc.connect(out);osc.start();
        return{
          output:out,
          setWave:function(pw){if(pw)osc.setPeriodicWave(pw)},
          setFrequency:function(f,immediate){
            var t=ctx.currentTime;
            if(immediate){osc.frequency.cancelScheduledValues(t);osc.frequency.setValueAtTime(f,t)}
            else osc.frequency.setTargetAtTime(f,t,0.004);
          }
        };
      }
    };
  };
})(window.WS=window.WS||{});
