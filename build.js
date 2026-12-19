// Optional: bundles index.html + css + js into ONE self-contained file, dist/webSynth.html
// (handy for sharing, or for viewers that can't load sibling files). Don't edit the output by hand.
// Usage: node build.js
const fs=require("fs"),path=require("path");
const read=p=>fs.readFileSync(path.join(__dirname,p),"utf8");
let html=read("index.html");
html=html.replace(/<link rel="stylesheet" href="([^"]+)">/g,(m,href)=>"<style>\n"+read(href)+"\n</style>");
html=html.replace(/<script src="([^"]+)"><\/script>/g,(m,src)=>"<script>\n"+read(src).replace(/<\/script/gi,"<\\/script")+"\n</script>");
fs.mkdirSync(path.join(__dirname,"dist"),{recursive:true});
fs.writeFileSync(path.join(__dirname,"dist","webSynth.html"),html);
console.log("wrote dist/webSynth.html ("+Math.round(html.length/1024)+" KB)");
