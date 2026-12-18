/* Oscilloscope. Locks the trace to the phase of the fundamental (measured over the whole buffer),
   so filter ringing from high resonance can't make it jitter.
   src: {analyser(), frequency(), sampleRate()} */
(function(WS){
  WS.createScope=function(cv,src){
    var c=cv.getContext("2d"),buf=null;

    function frame(){
      var st=getComputedStyle(document.documentElement),w=cv.width,h=cv.height,an=src.analyser();
      c.clearRect(0,0,w,h);
      c.strokeStyle=st.getPropertyValue("--line");c.lineWidth=1;
      c.beginPath();c.moveTo(0,h/2);c.lineTo(w,h/2);c.stroke();

      if(an){
        if(!buf||buf.length!==an.fftSize)buf=new Float32Array(an.fftSize);
        an.getFloatTimeDomainData(buf);
        var n=buf.length,w0=2*Math.PI*Math.max(src.frequency(),1)/src.sampleRate(),per=2*Math.PI/w0,
            k=Math.max(1,Math.min(4,Math.floor(2000/per))),span=k*per,pk=0,C=0,Sg=0,i;
        for(i=0;i<n;i++){
          var xv=buf[i],a=Math.abs(xv);if(a>pk)pk=a;
          var z=xv*(0.5-0.5*Math.cos(2*Math.PI*i/(n-1)));      // Hann window
          C+=z*Math.cos(w0*i);Sg+=z*Math.sin(w0*i);
        }
        var s=0;
        if(pk>1e-5){
          var th=Math.atan2(Sg,C),t0=(th-Math.PI/2)/w0;          // first rising zero of the fundamental
          t0=t0-Math.floor(t0/per)*per;
          s=t0+Math.floor((n-span-3-t0)/per)*per;
        }
        var gy=h*0.9*Math.min(1,0.5/Math.max(pk,1e-6));
        c.strokeStyle=st.getPropertyValue("--trace");c.lineWidth=2;c.beginPath();
        for(var x=0;x<w;x++){
          var p=s+x*span/(w-1),j=Math.floor(p),f=p-j,
              v=buf[j]*(1-f)+buf[j+1]*f,y=h/2-v*gy;
          x?c.lineTo(x,y):c.moveTo(x,y);
        }
        c.stroke();
      }
      requestAnimationFrame(frame);
    }
    frame();
  };
})(window.WS=window.WS||{});
