/* The audio-node contract. Every node in the graph looks like this:

     id, type, name     identity
     input              the Web Audio node that receives signal, or null for a source
     output             the Web Audio node that emits signal
     build(ctx)         create the Web Audio nodes (called once, when the graph starts); must set input/output
     dispose()          let go of what build() made

   A node can add its own control methods on top (the synth node has noteOn, noteOff, ...).
   The graph only ever touches id, name, input, output, build and dispose. */
(function(WS){
  var nextId=1;
  WS.createNode=function(type,impl){
    var node={
      id:type+"-"+(nextId++),type:type,name:type,
      input:null,output:null,
      build:function(ctx){},
      dispose:function(){}
    };
    for(var k in impl)node[k]=impl[k];
    return node;
  };
})(window.WS=window.WS||{});
