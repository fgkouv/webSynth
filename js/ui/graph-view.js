/* Draws the edges between the nodes' shapes. The nodes themselves are plain elements in index.html
   (each holds its own controls); this file only draws the connections, taken from the real graph:
   for every connection in graph.edges() it draws an arrow from the source node's shape to the target's.
   It also draws extra "control" links that aren't audio (the input sending notes to the synth).

     var view=WS.createGraphView({container, svg, graph});
     view.node(synthNode, element);   view.output(element);
     view.link(fromElement, toElement, {label:"notes"});
     view.setActive(true)             animates the audio edges while sound is playing
*/
(function(WS){
  var NS="http://www.w3.org/2000/svg";

  WS.createGraphView=function(o){
    var box=o.container,svg=o.svg,graph=o.graph,els=new Map(),outEl=null,links=[],pending=false;

    function el(n){return n===graph.output?outEl:els.get(n)}
    function rect(e){
      var r=e.getBoundingClientRect(),b=box.getBoundingClientRect();
      return{left:r.left-b.left,right:r.right-b.left,top:r.top-b.top,bottom:r.bottom-b.top};
    }
    function make(tag,attrs){
      var e=document.createElementNS(NS,tag);
      for(var k in attrs)e.setAttribute(k,attrs[k]);
      return e;
    }

    function edge(from,to,kind,label){
      var a=rect(from),b=rect(to),x1,y1,x2,y2,c1x,c1y,c2x,c2y,horizontal=b.left>=a.right-4;
      if(horizontal){                                     // to the right: right side -> left side
        x1=a.right;y1=(a.top+a.bottom)/2;x2=b.left;y2=(b.top+b.bottom)/2;
        var dx=Math.max(30,(x2-x1)/2);c1x=x1+dx;c1y=y1;c2x=x2-dx;c2y=y2;
      }else{                                              // below: bottom -> top
        x1=(a.left+a.right)/2;y1=a.bottom;x2=(b.left+b.right)/2;y2=b.top;
        var dy=Math.max(30,(y2-y1)/2);c1x=x1;c1y=y1+dy;c2x=x2;c2y=y2-dy;
      }
      var d="M"+x1+","+y1+" C"+c1x+","+c1y+" "+c2x+","+c2y+" "+x2+","+y2;
      var g=make("g",{"class":"edge edge-"+kind});
      g.appendChild(make("path",{d:d,"class":"edge-line","marker-end":"url(#arrow-"+kind+")"}));
      if(kind==="audio")g.appendChild(make("path",{d:d,"class":"edge-flow"}));
      if(label){
        var mx=(x1+3*c1x+3*c2x+x2)/8,my=(y1+3*c1y+3*c2y+y2)/8;
        var t=make("text",{x:horizontal?mx:mx+12,y:horizontal?my-9:my+4,"text-anchor":horizontal?"middle":"start","class":"edge-label"});
        t.textContent=label;g.appendChild(t);
      }
      svg.appendChild(g);
    }

    function draw(){
      var b=box.getBoundingClientRect();
      svg.setAttribute("width",b.width);svg.setAttribute("height",b.height);
      svg.setAttribute("viewBox","0 0 "+b.width+" "+b.height);
      while(svg.firstChild)svg.removeChild(svg.firstChild);
      var defs=make("defs",{});
      ["audio","control"].forEach(function(k){
        var m=make("marker",{id:"arrow-"+k,viewBox:"0 0 10 10",refX:"10",refY:"5",markerUnits:"userSpaceOnUse",markerWidth:"13",markerHeight:"13",orient:"auto"});
        m.appendChild(make("path",{d:"M0,0 L10,5 L0,10 z","class":"arrow arrow-"+k}));
        defs.appendChild(m);
      });
      svg.appendChild(defs);
      graph.edges().forEach(function(e){            // the audio connections, straight from the graph
        var f=el(e.from),t=el(e.to);
        if(f&&t)edge(f,t,"audio","audio");
      });
      links.forEach(function(l){edge(l.from,l.to,"control",l.label)});
    }

    // Redraw when anything moves or resizes. Batched to once per frame.
    function schedule(){
      if(pending)return;
      pending=true;
      requestAnimationFrame(function(){pending=false;draw()});
    }
    var ro=window.ResizeObserver?new ResizeObserver(schedule):null;
    if(ro)ro.observe(box);
    window.addEventListener("resize",schedule);
    function track(e){if(ro)ro.observe(e)}

    var view={
      node:function(n,e){els.set(n,e);track(e);schedule();return view},
      output:function(e){outEl=e;track(e);schedule();return view},
      link:function(from,to,opts){links.push({from:from,to:to,label:opts&&opts.label});track(from);track(to);schedule();return view},
      setActive:function(on){svg.classList.toggle("live",!!on)},
      draw:schedule
    };
    return view;
  };
})(window.WS=window.WS||{});
