// Distances are absolute on the road, so looking back, taking a junction and
// loading a drive all give the same subjects at the same bends.
import {area, LENGTH, sectorAt, wrap} from "./road.js";

export const sights = {
  ferris:      ["Sunset Wheel", "観覧車", 20, -17, 335, "The last gondola catches the evening light above the bay."],
  castle:      ["Heron Keep", "白鷺城", 19, -22, 484, "The old castle still looks out over the cedar road."],
  observatory: ["Cloud Observatory", "天文台", 18, -21, 374, "Up here, the night shift begins at sunset."],
  arcade:      ["Satellite Arcade", "ゲームセンター", 13, -12, 352, "The coin changers take only hundred-yen pieces."],
  harbor:      ["Pier No. 7", "第七埠頭", 24, -25, 320, "The last freight boat leaves on the ebb tide."],
  waterwheel:  ["Willow Mill", "水車小屋", 14, -17, 458, "Even on still days, the mill wheel keeps turning."],
  pagoda:      ["Five Roofs", "五重塔", 13, -17, 374, "Bells carry all the way down to the mountain road."],
  ropeway:     ["Summit Line", "ロープウェイ", 18, -20, 361, "The first car carries the morning papers up the ridge."],
  fuel:        ["Last Chance Oil", "給油所", 16, -15, 381, "A tin awning and a cold drink in the shade."],
};
const byArea={
  bay:"ferris",bridge:"ferris",cape:"harbor",grove:"castle",garden:"castle",pass:"observatory",
  ridge:"observatory",town:"arcade",city:"arcade",port:"harbor",field:"waterwheel",
  village:"pagoda",alpine:"ropeway",dunes:"fuel",coast:"harbor",lake:"waterwheel",island:"ferris"
};

export function sightAt(s,index){
  const region=area(s,index);
  const key=byArea[region.name];
  const [name,local,width,offset,mark,note]=sights[key];
  // Each sector at index 1 modulo 5 (Cedar Heights, the plain and Tideway) starts with a tunnel.
  const d=index*LENGTH+(wrap(index,5)===1?Math.max(mark,468):mark);
  return {key,name,local,width,offset,d,index,region,note,
    pier:["ferris","harbor"].includes(key)||region.name==="lake"};
}
export function nextSight(s){
  const i=sectorAt(s.distance);
  const here=sightAt(s,i);
  return here.d>=s.distance?here:sightAt(s,i+1);
}
export function subjects(s){
  // The first 120 metres behind the starting point still belong to the bay.
  const k=Math.floor(s.distance/LENGTH);
  return [sightAt(s,k),sightAt(s,k+1)].filter(p=>p.d>s.distance-30);
}
export function rememberSight(book,subject,s,photo=false){
  const key=subject.key;
  if(!sights[key])return false;
  const stamp=book[key];
  if(stamp && (!photo || stamp.photo))return false;
  book[key]={place:subject.region.en,season:s.season,hour:wrap(s.hour,24),photo};
  return true;
}
