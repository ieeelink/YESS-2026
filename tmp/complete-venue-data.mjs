import { readFileSync, writeFileSync } from 'node:fs';
const path = 'src/data/venues/';
const read = name => JSON.parse(readFileSync(path + name + '.json', 'utf8'));
const save = (name, value) => writeFileSync(path + name + '.json', JSON.stringify(value, null, 2) + '\n');
const nodes = read('nodes');
const edges = read('edges');
const buildings = read('buildings');
const floors = read('floors');
const addNode = node => { if (!nodes.some(item => item.id === node.id)) nodes.push(node); };
const addEdge = (from, to, type = 'corridor', approximate = false) => { if (!edges.some(item => item.from === from && item.to === to)) edges.push({ from, to, type, bidirectional: true, ...(approximate ? { approximate: true } : {}) }); };
// Align outdoor graph anchors with the supplied source map's 1339 x 1448 page.
const pos = {
  'campus-main-gate':[532,1241], 'campus-main-road-gate':[532,1214], 'campus-main-road-west':[492,1068],
  'campus-main-road-north':[393,782], 'campus-road-center':[554,586], 'campus-main-road-east':[771,621],
  'campus-road-botanical':[866,477], 'campus-road-south-east':[843,1000], 'campus-road-south-west':[332,1076],
  'campus-parking':[560,1064], 'campus-botanical-garden':[800,286], 'campus-j-block-chapel':[730,257],
  'campus-management-office':[635,278], 'campus-rain-water-harvesting':[636,795], 'campus-security-cabin-main':[513,1204],
  'campus-security-cabin-north':[644,147], 'campus-power-house':[185,697], 'campus-mother-mary-grotto':[566,1266],
  'campus-mar-ivanios-ground':[1050,845], 'campus-oat':[566,520],
  'A-campus-entry':[490,360], 'B-campus-entry':[570,525], 'C-campus-entry':[300,614], 'F-campus-entry':[870,470], 'G-campus-entry':[300,1090]
};
for (const [id, [x,y]] of Object.entries(pos)) { const n=nodes.find(item=>item.id===id); if(n){n.x=x;n.y=y;} }

