// Bundles shell.html + css/ + js/ into ONE self-contained page: webSynth.html
// Usage: node build.js     (edit the modules, then re-run this)
const fs=require("fs"),path=require("path");
const read=p=>fs.readFileSync(path.join(__dirname,p),"utf8");
let html=read("shell.html");
html=html.replace(/<link rel="stylesheet" href="([^"]+)">/g,(m,href)=>"<style>\n"+read(href)+"\n</style>");
html=html.replace(/<script src="([^"]+)"><\/script>/g,(m,src)=>"<script>\n"+read(src).replace(/<\/script/gi,"<\\/script")+"\n</script>");
fs.writeFileSync(path.join(__dirname,"webSynth.html"),html);
console.log("wrote webSynth.html ("+Math.round(html.length/1024)+" KB)");
