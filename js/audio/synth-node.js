/* The synth as ONE audio node. It has no input (it is a source); its output is the compressor.

   Inside it there are two input sources, and exactly one is selected at a time:
     "wave"    the wave generators: 8 voices played with note messages (the piano keyboard)
     "camera"  the camera source: one voice whose wave shape and pitch come from your body
   Both go through the same filter, envelopes and compressor. Selecting "camera" silences the wave
   generators; selecting "wave" silences the camera.

        wave voices (x8) --> [wave bus] --+
                                          +--> compressor --> node output
        camera voice (x1) -> [camera bus]-+

   Control methods:
     setSource(name) source() onSource(fn)            choose / read / watch the input source
     noteOn(midi,freq) noteOff(midi) allOff()          wave generators (ignored while the camera is selected)
     cameraPlay(freq,{real,imag}) cameraStop()         camera source (ignored while the wave generators are selected)
     active() frequency() state()
   hosts: {osc, filter, fenv, aenv}: the page containers where each section's knobs are built. */
(function(WS){
  WS.createSynthNode=function(hosts,opts){
    var VOICES=(opts&&opts.voices)||8;
    var voices=null,camVoice=null,camGate=false,ctx=null,waveBus=null,camBus=null,comp=null;
    var source="wave",listeners=[];

    // The settings and knobs live here, shared by every voice; each voice makes its own audio nodes from them.
    var mods={
      osc:WS.createOscillator(hosts.osc),
      filter:WS.createFilter(hosts.filter),
      fenv:WS.createFilterEnvelope(hosts.fenv),
      aenv:WS.createAmplitudeEnvelope(hosts.aenv)
    };
    var camMods={osc:WS.createCameraSource(mods.osc),filter:mods.filter,fenv:mods.fenv,aenv:mods.aenv};

    function applyBuses(){
      if(!ctx)return;
      var t=ctx.currentTime;
      waveBus.gain.setTargetAtTime(source==="wave"?1:0,t,0.02);
      camBus.gain.setTargetAtTime(source==="camera"?1:0,t,0.02);
    }
    function stopCamera(){if(camVoice&&camGate)camVoice.noteOff();camGate=false}

    var node=WS.createNode("synth",{
      name:"Synth",
      build:function(c){
        ctx=c;
        comp=ctx.createDynamicsCompressor();                  // keeps chords from clipping
        comp.threshold.value=-14;comp.knee.value=12;comp.ratio.value=6;comp.attack.value=0.003;comp.release.value=0.25;
        waveBus=ctx.createGain();camBus=ctx.createGain();
        waveBus.connect(comp);camBus.connect(comp);
        voices=WS.createVoiceManager(ctx,mods,waveBus,VOICES);
        camVoice=WS.createVoice(ctx,camMods,camBus);
        waveBus.gain.value=source==="wave"?1:0;camBus.gain.value=source==="camera"?1:0;
        node.input=null;node.output=comp;
      },
      dispose:function(){
        if(voices)voices.allOff();
        stopCamera();
        if(comp)comp.disconnect();
        voices=camVoice=null;node.output=null;
      },

      // ---- input source ----
      source:function(){return source},
      onSource:function(fn){listeners.push(fn)},
      setSource:function(name){
        if(name!=="wave"&&name!=="camera")throw new Error("Unknown source: "+name);
        if(name===source)return;
        source=name;
        if(name==="camera"){if(voices)voices.allOff()}         // release any held notes
        else stopCamera();
        mods.osc.lockWave(name==="camera");                    // the wave buttons don't apply to the camera
        applyBuses();
        listeners.forEach(function(fn){fn(name)});
      },

      // ---- wave generators ----
      noteOn:function(midi,freq){if(voices&&source==="wave")voices.noteOn(midi,freq)},
      noteOff:function(midi){if(voices)voices.noteOff(midi)},
      allOff:function(){if(voices)voices.allOff()},

      // ---- camera source: the first call starts the note, later calls bend its pitch and reshape its wave ----
      cameraPlay:function(freq,wave){
        if(!camVoice||source!=="camera")return;
        var pw=ctx.createPeriodicWave(wave.real,wave.imag);
        if(!camGate){camGate=true;camVoice.setWave(pw);camVoice.noteOn(-1,freq)}
        else{camVoice.setPitch(freq);camVoice.setWave(pw)}
      },
      cameraStop:stopCamera,

      active:function(){return (voices?voices.active():0)+(camGate?1:0)},
      frequency:function(){return camGate?camVoice.freq:(voices?voices.frequency():110)},
      state:function(){return{source:source,waveBus:waveBus?waveBus.gain.value:null,cameraBus:camBus?camBus.gain.value:null,cameraPlaying:camGate}}
    });
    return node;
  };
})(window.WS=window.WS||{});