const extraNodes = [
  ['D-07','D','D-ground','Electrical Workshop',['D07']],
  ['E-11','E','E-ground','Electrical Machines Lab',['E11']],
  ['H-101','H','H-ground','Heat Engines Lab',['H101']],
  ['H-102','H','H-ground','Fluid Mechanics and Machines Lab',['H102']],
  ['H-103','H','H-ground','H-103',[]], ['H-104','H','H-ground','H-104',[]], ['H-105','H','H-ground','H-105',[]],
  ['H-002','H','H-basement','CNC Lab',['CNC']], ['H-003','H','H-basement','H-003',[]],
  ['K-02','K','K-ground','K-02',['K02']]
];
for (const [id,b,f,label,aliases] of extraNodes) {
  const x = id.startsWith('D')?850:id.startsWith('E')?770:id.startsWith('H')?450:320;
  const y = id.startsWith('D')?450:id.startsWith('E')?450:id.startsWith('H')?300:400;
  addNode({id,type:'room',buildingId:b,floorId:f,x,y,label,aliases});
}
const anchors = [
  ['D-campus-entry','D',null,435,960,'D Block campus entry'], ['D-ground-exit','D','D-ground',3210,1608,'D Block ground exit'],
  ['E-campus-entry','E',null,350,915,'E Block campus entry'], ['E-ground-exit','E','E-ground',3210,845,'E Block ground exit'],
  ['H-campus-entry','H',null,230,855,'H Block campus entry'], ['H-ground-exit','H','H-ground',1007,1306,'H Block ground exit'],
  ['K-campus-entry','K',null,128,680,'K Block campus entry'], ['K-ground-exit','K','K-ground',3115,1430,'K Block ground exit'],
  ['campus-road-H-G','',null,292,1010,'H to G passage junction'], ['campus-road-G-D','',null,360,1000,'G to D road junction'],
  ['campus-road-D-C','',null,395,810,'North-west road junction'], ['campus-road-K-C','',null,220,640,'K to C road junction'],
  ['campus-C-H-passage','',null,270,730,'C to H Block passage'],
  ['campus-road-C-B','',null,420,575,'C to B road junction'], ['campus-road-B-F','',null,760,510,'B to F road junction'],
  ['campus-road-F-ground','',null,1020,750,'F to ground road junction'], ['campus-road-ground-gate','',null,640,1070,'Ground loop road junction']
];
for (const [id,b,f,x,y,label] of anchors) addNode({id,type:id.includes('exit')?'exit':id.includes('entry')?'entrance':'road',buildingId:b||null,floorId:f,x,y,label,aliases:[],approximate:true});
const roomsBy = {D:['D-07'],E:['E-11'],H:['H-101','H-102','H-103','H-104','H-105','H-002','H-003'],K:['K-02']};
for (const [building, roomIds] of Object.entries(roomsBy)) {
  const floor = roomIds[0].startsWith('D')?'D-ground':roomIds[0].startsWith('E')?'E-ground':roomIds[0].startsWith('K')?'K-ground':'H-ground';
  const exit = `${building}-ground-exit`;
  const stair = `${building}-ground-stairs`;
  if (!nodes.some(n=>n.id===stair)) addNode({id:stair,type:'stair',buildingId:building,floorId:floor,x:1200,y:500,label:`${building} Block ground stairs`,aliases:['stairs']});
  for (const id of roomIds) addEdge(id,stair,'corridor',true);
  addEdge(stair,exit,'corridor',true);
  addEdge(exit,`${building}-campus-entry`,'passage',true);
}
const stairPositions={'D-ground-stairs':[3150,1885],'E-ground-stairs':[3150,1122],'H-ground-stairs':[800,1414],'K-ground-stairs':[3149,1470]};
for(const [id,[x,y]] of Object.entries(stairPositions)){const n=nodes.find(item=>item.id===id);if(n){n.x=x;n.y=y;}}
const hBasementStair=nodes.find(n=>n.id==='H-basement-stairs');
if(!hBasementStair)addNode({id:'H-basement-stairs',type:'stair',buildingId:'H',floorId:'H-basement',x:1941,y:1422,label:'H Block basement stairs',aliases:['stairs']});
edges.splice(0,edges.length,...edges.filter(e=>!(['H-002','H-003'].includes(e.from)&&e.to==='H-ground-stairs')));
addEdge('H-002','H-basement-stairs','corridor',true); addEdge('H-003','H-basement-stairs','corridor',true); addEdge('H-basement-stairs','H-ground-stairs','stair',true);
for(const e of edges) if(['D-07','E-11','H-101','H-102','H-103','H-104','H-105','H-002','H-003','K-02'].includes(e.from)||['D-ground-exit','E-ground-exit','H-ground-exit','K-ground-exit'].includes(e.to)) e.approximate=true;
// Source-labeled H-to-G passage; other campus road links attach at drawn access roads.
addEdge('H-campus-entry','campus-road-H-G','passage',true); addEdge('campus-road-H-G','G-campus-entry','passage',true);
// The C-to-H passage is labeled on the supplied floor plan; its campus attachment is approximate.
addEdge('C-campus-entry','campus-C-H-passage','passage',true); addEdge('campus-C-H-passage','H-campus-entry','passage',true);
// The covered B-to-A link is drawn on the supplied floor plans; map anchors keep its outdoor leg on the true campus drawing.
addNode({id:'campus-B-A-passage-b',type:'road',buildingId:null,floorId:null,x:570,y:470,label:'B Block to A Block covered passage',aliases:[],approximate:true});
addNode({id:'campus-B-A-passage-a',type:'road',buildingId:null,floorId:null,x:500,y:420,label:'A Block covered passage entry',aliases:[],approximate:true});
edges.splice(0,edges.length,...edges.filter(e=>!(e.from==='B-second-passage'&&e.to==='A2-stair-lobby')));
addEdge('B-second-passage','campus-B-A-passage-b','passage',true); addEdge('campus-B-A-passage-b','campus-B-A-passage-a','passage',false); addEdge('campus-B-A-passage-a','A2-stair-lobby','passage',true);
const roads = [
 ['campus-main-gate','campus-main-road-gate'],['campus-main-road-gate','campus-road-ground-gate'],['campus-road-ground-gate','campus-main-road-west'],
 ['campus-main-road-west','campus-road-G-D'],['campus-road-G-D','campus-road-D-C'],['campus-road-D-C','campus-main-road-north'],
 ['campus-main-road-north','campus-road-K-C'],['campus-road-K-C','campus-road-C-B'],['campus-road-C-B','campus-road-center'],
 ['campus-road-center','campus-road-B-F'],['campus-road-B-F','campus-road-botanical'],['campus-road-botanical','campus-road-F-ground'],
 ['campus-road-F-ground','campus-road-south-east'],['campus-road-south-east','campus-road-ground-gate'],['campus-road-ground-gate','campus-road-south-west'],
 ['campus-road-south-west','campus-main-road-west'],
 ['A-campus-entry','campus-main-road-north'],['B-campus-entry','campus-road-center'],['C-campus-entry','campus-road-C-B'],
 ['F-campus-entry','campus-road-botanical'],['G-campus-entry','campus-road-south-west'],['D-campus-entry','campus-road-D-C'],
 ['E-campus-entry','campus-road-G-D'],['K-campus-entry','campus-road-K-C'],
 ['campus-botanical-garden','campus-road-botanical'],['campus-j-block-chapel','campus-road-botanical'],
 ['campus-management-office','campus-main-road-north'],['campus-parking','campus-road-ground-gate'],['campus-rain-water-harvesting','campus-road-south-east'],
 ['campus-security-cabin-main','campus-main-road-gate'],['campus-security-cabin-north','campus-main-road-north'],
 ['campus-power-house','campus-main-road-west'],['campus-mother-mary-grotto','campus-main-road-gate'],['campus-mar-ivanios-ground','campus-road-F-ground'],
 ['campus-oat','B-campus-entry']
];
for (const [a,b] of roads) addEdge(a,b,a.startsWith('campus-')&&b.startsWith('campus-')?'road':'passage',true);
for (const edge of edges) if(edge.from==='campus-road-H-G'&&edge.to==='G-campus-entry') delete edge.approximate;
// Buildings without a floor plan node are still represented by their mapped entrance.
for (const b of buildings) {
  const campusEntry=`${b.id}-campus-entry`;
  if(nodes.some(n=>n.id===campusEntry)) { b.entryNodeIds=[campusEntry]; b.exitNodeIds=[`${b.id}-ground-exit`]; }
}
for (const [id,name,code] of [['D','Engineering Workshop','D'],['E','Electrical Engineering','E']]) { const b=buildings.find(x=>x.id===id); if(b){b.name=name;b.shortCode=code;} }
for (const floor of [
  {id:'H-ground',buildingId:'H',label:'Ground Floor',order:0,svgFile:null},
  {id:'H-basement',buildingId:'H',label:'Basement',order:-1,svgFile:null},
  {id:'K-ground',buildingId:'K',label:'Ground Floor',order:0,svgFile:null}
]) { if(!floors.some(f=>f.id===floor.id))floors.push(floor); }
save('nodes',nodes); save('edges',edges); save('buildings',buildings); save('floors',floors);
const rooms = nodes.filter(n=>n.type==='room');
const venues = rooms.map(n=>({venueId:n.id,displayName:n.label,nodeId:n.id,buildingId:n.buildingId,floorId:n.floorId,aliases:[...n.aliases]}));
for (const id of ['F-registration','F-100-entrance','C-library','campus-oat','campus-main-gate']) {
  const n=nodes.find(x=>x.id===id); venues.push({venueId:id,displayName:n.label,nodeId:id,buildingId:n.buildingId??'campus',floorId:n.floorId??'campus',aliases:[...n.aliases]});
}
save('venues',venues);
const picks=read('quick-picks');
picks[0].label='MBCET Main Gate'; picks[1].label='Registration Desk (F Block)'; picks[2].label='Main Auditorium entrance (F-100)'; picks[3].label='Canteen (F-001)'; picks[4].label='Library (C Block)'; picks[5].label='Basketball court / OAT'; save('quick-picks',picks);
console.log(`Created ${venues.length} destination records and ${nodes.length} graph nodes.`);
