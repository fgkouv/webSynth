/* Oscillator: waveform selector, volume knob, and the audio source. */
(function(WS){
  WS.createOscillator=function(host){
    var p={wave:"sawtooth",freq:110,level:0.5};
    var ctx,osc,out;

    var box=document.createElement("div");
    box.className="wave";box.setAttribute("role","radiogroup");box.setAttribute("aria-label","Waveform");
    host.appendChild(box);
    ["sine","square","triangle","sawtooth"].forEach(function(w){
      var b=document.createElement("button");
      b.textContent=w[0].toUpperCase()+w.slice(1);
      b.setAttribute("role","radio");b.setAttribute("aria-checked",w===p.wave);
      b.onclick=function(){
        p.wave=w;if(osc)osc.type=w;
        box.querySelectorAll("button").forEach(function(x){x.setAttribute("aria-checked",x===b)});
      };
      box.appendChild(b);
    });

    WS.Knob(host,{label:"Volume",min:0,max:1,value:p.level,fmt:WS.fmt.pct,onInput:function(v){
      p.level=v;if(out)out.gain.setTargetAtTime(v*0.5,ctx.currentTime,0.01);
    }});

    return{
      // Creates the audio nodes and returns the output node.
      build:function(c){
        ctx=c;osc=ctx.createOscillator();osc.type=p.wave;osc.frequency.value=p.freq;
        out=ctx.createGain();out.gain.value=p.level*0.5;
        osc.connect(out);osc.start();
        return out;
      },
      setFrequency:function(f){p.freq=f;if(osc)osc.frequency.setTargetAtTime(f,ctx.currentTime,0.004)},
      frequency:function(){return osc?osc.frequency.value:p.freq}
    };
  };
})(window.WS=window.WS||{});
