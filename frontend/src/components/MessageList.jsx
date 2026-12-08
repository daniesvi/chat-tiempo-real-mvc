export default function MessageList({ messages, userId, loading }) {
  return (
    <>
      {loading && <p className="text-sm text-slate-600" role="status">Cargando historial…</p>}
      {!loading && messages.length === 0 && <p className="my-3 text-sm text-slate-600">Todavía no hay mensajes.</p>}
      <ol className="my-3 flex max-h-96 flex-col gap-2 overflow-y-auto" aria-label="Historial de mensajes">
        {messages.map(message => (
          <li key={message.id} className={`max-w-[85%] break-words rounded-xl p-3 ${(message.sender?.id ?? message.senderId) === userId ? "self-end bg-indigo-100" : "self-start bg-slate-100"}`}>
            <strong className="text-sm">{message.sender?.name || "Usuario"}</strong>
            <p>{message.content}</p>
          </li>
        ))}
      </ol>
    </>
  );
}
