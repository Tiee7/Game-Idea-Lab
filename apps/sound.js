import "./game-guide.js";
// Short, event-driven Web Audio effects. No stream, microphone or sample download.
let ctx, master, noise, muted = false;
const key = "game-idea-lab.muted";
try { muted = localStorage.getItem(key) === "1"; } catch {}
const speakers = document.createElement("button");
speakers.type = "button";
speakers.id = "soundToggle";
document.querySelector(".nav")?.append(speakers);
document.body.classList.add("playroom");
function icon() {
  speakers.title = muted ? "开启音效" : "关闭音效";
  speakers.setAttribute("aria-label", "游戏音效");
  speakers.setAttribute("aria-pressed", String(!muted));
  speakers.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3Z" fill="currentColor"/><path d="' +
    (muted ? "M16 9l6 6m0-6-6 6" : "M16 8q4 4 0 8M19 5q7 7 0 14") +
    '" stroke="currentColor" fill="none" stroke-width="1.75" stroke-linecap="round"/></svg>';
}
function enable() {
  if (muted || !window.AudioContext) return;
  if (!ctx) {
    try { ctx = new AudioContext(); } catch { return; }
    master = ctx.createGain();
    master.gain.value = 0.34;
    master.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i=0; i<data.length; i++) data[i] = Math.random()*2-1;
  }
  if (ctx.state === "suspended") ctx.resume().catch(()=>{});
}
icon();
addEventListener("pointerdown", enable, {capture:true,passive:true});
addEventListener("keydown",enable,true);
speakers.onclick = () => {
  muted = !muted;
  enable();
  if (ctx) master.gain.setTargetAtTime(muted ? 0 : 0.34, ctx.currentTime, 0.01);
  try { localStorage.setItem(key, muted ? "1" : "0"); } catch {}
  icon();
  sound("select");
};
function voice(freq,end,decay,level,delay=0,air=false) {
  const start=ctx.currentTime+delay, source=air ? ctx.createBufferSource() : ctx.createOscillator();
  const volume=ctx.createGain();
  let pitch;
  if (air) {
    source.buffer=noise;
    const filter=ctx.createBiquadFilter();
    filter.type="bandpass"; filter.Q.value=0.85;
    pitch=filter.frequency;
    source.connect(filter).connect(volume);
  } else {
    pitch=source.frequency;
    source.connect(volume);
  }
  pitch.setValueAtTime(freq,start);
  pitch.exponentialRampToValueAtTime(end,start+decay*0.78);
  volume.gain.setValueAtTime(0,start);
  volume.gain.linearRampToValueAtTime(level,start+0.004);
  volume.gain.exponentialRampToValueAtTime(0.0001,start+decay);
  volume.connect(master);
  source.start(start);
  source.stop(start+decay+0.01);
}
export function sound(event) {
  if (!ctx || muted || document.hidden) return;
  const air=(freq,end,decay,level,delay)=>voice(freq,end,decay,level,delay,true);
  switch (event) {
    case "shot":
      air(3900,300,.28,1.12); voice(174,34,.29,.84);
      air(720,160,.47,.47,.032); air(6900,3100,.072,.31,.066); break;
    case "reload":
      air(1940,600,.2,.65); air(860,2900,.29,.5,.52);
      air(5200,1500,.105,.54,.86); voice(230,76,.084,.5,.88); break;
    case "lock": voice(789,904,.12,.18); break;
    case "cast": air(920,4900,.16,.11); voice(340,74,.115,.102); break;
    case "slash": air(4500,270,.36,.75); air(550,2800,.125,.29); break;
    case "parry":
      air(2900,740,.31,.76); voice(912,901,.66,.31); voice(2020,2035,.48,.13);
      voice(175,55,.24,.51); break;
    case "dodge": air(1300,220,.42,.45); break;
    case "hurt": air(2050,115,.45,.76); voice(137,37,.35,.55); break;
    case "hit": voice(1300,428,.09,.28);air(7000,3700,.13,.55);break;
    case "kill": air(910,80,.66,.75);voice(126,31,.44,.6);air(5800,920,.32,.32,.08);break;
    case "rune": case "win":
      voice(625,630,.61,.21);voice(1270,1250,.56,.102);air(330,2700,.66,.14);break;
    case "loss": voice(108,28,1.1,.42);air(380,74,.85,.55); break;
    default: voice(530,380,.095,.115);
  }
}

// Synthesized percussion for the rhythm game. It uses the arcade's single mute switch.
export function drum(beat, variation) {
  if (!ctx || muted || document.hidden) return;
  const pulse = beat % 8;
  if (pulse === 0 || pulse === 4 || (variation > 2 && pulse === 7)) {
    voice(163, 46, 0.28, 0.82);
    voice(740, 60, 0.044, 0.24);
  }
  if (pulse === 2 || pulse === 6) {
    voice(244, 116, 0.16, 0.38);
    voice(2200, 980, 0.19, 0.8, 0, true);
  }
  voice(8600, 4630, pulse === 3 ? 0.155 : 0.051, beat%2 ? 0.41 : 0.2, 0, true);
}
