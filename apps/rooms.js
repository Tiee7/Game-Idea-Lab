export function room({ id, tip, receive, open = () => {}, close = () => {} }) {
  const panel = document.createElement("details");
  panel.className = "partner";
  panel.innerHTML = `<summary>双人房间　<span aria-live="polite">未连接</span></summary>
 <p class="purpose"></p><section>
 <p>请在同一局域网打开本机的这款游戏，创建房间后把房号告诉同伴。</p>
 <div class="actions"><button class="chip invite">创建房间</button><button class="chip respond">加入房间</button></div>
 <label>房号<input class="incoming" maxlength="10" autocomplete="off" spellcheck="false"></label></section>
 <button class="chip disconnect" hidden>离开房间</button>`;
  const find = (q) => panel.querySelector(q);
  document.querySelector("main").append(panel);
  find(".purpose").textContent = tip;
  const host = find(".invite"),
    join = find(".respond"),
    code = find("input"),
    stop = find(".disconnect");
  let current,
    waiting = false,
    connected = false;
  function render(message) {
    find("summary span").textContent = message;
    panel.dataset.connected = String(connected);
    find("section").hidden = connected;
    host.disabled = join.disabled = code.readOnly = !!current || waiting;
    stop.hidden = !current;
  }
  async function request(mode, session, msg) {
    const response = await fetch("/room", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, mode, key: session?.code, ticket: session?.ticket, msg }),
      keepalive: mode === "exit",
      signal: mode === "exit" ? undefined : AbortSignal.timeout(6000),
    });
    if (!response.ok) throw Error("room");
    return response.json();
  }
  function exit(message = "已离开") {
    const was = connected;
    if (current) request("exit", current).catch(() => {});
    current = null;
    connected = false;
    code.value = "";
    render(message);
    if (was) close();
  }
  async function poll(session) {
    if (session !== current) return;
    try {
      const data = await request("poll", session);
      if (session !== current) return;
      if (data.connected && !connected) {
        connected = true;
        code.value = "";
        render(session.host ? "已连接 · 房主" : "已连接 · 同伴");
        open(session.host);
      }
      for (const msg of data.msgs) receive(msg);
      setTimeout(() => poll(session), connected ? 125 : 500);
    } catch {
      if (current === session) exit("房间中断，请重新连接");
    }
  }
  async function start(hosting) {
    if (current || waiting) return;
    waiting = true;
    render("正在连接…");
    try {
      const session = await request(hosting ? "host" : "join", { code: code.value.trim().toLowerCase() });
      current = { ...session, host: hosting, chain: Promise.resolve() };
      code.value = session.code;
      waiting = false;
      render(hosting ? "房号 " + session.code : "等待房主");
      poll(current);
    } catch {
      waiting = false;
      render("房号无效或已有人加入");
    }
  }
  host.onclick = () => start(true);
  join.onclick = () => start(false);
  stop.onclick = () => exit();
  panel.addEventListener("keydown", (e) => e.stopPropagation());
  window.addEventListener("pagehide", () => exit());
  render("未连接");
  return {
    get connected() {
      return connected;
    },
    get host() {
      return !!current?.host;
    },
    send(msg) {
      if (!connected || !current) return false;
      const session = current;
      session.chain = session.chain
        .then(() => session === current && request("put", session, msg))
        .catch(() => {
          if (session === current) exit("房间中断");
        });
      return true;
    },
  };
}
