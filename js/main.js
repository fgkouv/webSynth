/* Wires the core together.
   Each of the 8 voices is: oscillator -> filter -> amplitude envelope (+ filter envelope on the filter).
   All voices mix into a compressor (so chords don't clip), then the scope and the speakers.
   Two input modes feed the voices: the piano keyboard (below) and Camera mode (js/camera-mode.js). */
(function(){
  var VOICES=8;
  var $=function(s){return document.querySelector(s)};
  var ctx=null,analyser=null,voices=null,lastName="",lastFreq=0;

  var mods={
    osc:WS.createOscillator($("#oscillator .row")),
    filter:WS.createFilter($("#filter .row")),
    fenv:WS.createFilterEnvelope($("#filter-env .row")),
    aenv:WS.createAmplitudeEnvelope($("#amp-env .row"))
  };
  var readout=$("#readout");

  function build(){
    ctx=new (window.AudioContext||window.webkitAudioContext)();
    var comp=ctx.createDynamicsCompressor();
    comp.threshold.value=-14;comp.knee.value=12;comp.ratio.value=6;comp.attack.value=0.003;comp.release.value=0.25;
    analyser=ctx.createAnalyser();analyser.fftSize=16384;
    comp.connect(analyser);analyser.connect(ctx.destination);
    voices=WS.createVoiceManager(ctx,mods,comp,VOICES);
  }
  function ensureAudio(){            // browsers only allow audio after a user gesture
    if(!ctx)build();
    if(ctx.state==="suspended")ctx.resume();
  }
  function showReadout(){
    if(!lastName)return;
    var n=voices?voices.active():0;
    readout.textContent=lastName+", "+(Math.round(lastFreq*10)/10)+" Hz"+(n>1?", "+n+" voices":"");
  }

  /* ---------- input mode 1: piano keyboard ---------- */
  var kbd=WS.createKeyboard({
    keys:$("#kb"),octDown:$("#octdn"),octUp:$("#octup"),octLabel:$("#octlbl"),
    onNoteOn:function(n){
      ensureAudio();
      voices.noteOn(n.midi,n.freq);
      lastName=n.name;lastFreq=n.freq;showReadout();
    },
    onNoteOff:function(n){if(voices){voices.noteOff(n.midi);showReadout()}},
    onAllOff:function(){if(voices){voices.allOff();showReadout()}}
  });

  /* ---------- input mode 2: camera ---------- */
  WS.createCameraMode({
    audio:{ensure:ensureAudio,ctx:function(){return ctx},voices:function(){return voices}},
    osc:mods.osc,keyboard:kbd
  });

  WS.createScope($("#scope"),{
    analyser:function(){return analyser},
    frequency:function(){return voices?voices.frequency():110},
    sampleRate:function(){return ctx?ctx.sampleRate:44100}
  });
})();
