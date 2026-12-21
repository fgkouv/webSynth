/* The audio graph: owns the AudioContext, the nodes, and the connections between them.
   Signal flows along the connections and ends at graph.output, which feeds the speakers
   (through a master gain and the analyser that the oscilloscope reads).

     var g=WS.createGraph();
     var synth=g.add(WS.createSynthNode(...));
     g.connect(synth,g.output);
     g.start();                      // first user gesture: creates the context, builds and wires everything
*/
(function(WS){
  WS.createGraph=function(){
    var ctx=null,master=null,analyser=null,nodes=[],edges=[];
    var out={id:"output",type:"output",name:"Output"};      // the end of the graph

    function target(n){return n===out?master:n.input}
    function wire(e){
      var a=e.from.output,b=target(e.to);
      if(a&&b)a.connect(b);
    }
    function unwire(e){
      var a=e.from.output,b=target(e.to);
      if(a&&b)try{a.disconnect(b)}catch(err){}
    }

    var g={
      output:out,
      ctx:function(){return ctx},
      analyser:function(){return analyser},
      nodes:function(){return nodes.slice()},
      edges:function(){return edges.map(function(e){return{from:e.from,to:e.to}})},

      add:function(node){
        nodes.push(node);
        if(ctx)node.build(ctx);                             // graph already running: build now
        return node;
      },
      remove:function(node){
        edges.filter(function(e){return e.from===node||e.to===node}).forEach(function(e){if(ctx)unwire(e)});
        edges=edges.filter(function(e){return e.from!==node&&e.to!==node});
        nodes=nodes.filter(function(n){return n!==node});
        node.dispose();
      },
      connect:function(from,to){
        var e={from:from,to:to};edges.push(e);
        if(ctx)wire(e);
        return g;
      },
      disconnect:function(from,to){
        edges=edges.filter(function(e){
          var hit=e.from===from&&e.to===to;
          if(hit&&ctx)unwire(e);
          return !hit;
        });
        return g;
      },

      // Creates the AudioContext (browsers need a user gesture first), builds every node and wires the edges.
      // Safe to call again: it just makes sure audio is running.
      start:function(){
        if(!ctx){
          ctx=new (window.AudioContext||window.webkitAudioContext)();
          master=ctx.createGain();
          analyser=ctx.createAnalyser();analyser.fftSize=16384;
          master.connect(analyser);analyser.connect(ctx.destination);
          nodes.forEach(function(n){n.build(ctx)});
          edges.forEach(wire);
        }
        if(ctx.state==="suspended")ctx.resume();
        return ctx;
      },

      // Node names following the connections from each source, e.g. ["Synth","Output"].
      describe:function(){
        var chain=[],cur=nodes.filter(function(n){return !edges.some(function(e){return e.to===n})})[0];
        while(cur){
          chain.push(cur.name);
          var e=edges.filter(function(x){return x.from===cur})[0];
          cur=e?e.to:null;
          if(cur===out){chain.push(out.name);break}
        }
        return chain;
      }
    };
    return g;
  };
})(window.WS=window.WS||{});
