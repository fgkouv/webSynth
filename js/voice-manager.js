/* Voice allocation for polyphony. Each new note takes:
   1. the voice already playing that same note (retrigger),
   2. otherwise a free voice, preferring the one released longest ago,
   3. otherwise the oldest playing voice (voice stealing). */
(function(WS){
  WS.createVoiceManager=function(ctx,mods,dest,count){
    var voices=[],tick=0,lastFreq=110,i;
    for(i=0;i<count;i++)voices.push(WS.createVoice(ctx,mods,dest));

    function pick(midi){
      var best=null,k;
      for(k=0;k<voices.length;k++)if(voices[k].gate&&voices[k].midi===midi)return voices[k];
      for(k=0;k<voices.length;k++)if(!voices[k].gate&&(!best||voices[k].releasedAt<best.releasedAt))best=voices[k];
      if(best)return best;
      best=voices[0];
      for(k=1;k<voices.length;k++)if(voices[k].age<best.age)best=voices[k];
      return best;
    }

    return{
      count:count,
      noteOn:function(midi,freq){var v=pick(midi);v.age=++tick;lastFreq=freq;v.noteOn(midi,freq)},
      noteOff:function(midi){voices.forEach(function(v){if(v.gate&&v.midi===midi)v.noteOff()})},
      allOff:function(){voices.forEach(function(v){if(v.gate)v.noteOff()})},
      active:function(){return voices.filter(function(v){return v.gate}).length},
      // Camera mode drives voice 0 directly: start it, update pitch/wave while it plays, then release it.
      gestureStart:function(freq,pw){var v=voices[0];v.age=++tick;lastFreq=freq;v.noteOn(-1,freq);v.setWave(pw)},
      gestureUpdate:function(freq,pw){var v=voices[0];lastFreq=freq;v.setPitch(freq);v.setWave(pw)},
      gestureStop:function(){var v=voices[0];if(v.gate)v.noteOff()},
      // Lowest sounding pitch (used by the scope), or the last note played if nothing is held.
      frequency:function(){
        var lo=0;voices.forEach(function(v){if(v.gate&&(!lo||v.freq<lo))lo=v.freq});
        return lo||lastFreq;
      }
    };
  };
})(window.WS=window.WS||{});
