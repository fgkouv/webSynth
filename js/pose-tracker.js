/* Camera + body tracking (MediaPipe Pose Landmarker, loaded from a CDN on first use).
   Shows the camera in `video`, draws the shoulder-elbow-palm skeleton on `canvas`, and calls
   onPose(anchors) about 30 times a second, or onPose(null) while the arms aren't clearly visible. */
(function(WS){
  var VERSION="0.10.14";
  var BASE="https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@"+VERSION;
  var MODEL="https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";
  var loading=null;

  function loadModel(){
    if(!loading){
      loading=(async function(){
        var mod=await import(BASE+"/vision_bundle.mjs");
        var files=await mod.FilesetResolver.forVisionTasks(BASE+"/wasm");
        var opts=function(delegate){return{baseOptions:{modelAssetPath:MODEL,delegate:delegate},runningMode:"VIDEO",
          numPoses:1,minPoseDetectionConfidence:0.5,minPosePresenceConfidence:0.5,minTrackingConfidence:0.5}};
        try{return await mod.PoseLandmarker.createFromOptions(files,opts("GPU"))}
        catch(e){return await mod.PoseLandmarker.createFromOptions(files,opts("CPU"))}
      })();
      loading.catch(function(){loading=null});     // allow a retry after a failure
    }
    return loading;
  }

  // o: {video, canvas, status (element), onPose(anchors|null)}
  WS.createPoseTracker=function(o){
    var stream=null,raf=0,model=null,session=0,active=false,lastT=-1,cur=null,lastMsg=null;

    function say(msg){if(msg!==lastMsg){lastMsg=msg;o.status.textContent=msg}}
    // The camera stream is kept after the first permission grant, so switching Camera mode off and on
    // again doesn't make the browser ask again. release() lets go of the camera completely.
    function live(){return !!stream&&stream.getVideoTracks().some(function(t){return t.readyState==="live"})}
    function enable(on){if(stream)stream.getVideoTracks().forEach(function(t){t.enabled=on})}
    function idle(){enable(false);o.video.srcObject=null}          // keep the stream, stop showing it
    function release(){
      if(stream){stream.getTracks().forEach(function(t){t.stop()});stream=null}
      o.video.srcObject=null;
    }
    function fail(code,msg){var e=new Error(msg||code);e.code=code;return e}

    // Pose landmarks: 11/12 shoulders, 13/14 elbows, 15/16 wrists, 17/18 pinkies, 19/20 index fingers
    // (11, 13, 15... belong to the person's left side).
    function anchorsFrom(lm){
      if(!lm)return null;
      var need=[11,12,13,14,15,16];
      for(var i=0;i<need.length;i++)if(!lm[need[i]]||lm[need[i]].visibility<0.5)return null;
      function palm(w,p,f){                         // palm centre: wrist plus visible finger bases
        var pts=[lm[w]];
        if(lm[p].visibility>=0.4)pts.push(lm[p]);
        if(lm[f].visibility>=0.4)pts.push(lm[f]);
        var x=0,y=0;pts.forEach(function(q){x+=q.x;y+=q.y});
        return{x:x/pts.length,y:y/pts.length};
      }
      var raw=[palm(15,17,19),lm[13],lm[11],lm[12],lm[14],palm(16,18,20)].map(function(q){return{x:q.x,y:q.y}});
      var pts=cur?cur.pts.map(function(q,k){return{x:q.x+(raw[k].x-q.x)*0.5,y:q.y+(raw[k].y-q.y)*0.5}}):raw;   // smoothing
      var aspect=o.video.videoWidth/o.video.videoHeight||4/3;
      var width=Math.hypot((pts[3].x-pts[2].x)*aspect,pts[3].y-pts[2].y);
      return width>0.02?{pts:pts,width:width,aspect:aspect}:null;
    }

    function draw(){
      var cv=o.canvas,w=cv.clientWidth,h=cv.clientHeight;
      if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
      var g=cv.getContext("2d");g.clearRect(0,0,w,h);
      if(!cur||!o.video.videoWidth)return;
      var vw=o.video.videoWidth,vh=o.video.videoHeight,sc=Math.min(w/vw,h/vh),dw=vw*sc,dh=vh*sc,ox=(w-dw)/2,oy=(h-dh)/2;
      var P=cur.pts.map(function(p){return{x:ox+(1-p.x)*dw,y:oy+p.y*dh}});   // the video is mirrored
      var col=getComputedStyle(document.documentElement).getPropertyValue("--accent").trim()||"#f0b429";
      g.lineWidth=4;g.lineJoin="round";g.strokeStyle=col;
      g.beginPath();P.forEach(function(p,i){i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y)});g.stroke();
      P.forEach(function(p,i){
        var palmDot=(i===0||i===5);
        g.beginPath();g.arc(p.x,p.y,palmDot?10:6,0,2*Math.PI);
        g.fillStyle=col;g.fill();g.lineWidth=2;g.strokeStyle="#14181a";g.stroke();
      });
    }

    function tick(){
      raf=requestAnimationFrame(tick);
      var v=o.video;
      if(!model||v.readyState<2)return;
      if(v.currentTime!==lastT){
        lastT=v.currentTime;
        var res=model.detectForVideo(v,performance.now());
        cur=anchorsFrom(res.landmarks&&res.landmarks[0]);
        say(cur?"":"Step back until your shoulders, elbows and both hands are in view.");
        o.onPose(cur);
      }
      draw();
    }

    async function start(){
      var my=++session;active=true;
      if(!live()){
        stream=null;
        if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){
          say("This browser can’t use the camera for this page. Open the file in Chrome, Edge, Firefox or Safari, or serve the folder from http://localhost.");
          throw fail("camera","No camera support here.");
        }
        say("Starting camera… (allow access if your browser asks)");
        try{
          var s=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480},facingMode:"user"},audio:false});
          s.getVideoTracks().forEach(function(t){t.onended=function(){if(stream===s)stream=null}});   // e.g. unplugged
          stream=s;
        }catch(e){
          var why="Couldn’t open the camera ("+(e&&e.name||"error")+"). Allow camera access for this page in your browser, then switch Camera mode off and on again.";
          say(why);throw fail("camera",why);
        }
      }
      if(my!==session){if(!active)enable(false);throw fail("cancelled")}
      enable(true);o.video.srcObject=stream;
      try{await o.video.play()}catch(e){}
      say("Loading the pose model… (needs internet, first time takes a few seconds)");
      try{model=await loadModel()}
      catch(e){
        var why2="Couldn’t load the pose model. Check your internet connection, then switch Camera mode off and on again. ["+(e&&e.message||e)+"]";
        say(why2);throw fail("model",why2);                // the camera keeps running so you can see what went wrong
      }
      if(my!==session){if(!active)enable(false);throw fail("cancelled")}
      say("");lastT=-1;cur=null;tick();
    }

    function stop(){
      session++;active=false;cancelAnimationFrame(raf);raf=0;idle();cur=null;say("");
      var cv=o.canvas;cv.getContext("2d").clearRect(0,0,cv.width,cv.height);
    }

    return{start:start,stop:stop,release:release,holding:live};
  };
})(window.WS=window.WS||{});
