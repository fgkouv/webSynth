/* Oscilloscope. Locks the trace to the phase of the fundamental (measured over the whole buffer),
   so filter ringing from high resonance can't make it jitter.
   src: {analyser(), frequency(), sampleRate()}

   Kept cheap, because it runs on the main thread every frame: the window is computed once, the sine and cosine
   of the phase estimate are stepped by rotation instead of calling Math.sin/cos for every sample, the page colours
   are read now and then rather than every frame, and a silent scope draws its baseline once and then rests. */
(function(WS){
  WS.createScope=function(cv,src){
    var c=cv.getContext("2d"),buf=null,hann=null,flat=false,colorAge=1e9,line="#999",trace="#c80";

    function refreshColors(){
      var st=getComputedStyle(document.documentElement);
      line=st.getPropertyValue("--line");trace=st.getPropertyValue("--trace");
    }
    function drawFlat(w,h){
      c.clearRect(0,0,w,h);
      c.strokeStyle=line;c.lineWidth=1;c.beginPath();c.moveTo(0,h/2);c.lineTo(w,h/2);c.stroke();
      c.strokeStyle=trace;c.lineWidth=2;c.beginPath();c.moveTo(0,h/2);c.lineTo(w,h/2);c.stroke();
    }

    function frame(){
      requestAnimationFrame(frame);
      if(++colorAge>30){refreshColors();colorAge=0}
      var w=cv.width,h=cv.height,an=src.analyser(),n=0,pk=0,i;

      if(an){
        if(!buf||buf.length!==an.fftSize){                    // (re)build the buffer and the Hann window, once
          n=an.fftSize;buf=new Float32Array(n);hann=new Float32Array(n);
          for(i=0;i<n;i++)hann[i]=0.5-0.5*Math.cos(2*Math.PI*i/(n-1));
        }
        an.getFloatTimeDomainData(buf);n=buf.length;
        for(i=0;i<n;i++){var a=buf[i]<0?-buf[i]:buf[i];if(a>pk)pk=a}
      }
      if(pk<=1e-5){                                            // silence: draw the baseline once, then do nothing
        if(!flat){drawFlat(w,h);flat=true}
        return;
      }
      flat=false;

      // phase of the fundamental over the whole buffer
      var w0=2*Math.PI*Math.max(src.frequency(),1)/src.sampleRate(),per=2*Math.PI/w0,
          k=Math.max(1,Math.min(4,Math.floor(2000/per))),span=k*per,C=0,Sg=0,
          cr=Math.cos(w0),sr=Math.sin(w0),cc=1,ss=0;
      for(i=0;i<n;i++){
        if((i&511)===0){cc=Math.cos(w0*i);ss=Math.sin(w0*i)}   // exact every 512 samples, so rounding can't build up
        var z=buf[i]*hann[i];
        C+=z*cc;Sg+=z*ss;
        var t=cc*cr-ss*sr;ss=ss*cr+cc*sr;cc=t;                 // step the angle by w0
      }
      var th=Math.atan2(Sg,C),t0=(th-Math.PI/2)/w0;            // first rising zero of the fundamental
      t0=t0-Math.floor(t0/per)*per;
      var s=t0+Math.floor((n-span-3-t0)/per)*per;
      var gy=h*0.9*Math.min(1,0.5/pk);

      c.clearRect(0,0,w,h);
      c.strokeStyle=line;c.lineWidth=1;c.beginPath();c.moveTo(0,h/2);c.lineTo(w,h/2);c.stroke();
      c.strokeStyle=trace;c.lineWidth=2;c.beginPath();
      for(var x=0;x<w;x++){
        var p=s+x*span/(w-1),j=Math.floor(p),f=p-j,
            v=buf[j]*(1-f)+buf[j+1]*f,y=h/2-v*gy;
        x?c.lineTo(x,y):c.moveTo(x,y);
      }
      c.stroke();
    }
    frame();
  };
})(window.WS=window.WS||{});
