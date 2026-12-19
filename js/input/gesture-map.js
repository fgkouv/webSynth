/* Turns the tracked body points into sound parameters (pure functions, no browser APIs).
   Input "anchors" a = {pts, palms, shoulders, width}:
     pts       every tracked point {x,y} (shoulders, elbows, wrists, face, neck, every finger joint...), in
               normalised image coordinates (0..1, y grows downward). The number of points varies.
     palms     [left palm centre, right palm centre]
     shoulders [left shoulder, right shoulder]
     width     shoulder distance (used to make everything independent of how far you stand from the camera)
   Arms and hands control only the WAVE SHAPE and the PITCH. Loudness is never derived from them. */
(function(WS){
  var N=256,H=48;                       // samples per cycle, harmonics kept
  var LOW_HZ=65.406,OCTAVES=3;          // C2 up to C5
  var H_LOW=-1.5,H_HIGH=1.5;            // palm height range, in shoulder widths from shoulder level
  var NAMES=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];

  var COS=[],SIN=[];                    // lookup tables so the harmonic sums stay cheap at 30 frames a second
  (function(){
    for(var k=1;k<=H;k++){
      COS[k]=new Float32Array(N);SIN[k]=new Float32Array(N);
      for(var i=0;i<N;i++){COS[k][i]=Math.cos(2*Math.PI*k*i/N);SIN[k][i]=Math.sin(2*Math.PI*k*i/N)}
    }
  })();

  // Pitch from how high the palms are relative to the shoulders.
  function pitch(a){
    var palmY=(a.palms[0].y+a.palms[1].y)/2,shoulderY=(a.shoulders[0].y+a.shoulders[1].y)/2;
    var h=(shoulderY-palmY)/a.width;                      // 0 at shoulder height, positive above
    var t=Math.max(0,Math.min(1,(h-H_LOW)/(H_HIGH-H_LOW)));
    return LOW_HZ*Math.pow(2,OCTAVES*t);
  }

  // Wave shape: the skyline of all the points. They are sorted left to right and the height of the
  // joined-up line is read as one cycle, so every finger, ear and elbow adds detail to the tone.
  // The shape is scaled to a fixed peak, so reaching higher or wider never changes the level.
  // A nearly flat pose blends toward a sine so the result never collapses into noise.
  function wave(a){
    var pts=a.pts.slice().sort(function(p,q){return p.x-q.x}),L=pts.length,i,k;
    var xmin=pts[0].x,span=pts[L-1].x-xmin||1e-6,prof=new Float32Array(N),j=0;
    for(i=0;i<N;i++){                                     // resample the skyline at N even steps across the body
      var X=xmin+span*i/N;
      while(j<L-2&&pts[j+1].x<=X)j++;
      var p0=pts[j],p1=pts[j+1],dx=p1.x-p0.x,f=dx>1e-9?Math.max(0,Math.min(1,(X-p0.x)/dx)):1;
      prof[i]=-(p0.y+(p1.y-p0.y)*f);                      // up is positive
    }
    var drift=-pts[L-1].y-prof[0],mean=0,peak=0;          // tilt it so the end meets the start (a clean loop)
    for(i=0;i<N;i++){prof[i]-=drift*i/N;mean+=prof[i]}
    mean/=N;
    for(i=0;i<N;i++){prof[i]-=mean;if(Math.abs(prof[i])>peak)peak=Math.abs(prof[i])}
    var mix=Math.min(1,peak/(0.25*a.width)),smp=new Float32Array(N);
    for(i=0;i<N;i++)smp[i]=mix*(peak>0?prof[i]/peak:0)+(1-mix)*Math.sin(2*Math.PI*i/N);

    var real=new Float32Array(H+1),imag=new Float32Array(H+1),energy=0;
    for(k=1;k<=H;k++){
      var c=0,s=0,ck=COS[k],sk=SIN[k];
      for(i=0;i<N;i++){c+=smp[i]*ck[i];s+=smp[i]*sk[i]}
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
