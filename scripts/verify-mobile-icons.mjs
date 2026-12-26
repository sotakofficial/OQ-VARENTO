import { readFile } from "node:fs/promises";
const assets = [
  ["apps/mobile-user/assets/icon.png",1024,1024],
  ["apps/mobile-user/assets/icon-192.png",192,192],
  ["apps/mobile-user/assets/adaptive-icon.png",1024,1024],
  ["apps/mobile-user/assets/splash.png",512,512],
  ["apps/mobile-admin/assets/icon.png",1024,1024],
  ["apps/mobile-admin/assets/icon-192.png",192,192],
  ["apps/mobile-admin/assets/adaptive-icon.png",1024,1024],
  ["apps/mobile-admin/assets/splash.png",512,512]
];
const signature=Buffer.from([137,80,78,71,13,10,26,10]);
for(const [path,width,height] of assets){
  const bytes=await readFile(path);
  if(bytes.length<=6||!bytes.subarray(0,8).equals(signature))throw new Error("Invalid PNG signature or size: "+path);
  if(bytes.readUInt32BE(16)!==width||bytes.readUInt32BE(20)!==height)throw new Error("Unexpected PNG dimensions: "+path);
  console.log(path,width+"x"+height,bytes.length+" bytes");
}
