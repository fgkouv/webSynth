/* Lets the user move and resize each node. Every node gets two handles on its border:
     the move handle (top of the border): drag it, or use the arrow keys when it is focused
     the resize handle (lower-right of the border): drag it, or use the arrow keys when it is focused
   Moving shifts the node away from its place in the automatic layout; resizing scales the whole node (its
   contents too, so the controls always stay inside it and the circle stays a circle).
   The arrangement is remembered per screen layout, in localStorage, and "Reset layout" puts everything back.

     var layout=WS.createNodeLayout({container, nodes:[{el,name}], onChange});
     layout.reset();
*/
(function(WS){
  var MIN=0.4,MAX=1.6,KEY="webSynth.layout.v1:";
  var ICON_MOVE='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 1.5v13M1.5 8h13M8 1.5 6 3.5M8 1.5l2 2M8 14.5l-2-2M8 14.5l2-2M1.5 8l2-2M1.5 8l2 2M14.5 8l-2-2M14.5 8l-2 2"/></svg>';
  var ICON_SIZE='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 2.5h4v4M13.5 2.5 9 7M6.5 13.5h-4v-4M2.5 13.5 7 9"/></svg>';

  WS.createNodeLayout=function(o){
    var box=o.container,items=[],zTop=1,onChange=o.onChange||function(){};

    // the layout the CSS uses at this screen width (same breakpoints as style.css)
    function mode(){return window.innerWidth>=1360?"row":window.innerWidth<=760?"phone":"stack"}
    function load(){try{return JSON.parse(localStorage.getItem(KEY+mode())||"{}")}catch(e){return{}}}
    function save(){
      var out={};
      items.forEach(function(it){if(it.x||it.y||it.s!==1)out[it.el.id]={x:Math.round(it.x),y:Math.round(it.y),s:+it.s.toFixed(3)}});
      try{
        if(Object.keys(out).length)localStorage.setItem(KEY+mode(),JSON.stringify(out));
        else localStorage.removeItem(KEY+mode());
      }catch(e){}
    }

    function apply(it){
      it.el.style.transform=(it.x||it.y||it.s!==1)?"translate("+it.x+"px,"+it.y+"px) scale("+it.s+")":"";
      it.el.style.setProperty("--s",it.s);
    }
    // Makes the page tall enough for nodes that were moved below the automatic layout.
    function fit(){
      box.style.minHeight="";
      var b=box.getBoundingClientRect(),need=0;
      items.forEach(function(it){need=Math.max(need,it.el.getBoundingClientRect().bottom-b.top)});
      if(need+24>b.height)box.style.minHeight=(need+24)+"px";
    }
    var topItem=null;
    function front(it){if(topItem===it)return;topItem=it;it.el.style.zIndex=++zTop+1}

    // Moves by (dx,dy) from the given start, keeping the node inside the box sideways and below its top edge.
    function moveTo(it,x0,y0,r0,dx,dy){
      var b=box.getBoundingClientRect();
      dx=Math.max(b.left-r0.left,Math.min(b.right-r0.right,dx));
      dy=Math.max(b.top-r0.top,dy);
      it.x=x0+dx;it.y=y0+dy;apply(it);onChange();
    }
    // The biggest scale that still fits the node across the box.
    function maxScale(it){
      var b=box.getBoundingClientRect();
      return Math.max(MIN,Math.min(MAX,b.width/it.el.offsetWidth));
    }
    // After a resize, nudge the node back inside the box if it grew past a side or the top. It grows in place
    // when there is room, and pushes away from the edge when there isn't.
    function keepInside(it){
      var b=box.getBoundingClientRect(),r=it.el.getBoundingClientRect(),dx=0,dy=0;
      if(r.right>b.right)dx=b.right-r.right;
      if(r.left+dx<b.left)dx=b.left-r.left;
      if(r.top<b.top)dy=b.top-r.top;
      if(dx||dy){it.x+=dx;it.y+=dy;apply(it)}
    }

    function handle(cls,label,icon){
      var h=document.createElement("button");
      h.type="button";h.className="nh "+cls;h.innerHTML=icon;
      h.setAttribute("aria-label",label);h.title=label;
      return h;
    }

    o.nodes.forEach(function(n){
      var it={el:n.el,name:n.name,x:0,y:0,s:1};
      items.push(it);

      var mv=handle("nh-move","Move the "+n.name+" node (drag, or use the arrow keys)",ICON_MOVE);
      var rs=handle("nh-size","Resize the "+n.name+" node (drag, or use the arrow keys)",ICON_SIZE);
      it.el.appendChild(mv);it.el.appendChild(rs);
      // pressing anywhere on a node brings it to the front, so a partly covered node can still be reached
      it.el.addEventListener("pointerdown",function(){front(it)},true);

      // ---- move: drag ----
      mv.addEventListener("pointerdown",function(e){
        e.preventDefault();mv.setPointerCapture(e.pointerId);mv.classList.add("dragging");front(it);
        var sx=e.clientX,sy=e.clientY,x0=it.x,y0=it.y,r0=it.el.getBoundingClientRect();
        function drag(ev){moveTo(it,x0,y0,r0,ev.clientX-sx,ev.clientY-sy)}
        function drop(){
          mv.removeEventListener("pointermove",drag);mv.removeEventListener("pointerup",drop);mv.removeEventListener("pointercancel",drop);
          mv.classList.remove("dragging");save();fit();onChange();
        }
        mv.addEventListener("pointermove",drag);mv.addEventListener("pointerup",drop);mv.addEventListener("pointercancel",drop);
      });
      // ---- move: keyboard ----
      mv.addEventListener("keydown",function(e){
        var d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
        if(!d)return;
        e.preventDefault();front(it);
        var k=e.shiftKey?32:8;
        moveTo(it,it.x,it.y,it.el.getBoundingClientRect(),d[0]*k,d[1]*k);save();fit();
      });

      // ---- resize: drag (scales around the node's centre, so the node grows or shrinks in place) ----
      rs.addEventListener("pointerdown",function(e){
        e.preventDefault();rs.setPointerCapture(e.pointerId);rs.classList.add("dragging");front(it);
        var r=it.el.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
        var d0=Math.hypot(e.clientX-cx,e.clientY-cy)||1,s0=it.s;
        function drag(ev){
          var s=s0*Math.hypot(ev.clientX-cx,ev.clientY-cy)/d0;
          it.s=Math.max(MIN,Math.min(maxScale(it),s));apply(it);keepInside(it);onChange();
        }
        function drop(){
          rs.removeEventListener("pointermove",drag);rs.removeEventListener("pointerup",drop);rs.removeEventListener("pointercancel",drop);
          rs.classList.remove("dragging");save();fit();onChange();
        }
        rs.addEventListener("pointermove",drag);rs.addEventListener("pointerup",drop);rs.addEventListener("pointercancel",drop);
      });
      // ---- resize: keyboard ----
      rs.addEventListener("keydown",function(e){
        var d={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1}[e.key];
        if(!d)return;
        e.preventDefault();front(it);
        it.s=Math.max(MIN,Math.min(maxScale(it),it.s+d*0.05));apply(it);keepInside(it);save();fit();onChange();
      });

      // a node that changes size by itself (the camera view opening) can change how tall the page must be
      if(window.ResizeObserver)new ResizeObserver(function(){fit()}).observe(it.el);
    });

    function restore(){
      var st=load();
      items.forEach(function(it){var v=st[it.el.id]||{};it.x=v.x||0;it.y=v.y||0;it.s=v.s||1;apply(it)});
      fit();onChange();
    }
    restore();

    // the automatic layout changes with the screen width, so each width keeps its own arrangement
    var current=mode();
    window.addEventListener("resize",function(){
      if(mode()!==current){current=mode();restore()}else fit();
    });

    return{
      reset:function(){
        items.forEach(function(it){it.x=0;it.y=0;it.s=1;apply(it);it.el.style.zIndex=""});topItem=null;
        save();fit();onChange();
      },
      fit:fit
    };
  };
})(window.WS=window.WS||{});
