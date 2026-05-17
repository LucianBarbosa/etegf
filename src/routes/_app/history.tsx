import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_app/history")({
  component: History,
});

type Movement = {
  id: string;
  plate: string;
  model: string | null;
  color: string | null;
  estimated_spot: string | null;
  status: string;
  entry_time: string;
  exit_time: string | null;
};

function History() {
  const [items, setItems] = useState<Movement[]>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const { data } = await supabase
      .from("movements")
      .select("*")
      .order("entry_time", { ascending: false })
      .limit(500);
    setItems((data ?? []) as Movement[]);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return items;
    return items.filter((m) =>
      m.plate.toLowerCase().includes(t) || (m.model ?? "").toLowerCase().includes(t)
    );
  }, [items, q]);

  const markExit = async (id: string) => {
    await supabase.from("movements").update({ status: "exited", exit_time: new Date().toISOString() }).eq("id", id);
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold">Histórico</h1>
        <p className="text-muted-foreground text-sm">Todos os registros do pátio</p>
      </div>

      <div className="relative">
        <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar por placa ou modelo..."
          className="pl-10 h-11"
        />
      </div>

      <div className="bg-card border rounded-2xl shadow-[var(--shadow-card)] overflow-hidden">
        {/* Desktop table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left">
              <tr>
                <th className="px-4 py-3 font-medium">Placa</th>
                <th className="px-4 py-3 font-medium">Modelo</th>
                <th className="px-4 py-3 font-medium">Cor</th>
                <th className="px-4 py-3 font-medium">Vaga</th>
                <th className="px-4 py-3 font-medium">Entrada</th>
                <th className="px-4 py-3 font-medium">Saída</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">Carregando...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">Nenhum registro</td></tr>
              ) : filtered.map((m) => (
                <tr key={m.id} className="border-t hover:bg-muted/30">
                  <td className="px-4 py-3 font-mono font-semibold">{m.plate}</td>
                  <td className="px-4 py-3">{m.model || "—"}</td>
                  <td className="px-4 py-3">{m.color || "—"}</td>
                  <td className="px-4 py-3 max-w-xs truncate">{m.estimated_spot || "—"}</td>
                  <td className="px-4 py-3 text-muted-foreground">{format(new Date(m.entry_time), "dd/MM HH:mm")}</td>
                  <td className="px-4 py-3 text-muted-foreground">{m.exit_time ? format(new Date(m.exit_time), "dd/MM HH:mm") : "—"}</td>
                  <td className="px-4 py-3">
                    {m.status === "in_yard" ? (
                      <span className="text-xs px-2 py-1 rounded-full bg-success/15 text-success font-medium">No pátio</span>
                    ) : (
                      <span className="text-xs px-2 py-1 rounded-full bg-muted text-muted-foreground">Saiu</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {m.status === "in_yard" && (
                      <Button size="sm" variant="outline" onClick={() => markExit(m.id)}>Saída</Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile cards */}
        <ul className="md:hidden divide-y">
          {loading ? (
            <li className="p-6 text-center text-muted-foreground text-sm">Carregando...</li>
          ) : filtered.length === 0 ? (
            <li className="p-6 text-center text-muted-foreground text-sm">Nenhum registro</li>
          ) : filtered.map((m) => (
            <li key={m.id} className="p-4 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold">{m.plate}</span>
                  {m.status === "in_yard" ? (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-success/15 text-success font-medium">No pátio</span>
                  ) : (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground">Saiu</span>
                  )}
                </div>
                <div className="text-sm truncate">{m.model || "—"} · {m.color || "—"}</div>
                <div className="text-xs text-muted-foreground truncate">{m.estimated_spot || "—"}</div>
                <div className="text-xs text-muted-foreground">Entrada: {format(new Date(m.entry_time), "dd/MM HH:mm")}</div>
              </div>
              {m.status === "in_yard" && (
                <Button size="sm" variant="outline" onClick={() => markExit(m.id)}>Saída</Button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
