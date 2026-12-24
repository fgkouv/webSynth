/* The page as a graph of audio nodes.
   The graph has two nodes: the whole synth, then a gain stage whose core is a C++ class (WebAssembly):

        [ Synth ] ---> [ Gain (C++) ] ---> [ Output ] ---> speakers (and the oscilloscope)

   index.html draws each node as its own shape with its controls inside; ui/graph-view.js draws the edges.

   The synth node has two input sources, chosen with its setSource():
   the wave generators (played with the piano keyboard) or the camera (Camera mode). */
(function(){
  var $=function(s){return document.querySelector(s)};

  /* ---------- the graph ---------- */
  var graph=WS.createGraph();
  var synth=graph.add(WS.createSynthNode({
    osc:$("#oscillator .row"),filter:$("#filter .row"),fenv:$("#filter-env .row"),aenv:$("#amp-env .row")
  }));
  var gain=graph.add(WS.createGainNode($("#cppgain .row"),$("#cppgain .nodemsg")));
  graph.connect(synth,gain);
  graph.connect(gain,graph.output);

  /* ---------- the picture of the graph: one shape per node, edges drawn from the graph's connections ---------- */
  var view=WS.createGraphView({container:$("#graph"),svg:$("#edges"),graph:graph});
  view.node(synth,$("#node-synth")).node(gain,$("#node-gain")).output($("#node-out"));
  view.link($("#node-input"),$("#node-synth"),{label:"notes"});         // not audio: the input plays the synth
  setInterval(function(){view.setActive(synth.active()>0)},120);       // edges flow while sound is playing

  // Move / resize handles on every node's border; the edges follow wherever the nodes go.
  var layout=WS.createNodeLayout({container:$("#graph"),onChange:view.draw,nodes:[
    {el:$("#node-input"),name:"Input"},{el:$("#node-synth"),name:"Synth"},
    {el:$("#node-gain"),name:"Gain"},{el:$("#node-out"),name:"Output"}]});
  $("#resetlayout").onclick=layout.reset;

  var srcNote=$("#srcnote");
  function showSource(s){srcNote.textContent=s==="camera"?"Source: Camera":"Source: Wave generators"}
  showSource(synth.source());synth.onSource(showSource);

  /* ---------- input mode 1: piano keyboard ---------- */
  var readout=$("#readout"),lastName="",lastFreq=0;
  function showReadout(){
    if(!lastName)return;
    var n=synth.active();
    readout.textContent=lastName+", "+(Math.round(lastFreq*10)/10)+" Hz"+(n>1?", "+n+" voices":"");
  }
  var kbd=WS.createKeyboard({
    keys:$("#kb"),octDown:$("#octdn"),octUp:$("#octup"),octLabel:$("#octlbl"),
    onNoteOn:function(n){
      graph.start();                                        // browsers only allow audio after a user gesture
      synth.noteOn(n.midi,n.freq);
      lastName=n.name;lastFreq=n.freq;showReadout();
    },
    onNoteOff:function(n){synth.noteOff(n.midi);showReadout()},
    onAllOff:function(){synth.allOff();showReadout()}
  });

  /* ---------- input mode 2: camera (js/input/camera-mode.js) ---------- */
  WS.createCameraMode({start:graph.start,synth:synth,keyboard:kbd});

  /* ---------- oscilloscope: reads the end of the graph ---------- */
  WS.createScope($("#scope"),{
    analyser:function(){return graph.analyser()},
    frequency:function(){return synth.frequency()},
    sampleRate:function(){var c=graph.ctx();return c?c.sampleRate:44100}
  });

  WS.app={graph:graph,synth:synth,gain:gain};                         // handy for poking at in the browser console
})();
