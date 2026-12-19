/* Oscillator: waveform buttons, volume knob, and a factory that makes one audio source per voice.
   Settings are shared: changing a knob updates every voice. */
(function(WS){
  WS.createOscillator=function(host){
    var p={wave:"sawtooth",level:0.5};
    var parts=[];                                   // one entry per voice

    var box=document.createElement("div");
    box.className="wave";box.setAttribute("role","radiogroup");box.setAttribute("aria-label","Waveform");
    host.appendChild(box);
    ["sine","square","triangle","sawtooth"].forEach(function(w){
      var b=document.createElement("button");
      b.textContent=w[0].toUpperCase()+w.slice(1);
      b.setAttribute("role","radio");b.setAttribute("aria-checked",w===p.wave);
      b.onclick=function(){
        p.wave=w;parts.forEach(function(pt){pt.osc.type=w});
        box.querySelectorAll("button").forEach(function(x){x.setAttribute("aria-checked",x===b)});
      };
      box.appendChild(b);
    });

    WS.Knob(host,{label:"Volume",min:0,max:1,value:p.level,fmt:WS.fmt.pct,onInput:function(v){
      p.level=v;parts.forEach(function(pt){pt.out.gain.setTargetAtTime(v*0.5,pt.ctx.currentTime,0.01)});
    }});

    return{
      // While the arms control the wave shape (camera mode) the buttons are inactive.
      lockWave:function(on){
        box.classList.toggle("locked",on);
        if(on)box.setAttribute("aria-disabled","true");else box.removeAttribute("aria-disabled");
      },
      // Builds one oscillator + level node. Returns {output, setFrequency(f, immediate)}.
      createVoice:function(ctx){
        var osc=ctx.createOscillator();osc.type=p.wave;osc.frequency.value=110;
        var out=ctx.createGain();out.gain.value=p.level*0.5;
        osc.connect(out);osc.start();
        parts.push({ctx:ctx,osc:osc,out:out});
        return{
          output:out,
          setWave:function(pw){if(pw)osc.setPeriodicWave(pw);else osc.type=p.wave},   // pw: custom PeriodicWave or null
          setFrequency:function(f,immediate){
            var t=ctx.currentTime;
            if(immediate){osc.frequency.cancelScheduledValues(t);osc.frequency.setValueAtTime(f,t)}
            else osc.frequency.setTargetAtTime(f,t,0.004);
          }
        };
      }
    };
  };
})(window.WS=window.WS||{});
