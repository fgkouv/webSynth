/* Camera + body tracking (MediaPipe Pose Landmarker and Hand Landmarker, loaded from a CDN on first use).
   Shows the camera in `video`, draws every tracked point on `canvas`, and calls onPose(anchors) about
   30 times a second, or onPose(null) while the arms aren't clearly visible.
   Tracked points: shoulders, elbows, wrists, palm centres, face (nose, eyes, ears, mouth corners),
   the sides of the neck (estimated from ear and shoulder) and all 21 points of each detected hand. */
(function(WS){
  var VERSION="0.10.14";
  var BASE="https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@"+VERSION;
  var POSE_MODEL="https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";
  var HAND_MODEL="https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
  var loading=null;

  // Hand landmarks: 0 wrist, 1-4 thumb, 5-8 index, 9-12 middle, 13-16 ring, 17-20 pinky (4,8,12,16,20 are the tips).
  var HAND_LINES=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],
                  [9,13],[13,14],[14,15],[15,16],[13,17],[0,17],[17,18],[18,19],[19,20]];
  var TIPS={4:1,8:1,12:1,16:1,20:1},PALM_IDX=[0,5,9,13,17];

  // Smoothing per frame: 1 = none, lower = steadier but slower to follow. Finger points jitter the most, so they get more.
  var SMOOTH_BODY=0.5,SMOOTH_FINGERS=0.2;
  function isFinger(id){return /^h[LR]\d+$/.test(id)}

  var base=null,posePromise=null,handPromise=null,handState="loading";   // handState: loading | ok | off

  function withTimeout(p,ms,what){
    return Promise.race([p,new Promise(function(_,rej){setTimeout(function(){rej(new Error(what+" timed out"))},ms)})]);
  }
  function tasks(){                                    // the MediaPipe library and its wasm files, loaded once
    if(!base){
      base=(async function(){
        var mod=await import(BASE+"/vision_bundle.mjs");
        return{mod:mod,files:await mod.FilesetResolver.forVisionTasks(BASE+"/wasm")};
      })();
      base.catch(function(){base=null});
    }
    return base;
  }
  async function make(name,model,extra){
    var t=await tasks();
    var opts=function(d){return Object.assign({baseOptions:{modelAssetPath:model,delegate:d},runningMode:"VIDEO"},extra)};
    try{return await t.mod[name].createFromOptions(t.files,opts("GPU"))}
    catch(e){return await t.mod[name].createFromOptions(t.files,opts("CPU"))}
  }
  function loadPose(){
    if(!posePromise){
      posePromise=make("PoseLandmarker",POSE_MODEL,{numPoses:1,minPoseDetectionConfidence:0.5,minPosePresenceConfidence:0.5,minTrackingConfidence:0.5});
      posePromise.catch(function(){posePromise=null});     // allow a retry after a failure
    }
    return posePromise;
  }
  // The hand model loads in the background, with a time limit. If it is slow or fails, the arms, face and
  // neck keep working; only the fingers are missing.
  function loadHand(){
    if(!handPromise){
      handPromise=withTimeout(make("HandLandmarker",HAND_MODEL,{numHands:2,minHandDetectionConfidence:0.5,minHandPresenceConfidence:0.5,minTrackingConfidence:0.5}),30000,"Hand model")
        .then(function(h){handState="ok";return h},
              function(e){console.warn("Finger tracking unavailable:",e);handState="off";return null});
    }
    return handPromise;
  }

  // o: {video, canvas, status (element), onPose(anchors|null)}
  WS.createPoseTracker=function(o){
    var stream=null,raf=0,model=null,handBroken=false,session=0,active=false,lastT=-1,cur=null,prev=null,lastMsg=null;

    function handNote(){
      return handState==="loading"?"Finger tracking is still loading…":
             handState==="off"?"Finger tracking isn’t available, so only your arms, face and neck are used.":"";
    }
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

    function lerp(a,b,t){return{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t}}

    // Builds the anchor set from the pose landmarks (and the detected hands, if any).
    // Pose landmarks: 0 nose, 1-6 eyes, 7/8 ears, 9/10 mouth corners, 11/12 shoulders, 13/14 elbows,
    // 15/16 wrists, 17-20 pinky and index bases (odd numbers are the person's left side).
    function anchorsFrom(lm,hands){
      if(!lm)return null;
      var need=[11,12,13,14,15,16],i;
      for(i=0;i<need.length;i++)if(!lm[need[i]]||lm[need[i]].visibility<0.5)return null;
      var aspect=o.video.videoWidth/o.video.videoHeight||4/3,m={};
      function put(id,q){m[id]={x:q.x,y:q.y}}

      put("sL",lm[11]);put("sR",lm[12]);put("eL",lm[13]);put("eR",lm[14]);put("wL",lm[15]);put("wR",lm[16]);
      for(i=0;i<=10;i++)if(lm[i].visibility>=0.5)put("f"+i,lm[i]);          // face
      [["L",7,11],["R",8,12]].forEach(function(s){                           // neck sides: ear toward shoulder
        if(lm[s[1]].visibility>=0.5){put("n"+s[0]+"1",lerp(lm[s[1]],lm[s[2]],0.35));put("n"+s[0]+"2",lerp(lm[s[1]],lm[s[2]],0.7))}
      });
      put("nB",lerp(lm[11],lm[12],0.5));                                     // base of the neck

      [["L",15,17,19],["R",16,18,20]].forEach(function(s){                   // palm centre from the pose model...
        var pts=[lm[s[1]]];
        if(lm[s[2]].visibility>=0.4)pts.push(lm[s[2]]);
        if(lm[s[3]].visibility>=0.4)pts.push(lm[s[3]]);
        var x=0,y=0;pts.forEach(function(q){x+=q.x;y+=q.y});
        m["p"+s[0]]={x:x/pts.length,y:y/pts.length};
      });

      var pairs=[],usedH={},usedS={},assigned={};                            // ...and all 21 points of each hand
      (hands||[]).forEach(function(h,hi){
        [["L",lm[15]],["R",lm[16]]].forEach(function(s){
          pairs.push({d:Math.hypot((h[0].x-s[1].x)*aspect,h[0].y-s[1].y),hi:hi,side:s[0]});
        });
      });
      pairs.sort(function(a,b){return a.d-b.d});
      pairs.forEach(function(p){                                             // match each hand to the nearest wrist
        if(p.d>0.25||usedH[p.hi]||usedS[p.side])return;
        usedH[p.hi]=usedS[p.side]=true;assigned[p.side]=hands[p.hi];
      });
      ["L","R"].forEach(function(side){                                      // fixed order keeps the point list stable
        var h=assigned[side],x=0,y=0;
        if(!h)return;
        for(i=0;i<21;i++)put("h"+side+i,h[i]);
        PALM_IDX.forEach(function(k){x+=h[k].x;y+=h[k].y});
        m["p"+side]={x:x/PALM_IDX.length,y:y/PALM_IDX.length};
      });

      Object.keys(m).forEach(function(id){                                   // smooth each point over time
        var q=prev&&prev[id],a=isFinger(id)?SMOOTH_FINGERS:SMOOTH_BODY;
        if(q){m[id].x=q.x+(m[id].x-q.x)*a;m[id].y=q.y+(m[id].y-q.y)*a}
      });
      prev=m;

      var width=Math.hypot((m.sR.x-m.sL.x)*aspect,m.sR.y-m.sL.y);
      if(!(width>0.02))return null;
      var ids=Object.keys(m),get=function(id){return m[id]};
      var pts=ids.filter(function(id){return id!=="pL"&&id!=="pR"&&!isFinger(id)}).map(get);   // body points
      var fingers=ids.filter(isFinger).map(get);                                              // hand points
      function hand(side){if(!m["h"+side+"0"])return null;var a=[];for(var k=0;k<21;k++)a.push(m["h"+side+k]);return a}
      function neck(side,ear,sh){return m["n"+side+"1"]?[m[ear],m["n"+side+"1"],m["n"+side+"2"],m[sh]]:null}
      return{
        pts:pts,fingers:fingers,width:width,aspect:aspect,
        palms:[m.pL,m.pR],shoulders:[m.sL,m.sR],
        chain:[m.pL,m.eL,m.sL,m.sR,m.eR,m.pR],                               // for drawing
        necks:[neck("L","f7","sL"),neck("R","f8","sR")].filter(Boolean),
        face:Object.keys(m).filter(function(id){return /^f\d+$/.test(id)}).map(function(id){return m[id]}),
        hands:[hand("L"),hand("R")].filter(Boolean)
      };
    }

    function draw(){
      var cv=o.canvas,w=cv.clientWidth,h=cv.clientHeight;
      if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
      var g=cv.getContext("2d");g.clearRect(0,0,w,h);
      if(!cur||!o.video.videoWidth)return;
      var vw=o.video.videoWidth,vh=o.video.videoHeight,sc=Math.min(w/vw,h/vh),dw=vw*sc,dh=vh*sc,ox=(w-dw)/2,oy=(h-dh)/2;
      function P(p){return{x:ox+(1-p.x)*dw,y:oy+p.y*dh}}                     // the video is mirrored
      var col=getComputedStyle(document.documentElement).getPropertyValue("--accent").trim()||"#f0b429";
      function line(arr,width,alpha){
        g.globalAlpha=alpha;g.lineWidth=width;g.lineJoin="round";g.strokeStyle=col;g.beginPath();
        arr.forEach(function(p,i){var q=P(p);i?g.lineTo(q.x,q.y):g.moveTo(q.x,q.y)});g.stroke();g.globalAlpha=1;
      }
      function dot(p,r){
        var q=P(p);g.beginPath();g.arc(q.x,q.y,r,0,2*Math.PI);
        g.fillStyle=col;g.fill();g.lineWidth=1.5;g.strokeStyle="#14181a";g.stroke();
      }
      cur.hands.forEach(function(hd){
        HAND_LINES.forEach(function(l){line([hd[l[0]],hd[l[1]]],2,0.85)});
        hd.forEach(function(p,i){dot(p,TIPS[i]?4.5:3)});
      });
      cur.necks.forEach(function(n){line(n,2,0.8);n.slice(1,3).forEach(function(p){dot(p,3.5)})});
      cur.face.forEach(function(p){dot(p,3)});
      line(cur.chain,4,1);
      cur.chain.forEach(function(p,i){dot(p,(i===0||i===5)?10:6)});
    }

    function tick(){
      raf=requestAnimationFrame(tick);
      var v=o.video;
      if(!model||v.readyState<2)return;
      if(v.currentTime!==lastT){
        lastT=v.currentTime;
        try{
          var now=performance.now(),res=model.pose.detectForVideo(v,now),hres=null;
          if(model.hand){
            try{hres=model.hand.detectForVideo(v,now)}
            catch(e){console.warn("Finger tracking stopped:",e);model.hand=null;handBroken=true;handState="off"}   // keep going without fingers
          }
          cur=anchorsFrom(res.landmarks&&res.landmarks[0],hres&&hres.landmarks);
        }catch(e){
          console.error(e);say("Tracking error: "+(e&&e.message||e));return;                         // show it instead of failing silently
        }
        if(!cur)prev=null;
        say(cur?handNote():"Step back until your shoulders, elbows and both hands are in view.");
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
      try{model={pose:await loadPose(),hand:null}}
      catch(e){
        var why2="Couldn’t load the pose model. Check your internet connection, then switch Camera mode off and on again. ["+(e&&e.message||e)+"]";
        say(why2);throw fail("model",why2);                // the camera keeps running so you can see what went wrong
      }
      loadHand().then(function(h){if(model&&!handBroken)model.hand=h});   // fingers join in when ready
      if(my!==session){if(!active)enable(false);throw fail("cancelled")}
      say("");lastT=-1;cur=null;prev=null;tick();
    }

    function stop(){
      session++;active=false;cancelAnimationFrame(raf);raf=0;idle();cur=null;prev=null;say("");
      var cv=o.canvas;cv.getContext("2d").clearRect(0,0,cv.width,cv.height);
    }

    return{start:start,stop:stop,release:release,holding:live};
  };
})(window.WS=window.WS||{});
