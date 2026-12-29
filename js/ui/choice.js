/* A row of buttons for picking one of a few options (like the waveform buttons).
   o: {label, options:[text], value:index, onInput(index)} */
(function(WS){
  WS.Choice=function(host,o){
    var el=document.createElement("div");
    el.className="choice";
    var lbl=document.createElement("div");lbl.className="lbl";lbl.textContent=o.label;
    var box=document.createElement("div");box.className="wave";           // same look as the waveform buttons
    box.setAttribute("role","radiogroup");box.setAttribute("aria-label",o.label);
    o.options.forEach(function(text,i){
      var b=document.createElement("button");
      b.type="button";b.textContent=text;b.setAttribute("role","radio");b.setAttribute("aria-checked",i===o.value);
      b.onclick=function(){
        box.querySelectorAll("button").forEach(function(x){x.setAttribute("aria-checked",x===b)});
        o.onInput(i);
      };
      box.appendChild(b);
    });
    el.appendChild(lbl);el.appendChild(box);host.appendChild(el);
    return el;
  };
})(window.WS=window.WS||{});
