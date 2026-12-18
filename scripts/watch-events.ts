import { watch } from "chokidar";
import { dirname, resolve } from "node:path";
import { syncEvents } from "./sync-events.ts";
import type { Plugin } from "vite";

export function watchEvents(): Plugin {
  return {
    name:"yess-workbook-sync",
    configureServer(server) {
      const file=resolve(process.env.EVENTS_WORKBOOK_PATH || "data/Program_Events.xlsx");
      const overrides=resolve("src/data/schedule-overrides.json");
      const adjustments=resolve("src/data/schedule-adjustments.json");
      const times=resolve(dirname(file),"Schedule_Times.xlsx");
      const watched=new Set([file,overrides,adjustments,times]);
      const watcher=watch([dirname(file),overrides,adjustments],{ignoreInitial:true,atomic:true,awaitWriteFinish:{stabilityThreshold:350,pollInterval:100}});
      let timer: ReturnType<typeof setTimeout> | undefined, running=false, pending=false;
      const run=async () => {
        if(running) { pending=true; return; }
        running=true;
        do {
          pending=false;
          try {
            const {events}=await syncEvents(file);
            console.log(`[events] Synced ${events.length} events.`);
            server.ws.send({type:"full-reload"});
          } catch(error) { console.error("[events] Sync failed. Previous data retained.",error); }
        } while(pending);
        running=false;
      };
      watcher.on("all",(event,path)=>{
        if (!["add","change","unlink"].includes(event) || !watched.has(resolve(path))) return;
        if(timer) clearTimeout(timer);
        timer=setTimeout(()=>{void run();},250);
      });
      watcher.on("error",error=>console.error("[events] Workbook watcher:",error));
      server.httpServer?.once("close",()=>{if(timer) clearTimeout(timer);void watcher.close();});
    }
  };
}
