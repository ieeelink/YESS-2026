import { resolve } from "node:path";
import sharp from "sharp";
import type { Plugin } from "vite";
import { eventPosters } from "../src/event-data";

type Variant = { width:number; file:string };
type PosterAsset = { width:number; height:number; blur:string; variants:Variant[] };

// Generate responsive copies of the existing posters for both Vite and production builds.
export function posterAssets(): Plugin {
  const missing:string[]=[], assets:Record<string,PosterAsset>={};
  const variants=new Map<string,{source:string;width:number}>();
  const cache=new Map<string,Promise<Buffer>>();
  let building=false;
  const image=(file:string)=>{
    let result=cache.get(file);
    if (!result) {
      const variant=variants.get(file)!;
      result=sharp(variant.source).resize({width:variant.width,withoutEnlargement:true}).webp({quality:82}).toBuffer();
      cache.set(file,result);
    }
    return result;
  };
  return {
    name:"event-poster-assets",
    async config(_config,env) {
      building=env.command==="build";
      for (const poster of eventPosters) {
        const source=resolve("public/events",poster.file);
        try {
          if (!/^[a-z0-9-]+$/i.test(poster.id)) throw new Error("Invalid poster ID");
          const meta=await sharp(source).metadata();
          if (!meta.width || !meta.height) throw new Error("Missing image dimensions");
          const blur=await sharp(source).resize({width:24,height:24,fit:"inside"}).blur(1).webp({quality:35}).toBuffer();
          const sizes=[480,800,1200].filter(width=>width<meta.width!);
          const list=sizes.map(width=>({width,file:`./optimized/${poster.id}-${width}.webp`}));
          for (const v of list) variants.set(v.file,{source,width:v.width});
          assets[poster.id]={width:meta.width,height:meta.height,blur:`data:image/webp;base64,${blur.toString("base64")}`,variants:list};
        } catch { missing.push(poster.file); }
      }
      return {define:{__MISSING_EVENT_POSTERS__:JSON.stringify(missing),__EVENT_POSTER_ASSETS__:JSON.stringify(assets)}};
    },
    buildStart() { for (const file of missing) this.warn(`Event poster missing or unreadable, skipping: ${file}`); },
    async generateBundle() {
      if (!building) return;
      for (const file of variants.keys()) {
        this.emitFile({type:"asset",fileName:"events/"+file.slice(2),source:await image(file)});
      }
    },
    configureServer(server) {
      server.middlewares.use((req,res,next)=>{
        const path=new URL(req.url ?? "/","http://localhost").pathname;
        const file="./"+path.replace(/^\/events\//,"");
        if (!path.startsWith("/events/optimized/") || !variants.has(file)) {next();return;}
        void image(file).then(buffer=>{
          res.setHeader("Content-Type","image/webp");
          res.setHeader("Cache-Control","public, max-age=3600");
          res.end(buffer);
        }).catch(next);
      });
    },
  };
}
