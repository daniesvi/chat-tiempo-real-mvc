export default function ConnectionBadge({ connected }) {
  return (
    <p role="status" className={`mb-3 inline-block rounded-full px-3 py-1 text-sm ${connected ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"}`}>
      {connected ? "Chat conectado" : "Chat desconectado"}
    </p>
  );
}
