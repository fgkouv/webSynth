/* Turns arm positions into sound parameters (pure functions, no browser APIs).
   Input "anchors" a = {pts:[6 points], width, aspect}. Points run left to right as seen on screen:
   left palm, left elbow, left shoulder, right shoulder, right elbow, right palm.
   Each point is {x,y} in normalised image coordinates (0..1, y grows downward).
   Arms control only the WAVE SHAPE and the PITCH. Loudness is never derived from them. */
(function(WS){
  var N=128,H=32;                       // samples per cycle, harmonics kept
  var LOW_HZ=65.406,OCTAVES=3;          // C2 up to C5
  var H_LOW=-1.5,H_HIGH=1.5;            // palm height range, in shoulder widths from shoulder level
  var NAMES=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];

  // Pitch from how high the palms are relative to the shoulders (scaled by shoulder width,
  // so it doesn't matter how far you stand from the camera).
  function pitch(a){
    var palmY=(a.pts[0].y+a.pts[5].y)/2,shoulderY=(a.pts[2].y+a.pts[3].y)/2;
    var h=(shoulderY-palmY)/a.width;                      // 0 at shoulder height, positive above
    var t=Math.max(0,Math.min(1,(h-H_LOW)/(H_HIGH-H_LOW)));
    return LOW_HZ*Math.pow(2,OCTAVES*t);
  }

  // Wave shape: the heights of the six anchors, joined into a closed loop, are read as one cycle.
  // The shape is scaled to a fixed peak, so reaching higher or wider never changes the level.
  // A nearly flat pose blends toward a sine so the result never collapses into noise.
  function wave(a){
    var L=a.pts.length,ys=a.pts.map(function(p){return -p.y}),mean=0,i,k;
    ys.forEach(function(y){mean+=y});mean/=L;
    var dev=ys.map(function(y){return y-mean}),peak=0;
    dev.forEach(function(d){if(Math.abs(d)>peak)peak=Math.abs(d)});
    var mix=Math.min(1,peak/(0.25*a.width));
    var norm=dev.map(function(d){return peak>0?d/peak:0});

    var smp=new Float32Array(N);
    for(i=0;i<N;i++){
      var u=i/N*L,j=Math.floor(u),f=u-j,line=norm[j%L]+(norm[(j+1)%L]-norm[j%L])*f;
      smp[i]=mix*line+(1-mix)*Math.sin(2*Math.PI*i/N);
    }
    var real=new Float32Array(H+1),imag=new Float32Array(H+1),energy=0;
    for(k=1;k<=H;k++){
      var c=0,s=0;
      for(i=0;i<N;i++){c+=smp[i]*Math.cos(2*Math.PI*k*i/N);s+=smp[i]*Math.sin(2*Math.PI*k*i/N)}
      real[k]=2*c/N;imag[k]=2*s/N;energy+=real[k]*real[k]+imag[k]*imag[k];
    }
    if(!(energy>1e-9)){real.fill(0);imag.fill(0);imag[1]=1}
    return{real:real,imag:imag,samples:smp};
  }

  function noteName(freq){
    var m=Math.round(69+12*Math.log2(freq/440));
    return NAMES[((m%12)+12)%12]+(Math.floor(m/12)-1);
  }

  WS.gesture={pitch:pitch,wave:wave,noteName:noteName};
})(window.WS=window.WS||{});
