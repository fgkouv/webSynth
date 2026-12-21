/* The synth as ONE audio node: 8 voices (oscillator -> filter -> amplitude envelope, plus a filter envelope)
   mixed through a compressor. It has no input (it is a source); its output is the compressor.

   Besides the graph contract it has control methods, which is how the ways of playing it
   (piano keyboard, camera mode) send it notes:
     noteOn(midi,freq) noteOff(midi) allOff()            polyphonic notes
     gestureStart(freq,wave) gestureUpdate(...) gestureStop()   one continuous voice with a custom wave
     active() frequency() lockWave(on)
   hosts: {osc, filter, fenv, aenv}: the page containers where each section's knobs are built. */
(function(WS){
  WS.createSynthNode=function(hosts,opts){
    var VOICES=(opts&&opts.voices)||8,voices=null;

    // The settings and knobs live here, shared by every voice; each voice makes its own audio nodes from them.
    var mods={
      osc:WS.createOscillator(hosts.osc),
      filter:WS.createFilter(hosts.filter),
      fenv:WS.createFilterEnvelope(hosts.fenv),
      aenv:WS.createAmplitudeEnvelope(hosts.aenv)
    };

    var comp=null;
    var node=WS.createNode("synth",{
      name:"Synth",
      build:function(ctx){
        comp=ctx.createDynamicsCompressor();                  // keeps chords from clipping
        comp.threshold.value=-14;comp.knee.value=12;comp.ratio.value=6;comp.attack.value=0.003;comp.release.value=0.25;
        voices=WS.createVoiceManager(ctx,mods,comp,VOICES);
        node.input=null;node.output=comp;
      },
      dispose:function(){
        if(voices)voices.allOff();
        if(comp)comp.disconnect();
        voices=null;node.output=null;
      },

      // ---- control surface (safe to call before the graph has started) ----
      noteOn:function(midi,freq){if(voices)voices.noteOn(midi,freq)},
      noteOff:function(midi){if(voices)voices.noteOff(midi)},
      allOff:function(){if(voices)voices.allOff()},
      gestureStart:function(freq,wave){if(voices)voices.gestureStart(freq,wave)},
      gestureUpdate:function(freq,wave){if(voices)voices.gestureUpdate(freq,wave)},
      gestureStop:function(){if(voices)voices.gestureStop()},
      active:function(){return voices?voices.active():0},
      frequency:function(){return voices?voices.frequency():110},
      lockWave:function(on){mods.osc.lockWave(on)}              // camera mode: arms choose the wave, so grey out the buttons
    });
    return node;
  };
})(window.WS=window.WS||{});
