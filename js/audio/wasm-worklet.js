/* The code that runs on the browser's audio thread (an AudioWorklet) and hosts the compiled C++ core.
   It is written as a function so it can live in a normal script; wasm-node.js turns it into text and loads it
   as a worklet module. It must not use anything from the rest of the page.

   Each time the browser needs 128 more samples, process() copies them into the C++ module's input buffers,
   calls wasm_process() (the C++ code runs sample by sample), and copies the result out. */
(function(WS){
  WS.wasmWorkletSource="("+function(){
    class WasmProcessor extends AudioWorkletProcessor{
      constructor(options){
        super();
        var o=options.processorOptions||{};
        this.x=null;this.buf=null;this.inV=[];this.outV=[];this.max=128;
        this.channels=o.channels||2;this.pending=[];
        this.port.onmessage=function(e){
          var m=e.data;
          if(m.type!=="param")return;
          if(this.x)this.x.wasm_set_param(m.index,m.value);else this.pending.push(m);   // keep until the module is ready
        }.bind(this);
        WebAssembly.instantiate(o.wasmBytes,{}).then(function(r){
          var x=r.instance.exports;
          x.wasm_create(sampleRate,this.channels);
          this.max=x.wasm_max_frames();this.x=x;
          this.pending.forEach(function(m){x.wasm_set_param(m.index,m.value)});this.pending=[];
          this.port.postMessage({type:"ready",params:x.wasm_param_count()});
        }.bind(this)).catch(function(err){
          this.port.postMessage({type:"error",message:String(err&&err.message||err)});
        }.bind(this));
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
