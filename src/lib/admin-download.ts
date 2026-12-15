// Baixa um arquivo enviado pelo painel do ADM. O acesso é autenticado por cabeçalho,
// então o arquivo é buscado e entregue ao navegador sem expor o link publicamente.
const token = () => localStorage.getItem("adm") ?? sessionStorage.getItem("adm") ?? "";

export async function adminDownload(kind: string, id?: string, fallbackName = "arquivo"): Promise<string> {
  const qs = new URLSearchParams({ kind });
  if (id) qs.set("id", id);
  const r = await fetch(`/api/admin-download?${qs.toString()}`, { headers: { Authorization: `Bearer ${token()}` } });
  if (!r.ok) {
    const d = await r.json().catch(() => ({}));
    throw new Error(d.error || "Não foi possível baixar o arquivo");
  }
  const header = r.headers.get("X-File-Name");
  let name = fallbackName;
  if (header) {
    try {
      name = decodeURIComponent(header) || fallbackName;
    } catch {
      name = header || fallbackName;
    }
  }
  const blob = await r.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return name;
}
