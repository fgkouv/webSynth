/* Piano keyboard and pitch control. Monophonic: the most recently pressed key wins.
   Mouse, touch (slide across keys to glide) and computer keys A–K are supported.
   Calls back with: onNoteOn({midi,name,freq}), onPitch(freq), onRelease(). */
(function(WS){
  var NAMES=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"],BLACK={1:1,3:1,6:1,8:1,10:1};
  var KEYMAP={a:0,w:1,s:2,e:3,d:4,f:5,t:6,g:7,y:8,h:9,u:10,j:11,k:12,o:13,l:14,p:15,";":16};

  // o: {keys, octDown, octUp, octLabel, onNoteOn, onPitch, onRelease}
  WS.createKeyboard=function(o){
    var el=o.keys,base=2,held=[],keyEls={},ptrs={},typed={};

    function midiOf(i){return 12*(base+1)+i}
    function freqOf(m){return 440*Math.pow(2,(m-69)/12)}
    function nameOf(m){return NAMES[m%12]+(Math.floor(m/12)-1)}

    function build(){
      el.innerHTML="";keyEls={};var last=null;
      for(var i=0;i<=24;i++){
        var m=midiOf(i),k=document.createElement("div");
        k.dataset.m=m;
        if(BLACK[i%12]){k.className="blk";last.appendChild(k)}
        else{k.className="wht";if(i%12===0)k.textContent=nameOf(m);el.appendChild(k);last=k}
        keyEls[m]=k;
      }
      o.octLabel.textContent=nameOf(midiOf(0))+"–"+nameOf(midiOf(24));
    }

    function noteOn(m){
      held=held.filter(function(x){return x!==m});held.push(m);
      o.onNoteOn({midi:m,name:nameOf(m),freq:freqOf(m)});
    }
    function noteOff(m){
      held=held.filter(function(x){return x!==m});
      if(!held.length)o.onRelease();
      else o.onPitch(freqOf(held[held.length-1]));
    }
    function press(m){noteOn(m);if(keyEls[m])keyEls[m].classList.add("down")}
    function lift(m){noteOff(m);if(keyEls[m])keyEls[m].classList.remove("down")}
    function allOff(){
      held=[];ptrs={};typed={};
      for(var m in keyEls)keyEls[m].classList.remove("down");
      o.onRelease();
    }
    function keyAt(x,y){
      var e=document.elementFromPoint(x,y);e=e&&e.closest&&e.closest("[data-m]");
      return e&&el.contains(e)?+e.dataset.m:null;
    }

    // pointer (mouse and touch)
    el.addEventListener("pointerdown",function(e){
      var m=keyAt(e.clientX,e.clientY);if(m===null)return;
      e.preventDefault();el.setPointerCapture(e.pointerId);ptrs[e.pointerId]=m;press(m);
    });
    el.addEventListener("pointermove",function(e){
      if(!(e.pointerId in ptrs))return;
      var m=keyAt(e.clientX,e.clientY),old=ptrs[e.pointerId];
      if(m!==null&&m!==old){ptrs[e.pointerId]=m;press(m);lift(old)}   // slide across keys to glide
    });
    function end(e){if(e.pointerId in ptrs){lift(ptrs[e.pointerId]);delete ptrs[e.pointerId]}}
    el.addEventListener("pointerup",end);el.addEventListener("pointercancel",end);

    // computer keyboard
    document.addEventListener("keydown",function(e){
      if(e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
      var i=KEYMAP[e.key.toLowerCase()];
      if(i===undefined||typed[e.code]!==undefined)return;
      e.preventDefault();typed[e.code]=midiOf(i);press(typed[e.code]);
    });
    document.addEventListener("keyup",function(e){
      if(typed[e.code]!==undefined){lift(typed[e.code]);delete typed[e.code]}
    });
    window.addEventListener("blur",allOff);

    // octave shift
    function shift(d){
      var nb=Math.max(0,Math.min(6,base+d));if(nb===base)return;
      allOff();base=nb;build();
    }
    o.octDown.onclick=function(){shift(-1)};
    o.octUp.onclick=function(){shift(1)};
    build();
  };
})(window.WS=window.WS||{});
