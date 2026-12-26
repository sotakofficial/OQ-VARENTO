import { readFile } from "node:fs/promises";
import { inflateSync } from "node:zlib";
const assets=[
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
function crc32(buffer){let crc=0xffffffff;for(const byte of buffer){crc^=byte;for(let bit=0;bit<8;bit++)crc=(crc>>>1)^(0xedb88320&-(crc&1));}return(crc^0xffffffff)>>>0;}
for(const [path,width,height] of assets){
 const bytes=await readFile(path);
 if(bytes.length<=6||!bytes.subarray(0,8).equals(signature))throw new Error("Invalid PNG signature or size: "+path);
 if(bytes.readUInt32BE(16)!==width||bytes.readUInt32BE(20)!==height)throw new Error("Unexpected PNG dimensions: "+path);
 let offset=8,hasIdat=false,hasIend=false,bitDepth=0,colorType=0; const idat=[];
 while(offset+12<=bytes.length){
  const length=bytes.readUInt32BE(offset),type=bytes.subarray(offset+4,offset+8),end=offset+12+length;
  if(end>bytes.length)throw new Error("Truncated PNG chunk: "+path);
  const expected=bytes.readUInt32BE(offset+8+length),actual=crc32(bytes.subarray(offset+4,offset+8+length));
  if(expected!==actual)throw new Error("PNG CRC mismatch: "+path);
  const typeName=type.toString("ascii");
  if(typeName==="IHDR"){bitDepth=bytes[offset+16];colorType=bytes[offset+17];}
  if(typeName==="IDAT"&&length>0){hasIdat=true;idat.push(bytes.subarray(offset+8,offset+8+length));}
  if(type.toString("ascii")==="IEND"){hasIend=true;break;}
  offset=end;
 }
 if(!hasIdat||!hasIend)throw new Error("PNG data or end chunk missing: "+path);
 const channels=({0:1,2:3,3:1,4:2,6:4})[colorType];
 if(!channels||![1,2,4,8,16].includes(bitDepth))throw new Error("Unsupported PNG pixel format: "+path);
 const rowBytes=Math.ceil(width*channels*bitDepth/8);
 const decoded=inflateSync(Buffer.concat(idat));
 if(decoded.length!==(rowBytes+1)*height)throw new Error("PNG pixel stream length mismatch: "+path);
 for(let y=0;y<height;y++)if(decoded[y*(rowBytes+1)]>4)throw new Error("Invalid PNG row filter: "+path);
 console.log(path,width+"x"+height,bytes.length+" bytes");
}
