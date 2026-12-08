// Prueba automática de la matriz de la guía. Requiere el servidor en marcha (bun run dev).
import { io } from "socket.io-client";

const BASE = process.env.SERVER_URL ?? "http://localhost:3000";
const suffix = Date.now();
let pass = 0, fail = 0;

function check(name, ok, extra = "") {
  ok ? pass++ : fail++;
  console.log(`${ok ? "OK   " : "FALLA"} ${name} ${extra}`);
}
async function api(method, path, { token, body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}
function connect(token) {
  return new Promise((resolve, reject) => {
    const s = io(BASE, { auth: { token }, reconnection: false });
    s.on("connect", () => resolve(s));
    s.on("connect_error", (e) => { s.close(); reject(e); });
  });
}
const send = (s, data) =>
  new Promise((r) => s.timeout(5000).emit("message:send", data, (e, res) => r(e ? { ok: false, error: "timeout" } : res)));
const waitMsg = (s, ms = 2000) =>
  new Promise((r) => { const t = setTimeout(() => r(null), ms); s.once("message:new", (m) => { clearTimeout(t); r(m); }); });

const pw = "Prueba12345";
const mk = (n) => ({ name: n, email: `${n.toLowerCase()}${suffix}@example.com`, password: pw });

// 1. Health, registro, login
let r = await api("GET", "/api/health");
check("health 200", r.status === 200 && r.json.status === "ok");
const reg = {};
for (const n of ["Junior", "Ana", "Carlos"]) {
  r = await api("POST", "/api/auth/register", { body: mk(n) });
  reg[n] = r.json;
  check(`registro ${n} 201`, r.status === 201 && r.json.token && r.json.user?.id && !("password" in r.json.user) && !JSON.stringify(r.json).includes("password"));
}
r = await api("POST", "/api/auth/register", { body: mk("Junior") });
check("correo duplicado 409", r.status === 409);
r = await api("POST", "/api/auth/register", { body: { ...mk("Corta"), password: "abc" } });
check("contraseña corta 400 con detalle", r.status === 400 && r.json.details?.[0]?.field === "password");
r = await api("POST", "/api/auth/login", { body: { email: mk("Junior").email, password: pw } });
check("login 200", r.status === 200 && r.json.token && !JSON.stringify(r.json).includes("password"));
const tJ = r.json.token;
const tA = reg.Ana.token, tC = reg.Carlos.token;
r = await api("POST", "/api/auth/login", { body: { email: mk("Junior").email, password: "mala12345" } });
check("login incorrecto 401", r.status === 401);
r = await api("POST", "/api/auth/register", { body: "{malformado" });
check("JSON inválido 400", r.status === 400);

// 2. Usuarios y token
r = await api("GET", "/api/users", { token: tJ });
check("users con token 200, sin el propio usuario", r.status === 200 && !r.json.users.some((u) => u.id === reg.Junior.user.id) && r.json.users.some((u) => u.id === reg.Ana.user.id));
r = await api("GET", "/api/users");
check("users sin token 401", r.status === 401);
r = await api("GET", "/api/users", { token: "falso" });
check("users token falso 401", r.status === 401);

// 3. Conversaciones
r = await api("POST", "/api/conversations", { token: tJ, body: { title: "Chat de laboratorio", memberIds: [reg.Ana.user.id] } });
check("crear conversación 201 con 2 miembros", r.status === 201 && r.json.conversation.members.length === 2);
const cid = r.json.conversation.id;
r = await api("POST", "/api/conversations", { token: tJ, body: { memberIds: [] } });
check("memberIds vacío 400", r.status === 400);
r = await api("POST", "/api/conversations", { token: tJ, body: { memberIds: [reg.Junior.user.id] } });
check("solo él mismo 400", r.status === 400);
r = await api("POST", "/api/conversations", { token: tJ, body: { memberIds: ["11111111-1111-4111-8111-111111111111"] } });
check("UUID inexistente 400", r.status === 400);
r = await api("GET", "/api/conversations", { token: tA });
check("Ana ve la conversación", r.json.conversations?.some((c) => c.id === cid));
r = await api("GET", "/api/conversations", { token: tC });
check("Carlos lista vacía", r.status === 200 && r.json.conversations.length === 0);

// 4. Mensajes REST
r = await api("POST", `/api/conversations/${cid}/messages`, { token: tJ, body: { content: "Hola Ana, mensaje de prueba" } });
check("enviar mensaje 201 con campos", r.status === 201 && r.json.message.sender?.name === "Junior" && r.json.message.createdAt && !("senderId" in r.json.message));
r = await api("POST", `/api/conversations/${cid}/messages`, { token: tJ, body: { content: "   " } });
check("mensaje vacío 400", r.status === 400);
r = await api("POST", `/api/conversations/${cid}/messages`, { token: tJ, body: { content: "x", senderId: reg.Ana.user.id } });
check("senderId del cliente se ignora", r.status === 201 && r.json.message.sender.name === "Junior");
r = await api("GET", `/api/conversations/${cid}/messages?limit=30`, { token: tA });
check("Ana lee historial", r.status === 200 && r.json.messages.length === 2);
r = await api("GET", `/api/conversations/${cid}/messages`, { token: tC });
check("Carlos GET mensajes 403", r.status === 403);
r = await api("POST", `/api/conversations/${cid}/messages`, { token: tC, body: { content: "intruso" } });
check("Carlos POST mensajes 403", r.status === 403);
r = await api("GET", `/api/conversations/abc/messages`, { token: tJ });
check("id inválido 400", r.status === 400);
r = await api("GET", `/api/conversations/${cid}/messages?limit=0`, { token: tJ });
check("limit=0 400", r.status === 400);

// 5. Paginación
for (let i = 1; i <= 5; i++) await api("POST", `/api/conversations/${cid}/messages`, { token: tJ, body: { content: `m${i}` } });
const seen = new Set(); let cursor = null, pages = 0, dup = false;
do {
  r = await api("GET", `/api/conversations/${cid}/messages?limit=2${cursor ? `&before=${cursor}` : ""}`, { token: tJ });
  for (const m of r.json.messages) { if (seen.has(m.id)) dup = true; seen.add(m.id); }
  cursor = r.json.nextCursor; pages++;
} while (cursor && pages < 20);
check("paginación recorre 7 mensajes sin repetir", seen.size === 7 && !dup, `(${pages} páginas)`);
r = await api("GET", `/api/conversations/${cid}/messages?before=11111111-1111-4111-8111-111111111111`, { token: tJ });
check("cursor ajeno 400", r.status === 400);

// 6. Socket.IO
let rejected = await connect(undefined).then(() => "conectó", (e) => e.message);
check("socket sin token rechazado", rejected === "Token requerido", `(${rejected})`);
rejected = await connect("falso").then(() => "conectó", (e) => e.message);
check("socket token falso rechazado", rejected === "Token inválido o expirado", `(${rejected})`);

const sJ = await connect(tJ), sA = await connect(tA), sC = await connect(tC);
let pA = waitMsg(sA), pJ = waitMsg(sJ);
let ack = await send(sJ, { conversationId: cid, content: "Hola por socket" });
let [gotA, gotJ] = [await pA, await pJ];
check("bidireccional J→A: receptor y emisor reciben", ack.ok && gotA?.content === "Hola por socket" && gotJ?.id === gotA?.id && gotA.sender.name === "Junior");
pJ = waitMsg(sJ); pA = waitMsg(sA);
ack = await send(sA, { conversationId: cid, content: "Respuesta de Ana" });
check("bidireccional A→J", ack.ok && (await pJ)?.content === "Respuesta de Ana");

// REST emite a sockets conectados
pA = waitMsg(sA);
await api("POST", `/api/conversations/${cid}/messages`, { token: tJ, body: { content: "Desde REST" } });
check("envío REST llega por socket", (await pA)?.content === "Desde REST");

// Usuario ajeno por socket
const pCnt = waitMsg(sA, 800);
ack = await send(sC, { conversationId: cid, content: "intruso socket" });
check("ajeno por socket rechazado", ack.ok === false && ack.error === "No perteneces a esta conversación");
check("ajeno: nadie recibe el evento", (await pCnt) === null);
ack = await send(sJ, { conversationId: cid, content: "   " });
check("vacío por socket rechazado", ack.ok === false && ack.error === "Mensaje inválido");
ack = await send(sJ, { conversationId: "no-uuid", content: "x" });
check("conversationId inválido por socket", ack.ok === false);
// Carlos no recibe mensajes ajenos
let leaked = false; sC.on("message:new", () => (leaked = true));
await send(sJ, { conversationId: cid, content: "privado" }); await new Promise((r) => setTimeout(r, 500));
check("Carlos no recibe eventos ajenos", !leaked);

// Desconexión de Ana y recuperación por historial
sA.close();
await send(sJ, { conversationId: cid, content: "Mensaje mientras Ana está desconectada" });
r = await api("GET", `/api/conversations/${cid}/messages?limit=100`, { token: tA });
check("mensaje durante desconexión aparece en historial", r.json.messages.some((m) => m.content === "Mensaje mientras Ana está desconectada"));
const before = r.json.messages.length;
[sJ, sC].forEach((s) => s.close());

console.log(`\nResultado: ${pass} OK, ${fail} fallos. Mensajes en la conversación: ${before}`);
console.log(`CONV_ID=${cid}`);
process.exit(fail ? 1 : 0);
