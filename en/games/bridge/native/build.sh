#!/bin/sh
# 重新編譯解牌核心（平常不用跑，成品 ../core.js 已存進版本庫）：pip install ziglang
cd "$(dirname "$0")" && python3 -m ziglang cc -target wasm32-freestanding -mcpu=generic+bulk_memory -O3 -nostdlib -Wl,--no-entry -Wl,--export=in_ptr -Wl,--export=begin -Wl,--export=solve -Wl,--export=sims -Wl,--export=reseed -Wl,-s -o /tmp/dd.wasm dd.c && node -e "const b=require('fs').readFileSync('/tmp/dd.wasm');require('fs').writeFileSync('../core.js','// native/dd.c 編譯出來的 WebAssembly（請勿手改，跑 native/build.sh 產生）\nexport default \''+b.toString('base64')+'\';\n');console.log(b.length)"
