// Campaign planning uses integer grid cells. Red rows are quarantined permanently.
// Each deployment applies as one order, so a depot reached on the last turn is safe.
export const districts = [
  ["余压试车", ["...2...", ".1...1.", "..#.#..", ".......", "...H..."],3],
  ["避风港", [".2.....", "...#.1.", ".#.#...", ".1.#2..", "...H..."],2],
  ["焦化厂", ["...#...", ".1.#.2.", "...#...", ".#...#.", ".1.H.3."],3],
  ["铸件山", ["....1..", ".1.#...", "..#.#..", "1.....2", ".#...#.", "...H..."],3],
  ["断桥", [".1.#.3.", ".......", "##.#.##", "1..#..1", ".#.#.#.", "...H..."],4],
  ["钨砂码头", ["1.....2", "##.#.##", ".......", "..#.#..", ".3.#.1.", "...H..."],4],
  ["气轮车间", ["2..#...", ".#.#.3.", "...#.#.", ".#...#.", "...#..1", "1..H..."],4],
  ["末班干线", ["1..#..1", ".#...#.", "1..#..2", ".#...#.", "...#...", "2..H..3"],4],
];
export function create(index=0) {
  const [name,rows,first]=districts[index], cells=rows.join(''), width=rows[0].length;
  const sites = [...cells].flatMap((c,id)=>Number(c)?[{id,people:Number(c)*80}]:[]);
  return {name,index,cells,width,first,size:cells.length,sites,base:cells.indexOf('H'),
    order:[],rails:[cells.indexOf('H')],rescued:[],wave:1,boost:false,debt:false,spent:false,status:'plan'};
}
export const row=(s,id)=>Math.floor(id/s.width);
export const front=s=>s.wave-s.first;
export const budget=s=>s.debt?1:s.boost?5:3;
export const total=s=>s.sites.reduce((sum,site)=>sum+site.people,0);
export const safe=s=>s.sites.filter(site=>s.rescued.includes(site.id)).reduce((sum,site)=>sum+site.people,0);
export function neighbors(s,id) {
  return [id-1,id+1,id-s.width,id+s.width].filter(next=>next>=0&&next<s.size&&
    Math.abs(next%s.width-id%s.width)<=1);
}
export function possible(s,id) {
  return s.status==='plan' && Number.isInteger(id) && id>=0 && id<s.size &&
    s.cells[id]!=='#' && row(s,id)>=front(s) && s.order.length<budget(s) &&
    !s.rails.includes(id) && !s.order.includes(id) &&
    neighbors(s,id).some(n=>row(s,n)>=front(s) && (s.rails.includes(n)||s.order.includes(n)));
}
export function extend(s,id) {
  if(!possible(s,id))return false;
  s.order.push(id);return true;
}
export function boost(s){
  if(s.status!=='plan'||s.spent||s.order.length>3)return false;
  s.boost=!s.boost;return true;
}
export function commit(s){
  if(s.status!=='plan'||!s.order.length)return false;
  s.rails.push(...s.order);
  for(const site of s.sites)if(s.order.includes(site.id))s.rescued.push(site.id);
  s.order=[];
  if(s.rescued.length===s.sites.length)s.status='won';
  else if(s.sites.some(a=>!s.rescued.includes(a.id)&&row(s,a.id)<=front(s)))s.status='lost';
  s.debt=s.boost;
  if(s.boost)s.spent=true;
  s.boost=false;
  if(s.status==='plan'){
    s.wave++;
    if(![...s.cells].some((_,n)=>possible(s,n)))s.status='lost';
  }
  return true;
}
