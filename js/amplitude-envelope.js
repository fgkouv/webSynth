/* Amplitude envelope: an ADSR on a gain node that shapes the loudness of each voice. */
(function(WS){
  WS.createAmplitudeEnvelope=function(host){
    var p={a:0.02,d:0.3,s:0.6,r:0.6};
    WS.adsr.addKnobs(host,p);

    return{
      // Returns {output, gateOn, gateOff}.
      createVoice:function(ctx,input){
        var vca=ctx.createGain();vca.gain.value=0;
        input.connect(vca);
        return{
          output:vca,
          gateOn:function(){WS.adsr.attack(ctx,vca.gain,p.a,p.d,p.s)},
          gateOff:function(){WS.adsr.release(ctx,vca.gain,p.r)}
        };
      }
    };
  };
})(window.WS=window.WS||{});
