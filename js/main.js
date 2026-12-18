/* Wires the modules together: oscillator -> filter -> amplitude envelope -> scope/output.
   The filter envelope modulates the filter; the keyboard drives pitch and gates. */
(function(){
  var $=function(s){return document.querySelector(s)};
  var ctx=null,analyser=null;

  var osc=WS.createOscillator($("#oscillator .row"));
  var filter=WS.createFilter($("#filter .row"));
  var fenv=WS.createFilterEnvelope($("#filter-env .row"));
  var aenv=WS.createAmplitudeEnvelope($("#amp-env .row"));
  var readout=$("#readout");

  function build(){
    ctx=new (window.AudioContext||window.webkitAudioContext)();
    var sig=osc.build(ctx);
    sig=filter.build(ctx,sig);
    fenv.build(ctx,filter.detuneParams());
    sig=aenv.build(ctx,sig);
    analyser=ctx.createAnalyser();analyser.fftSize=16384;
    sig.connect(analyser);analyser.connect(ctx.destination);
  }
  function ensureAudio(){            // browsers only allow audio after a user gesture
    if(!ctx)build();
    if(ctx.state==="suspended")ctx.resume();
  }

  WS.createKeyboard({
    keys:$("#kb"),octDown:$("#octdn"),octUp:$("#octup"),octLabel:$("#octlbl"),
    onNoteOn:function(n){
      ensureAudio();
      osc.setFrequency(n.freq);aenv.gateOn();fenv.gateOn();
      readout.textContent=n.name+", "+(Math.round(n.freq*10)/10)+" Hz";
    },
    onPitch:function(f){osc.setFrequency(f)},
    onRelease:function(){aenv.gateOff();fenv.gateOff()}
  });

  WS.createScope($("#scope"),{
    analyser:function(){return analyser},
    frequency:function(){return osc.frequency()},
    sampleRate:function(){return ctx?ctx.sampleRate:44100}
  });
})();
