/* Amplitude envelope: an ADSR on a gain node that shapes the loudness of each note. */
(function(WS){
  WS.createAmplitudeEnvelope=function(host){
    var p={a:0.02,d:0.3,s:0.6,r:0.6};
    var ctx,vca;

    WS.adsr.addKnobs(host,p);

    return{
      // Wires input -> gain and returns the output node.
      build:function(c,input){
        ctx=c;vca=ctx.createGain();vca.gain.value=0;
        input.connect(vca);
        return vca;
      },
      gateOn:function(){if(vca)WS.adsr.attack(ctx,vca.gain,p.a,p.d,p.s)},
      gateOff:function(){if(vca)WS.adsr.release(ctx,vca.gain,p.r)}
    };
  };
})(window.WS=window.WS||{});
