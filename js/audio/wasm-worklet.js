/* The code that runs on the browser's audio thread (an AudioWorklet) and hosts the compiled C++ core.
   It is written as a function so it can live in a normal script; wasm-node.js turns it into text and loads it
   as a worklet module. It must not use anything from the rest of the page.

   Each time the browser needs 128 more samples, process() copies them into the C++ module's input buffers,
   calls wasm_process() (the C++ code runs sample by sample), and copies the result out.
   Messages from the page: {type:"param",index,value}, {type:"note_on",note,velocity}, {type:"note_off",note},
   {type:"all_notes_off"}. They are applied just before the next block of audio. */
(function(WS){
  WS.wasmWorkletSource="("+function(){
    class WasmProcessor extends AudioWorkletProcessor{
      constructor(options){
        super();
        var o=options.processorOptions||{};
        this.x=null;this.buf=null;this.inV=[];this.outV=[];this.max=128;
        this.channels=o.channels||2;this.pending=[];
        this.port.onmessage=function(e){
          if(this.x)this.apply(e.data);else this.pending.push(e.data);   // keep until the module is ready
        }.bind(this);
        WebAssembly.compile(o.wasmBytes).then(function(mod){
          var imports={};                                  // stand-ins for any system calls the C++ build pulled in
          WebAssembly.Module.imports(mod).forEach(function(i){(imports[i.module]=imports[i.module]||{})[i.name]=function(){return 0}});
          return WebAssembly.instantiate(mod,imports);
        }).then(function(instance){
          var x=instance.exports;
          if(x.__wasm_call_ctors)x.__wasm_call_ctors();    // C++ static initialisers, if there are any
          x.wasm_create(sampleRate,this.channels);
          this.max=x.wasm_max_frames();this.x=x;
          this.pending.forEach(this.apply,this);this.pending=[];
          this.port.postMessage({type:"ready",params:x.wasm_param_count()});
        }.bind(this)).catch(function(err){
          this.port.postMessage({type:"error",message:String(err&&err.message||err)});
        }.bind(this));
      }
      apply(m){
        var x=this.x;
        if(m.type==="param")x.wasm_set_param(m.index,m.value);
        else if(m.type==="note_on"&&x.wasm_note_on)x.wasm_note_on(m.note,m.velocity);
        else if(m.type==="note_off"&&x.wasm_note_off)x.wasm_note_off(m.note);
        else if(m.type==="all_notes_off"&&x.wasm_all_notes_off)x.wasm_all_notes_off();
      }
      views(){                                           // typed views onto the module's buffers (rebuilt if memory moved)
        var b=this.x.memory.buffer;
        if(b===this.buf)return;
        this.buf=b;this.inV=[];this.outV=[];
        for(var c=0;c<this.channels;c++){
          this.inV[c]=new Float32Array(b,this.x.wasm_input_ptr(c),this.max);
          this.outV[c]=new Float32Array(b,this.x.wasm_output_ptr(c),this.max);
        }
      }
      process(inputs,outputs){
        if(!this.x)return true;                          // silent until the C++ module is ready
        var inp=inputs[0],out=outputs[0],frames=out[0].length,c,off,n;
        this.views();
        for(off=0;off<frames;off+=this.max){
          n=Math.min(this.max,frames-off);
          for(c=0;c<this.channels;c++){
            var src=inp[c]||inp[0];
            if(src)this.inV[c].set(off===0&&n===src.length?src:src.subarray(off,off+n));
            else this.inV[c].fill(0,0,n);
          }
          this.x.wasm_process(n);
          for(c=0;c<this.channels&&c<out.length;c++)out[c].set(this.outV[c].subarray(0,n),off);
        }
        return true;
      }
    }
    registerProcessor("wasm-processor",WasmProcessor);
  }+")()";
})(window.WS=window.WS||{});
