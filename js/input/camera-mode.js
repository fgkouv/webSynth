/* Camera mode: the second input mode. Owns the Camera mode switch, swaps the piano for the camera view,
   and turns body poses into notes on voice 0 (pitch + wave shape only; loudness stays with the Volume knob).
   deps: {audio:{ensure(), ctx(), voices()}, osc (oscillator module), keyboard} */
(function(WS){
  WS.createCameraMode=function(d){
    var $=function(s){return document.querySelector(s)};
    var modeBtn=$("#cammode"),camNote=$("#camnote"),camState=$("#camstate"),
        pianoBox=$("#piano"),camBox=$("#cam"),readout=$("#readout");
    var gate=false,lost=0,logF=0;

    function stopGesture(){
      var v=d.audio.voices();
      if(gate&&v)v.gestureStop();
      gate=false;lost=0;
    }

    // Called for every camera frame with the arm anchors, or null when the arms aren't visible.
    function onPose(a){
      var ctx=d.audio.ctx(),voices=d.audio.voices();
      if(!ctx||!voices)return;
      if(!a){if(gate&&++lost>9)stopGesture();return}     // ~0.3 s of lost tracking releases the note
      lost=0;
      var l=Math.log(WS.gesture.pitch(a));
      logF=gate?logF+(l-logF)*0.4:l;                      // smooth the pitch
      var f=Math.exp(logF),t=WS.gesture.wave(a),pw=ctx.createPeriodicWave(t.real,t.imag);
      if(!gate){gate=true;voices.gestureStart(f,pw)}else voices.gestureUpdate(f,pw);
      readout.textContent="Arms: "+WS.gesture.noteName(f)+", "+(Math.round(f*10)/10)+" Hz, "+(a.pts.length+a.fingers.length)+" points";
    }

    var tracker=WS.createPoseTracker({video:$("#camvideo"),canvas:$("#camover"),status:$("#camstatus"),onPose:onPose});

    // After switching off, the camera stays ready (no new permission prompt next time). Say so, and offer to let go.
    function noteHeld(){
      camNote.textContent="";
      if(!tracker.holding())return;
      camNote.appendChild(document.createTextNode("Camera kept ready, so you won’t be asked again. "));
      var b=document.createElement("button");b.className="linkbtn";b.textContent="Release camera";
      b.onclick=function(){tracker.release();camNote.textContent=""};
      camNote.appendChild(b);
    }

    function setCamera(on){
      modeBtn.setAttribute("aria-checked",on);
      camState.textContent=on?"On":"Off";
      pianoBox.hidden=on;                                 // the camera view replaces the piano, and vice versa
      camBox.hidden=!on;
      d.osc.lockWave(on);
      if(on){
        camNote.textContent="Your arms shape the wave and set the pitch. Volume and envelopes work as usual.";
        d.audio.ensure();                                 // this click is the user gesture audio needs
        d.keyboard.setEnabled(false);
        tracker.start().catch(function(e){
          if(e&&e.code==="cancelled")return;
          camNote.textContent="Camera mode is on, but tracking isn’t running. See the message on the video.";
        });
      }else{
        tracker.stop();stopGesture();d.keyboard.setEnabled(true);
        noteHeld();
      }
    }

    modeBtn.onclick=function(){setCamera(modeBtn.getAttribute("aria-checked")!=="true")};
    document.addEventListener("visibilitychange",function(){if(document.hidden)stopGesture()});
    return{setCamera:setCamera};
  };
})(window.WS=window.WS||{});
