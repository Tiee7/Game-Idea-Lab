import { room } from "./rooms.js";
// Manual signaling. Host candidates only, no network service or media capture.
export function createPeer({ id, tip, receive, open = () => {}, close = () => {}, iceServers = [] }) {
  if (document.querySelector('meta[name="lab-relay"]')) return room({ id, tip, receive, open, close });
  const box = document.createElement("details");
  box.className = "partner";
  box.innerHTML = `<summary>双人联机　<span aria-live="polite">未连接</span></summary>
 <p class="purpose"></p>
 <section>
 <p>请在同一局域网打开这款游戏。邀请码可能包含网络地址，只与信任的同伴交换。</p>
 <div class="actions"><button class="chip invite">生成邀请</button><button class="chip respond">接受邀请</button><button class="chip finish">确认回执</button></div>
 <label>收到的邀请或回执<textarea class="incoming" maxlength="32768" rows="2" autocomplete="off" spellcheck="false"></textarea></label>
 <label>发给同伴的代码<textarea class="outgoing" readonly rows="2" spellcheck="false"></textarea></label>
 <div class="actions"><button class="chip copy" disabled>复制代码</button></div></section>
 <button class="chip disconnect" hidden>断开连接</button>`;
  const find = (sel) => box.querySelector(sel);
  document.querySelector("main").append(box);
  find(".purpose").textContent = tip;
  const state = find("summary span"),
    incoming = find(".incoming"),
    outgoing = find(".outgoing");
  const copy = find(".copy"),
    invite = find(".invite"),
    answer = find(".respond"),
    finish = find(".finish"),
    stop = find(".disconnect");
  const status = (t) => (state.textContent = t);
  let pc,
    ch,
    host = false,
    connected = false,
    busy = false;
  const api = {
    get connected() {
      return connected;
    },
    get host() {
      return host;
    },
    send(data) {
      if (!connected || ch?.readyState !== "open" || ch.bufferedAmount > 65536) return false;
      const msg = JSON.stringify(data);
      if (msg.length > 4096) return false;
      try {
        ch.send(msg);
        return true;
      } catch {
        return false;
      }
    },
  };
  function controls() {
    invite.disabled = answer.disabled = busy || !!pc;
    finish.disabled = busy || !pc || !host || pc.remoteDescription !== null;
    stop.hidden = !pc;
    find("section").hidden = connected;
    copy.disabled = !outgoing.value;
    box.dataset.connected = String(connected);
  }
  function clear(msg) {
    const was = connected,
      p = pc;
    pc = null;
    ch = null;
    connected = false;
    busy = false;
    host = false;
    p?.close();
    incoming.value = outgoing.value = "";
    status(msg);
    controls();
    if (was) close();
  }
  function bind(dc) {
    if (ch || dc.label !== id) {
      dc.close();
      return;
    }
    ch = dc;
    dc.onopen = () => {
      if (ch !== dc) return;
      connected = true;
      incoming.value = outgoing.value = "";
      controls();
      status(host ? "已连接 · 发起方" : "已连接 · 加入方");
      open(host);
    };
    dc.onclose = () => {
      if (ch === dc) clear("已断开");
    };
    dc.onmessage = (e) => {
      if (ch !== dc || !connected || typeof e.data !== "string" || e.data.length > 4096) return;
      let msg;
      try {
        msg = JSON.parse(e.data);
      } catch {
        return;
      }
      if (msg && typeof msg === "object" && !Array.isArray(msg)) receive(msg);
    };
  }
  function read(type) {
    const prefix = "LAB-" + id + "-";
    const str = incoming.value.trim();
    if (!str.startsWith(prefix)) throw Error();
    const data = JSON.parse(atob(str.slice(prefix.length)));
    if (
      data.type !== type ||
      typeof data.sdp !== "string" ||
      !data.sdp.includes("m=application ") ||
      /m=(audio|video) /.test(data.sdp)
    )
      throw Error();
    return { type, sdp: data.sdp };
  }
  async function prepare(mode) {
    if (busy || connected) return;
    let p = pc;
    try {
      busy = true;
      controls();
      if (mode === "finish") {
        const ack = read("answer");
        await p.setRemoteDescription(ack);
        if (p === pc && !connected) status("正在连接…");
        return;
      }
      const remote = mode === "answer" ? read("offer") : null;
      host = !remote;
      pc = p = new RTCPeerConnection({ iceServers });
      controls();
      status("正在生成…");
      p.onconnectionstatechange = () => {
        if (p === pc && ["failed", "disconnected", "closed"].includes(p.connectionState))
          clear("连接中断，请重新邀请");
      };
      if (host) bind(p.createDataChannel(id));
      else {
        p.ondatachannel = (e) => {
          if (p === pc) bind(e.channel);
        };
        await p.setRemoteDescription(remote);
      }
      await p.setLocalDescription(host ? await p.createOffer() : await p.createAnswer());
      if (p.iceGatheringState !== "complete")
        await new Promise((resolve) => {
          const timer = setTimeout(resolve, 4500);
          p.onicegatheringstatechange = () => {
            if (p.iceGatheringState === "complete") {
              clearTimeout(timer);
              resolve();
            }
          };
        });
      if (pc !== p || connected) return;
      if (!p.localDescription.sdp.includes("a=candidate:")) {
        clear("浏览器无法直连，请使用本地房间服务");
        return;
      }
      outgoing.value = "LAB-" + id + "-" + btoa(JSON.stringify(p.localDescription));
      incoming.value = "";
      status(host ? "请发送邀请，再粘贴回执" : "请把回执发给邀请方");
    } catch {
      if (pc === p) {
        if (mode === "finish" && pc && !pc.remoteDescription) status("回执不匹配，请重新粘贴");
        else clear("代码或网络不可用，请重新邀请");
      }
    } finally {
      if (p === pc) {
        busy = false;
        controls();
      }
    }
  }
  invite.onclick = () => prepare("offer");
  answer.onclick = () => prepare("answer");
  finish.onclick = () => prepare("finish");
  stop.onclick = () => clear("已断开");
  copy.onclick = async () => {
    outgoing.select();
    try {
      await navigator.clipboard.writeText(outgoing.value);
      status("代码已复制");
    } catch {
      status("已选中，请手动复制");
    }
  };
  box.addEventListener("keydown", (e) => e.stopPropagation());
  window.addEventListener("pagehide", () => clear("未连接"));
  controls();
  if (!window.RTCPeerConnection) {
    invite.disabled = answer.disabled = true;
    status("浏览器不支持联机");
  }
  return api;
}
