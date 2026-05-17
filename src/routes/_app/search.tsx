import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search as SearchIcon, Car, MapPin, Calendar, LogOut as ExitIcon } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/search")({
  component: SearchPage,
});

type Movement = {
  id: string;
  plate: string;
  model: string | null;
  color: string | null;
  estimated_spot: string | null;
  description: string | null;
  photo_url: string | null;
  status: string;
  entry_time: string;
  exit_time: string | null;
};

function SearchPage() {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Movement[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "in_yard" | "exited">("all");

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("movements")
      .select("*")
      .order("entry_time", { ascending: false })
      .limit(500);
    setItems((data ?? []) as Movement[]);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    return items.filter((m) => {
      if (filter !== "all" && m.status !== filter) return false;
      if (!term) return true;
      return (
        m.plate.toLowerCase().includes(term) ||
        (m.model ?? "").toLowerCase().includes(term) ||
        (m.color ?? "").toLowerCase().includes(term) ||
        (m.estimated_spot ?? "").toLowerCase().includes(term) ||
        (m.description ?? "").toLowerCase().includes(term)
      );
    });
  }, [items, q, filter]);

  const markExit = async (id: string) => {
    const { error } = await supabase
      .from("movements")
      .update({ status: "exited", exit_time: new Date().toISOString() })
      .eq("id", id);
    if (error) toast.error(error.message);
    else { toast.success("Saída registrada"); load(); }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold">Procurar veículo</h1>
        <p className="text-muted-foreground text-sm">Busque por placa, modelo, cor, vaga ou observação</p>
      </div>

      <div className="bg-card border rounded-2xl p-4 shadow-[var(--shadow-card)] space-y-3">
        <div className="relative">
          <SearchIcon className="size-5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Ex: ABC1D23, Gol, branco, Setor A..."
            className="pl-11 h-12 text-base"
            autoFocus
          />
        </div>
        <div className="flex gap-2">
          {(["all", "in_yard", "exited"] as const).map((f) => (
            <Button
              key={f}
              size="sm"
              variant={filter === f ? "default" : "outline"}
              onClick={() => setFilter(f)}
            >
              {f === "all" ? "Todos" : f === "in_yard" ? "No pátio" : "Saíram"}
            </Button>
          ))}
          <span className="ml-auto text-xs text-muted-foreground self-center">
            {results.length} resultado{results.length === 1 ? "" : "s"}
          </span>
        </div>
      </div>

      {loading ? (
        <div className="text-center text-muted-foreground py-10">Carregando...</div>
      ) : results.length === 0 ? (
        <div className="text-center text-muted-foreground py-10 bg-card border rounded-2xl">
          {q ? "Nenhum veículo encontrado" : "Nenhum registro"}
        </div>
      ) : (
        <ul className="grid sm:grid-cols-2 gap-3">
          {results.map((m) => (
            <li key={m.id} className="bg-card border rounded-2xl overflow-hidden shadow-[var(--shadow-card)] flex flex-col">
              {m.photo_url ? (
                <img src={m.photo_url} alt={m.plate} className="w-full h-40 object-cover" loading="lazy" />
              ) : (
                <div className="w-full h-40 bg-muted flex items-center justify-center text-muted-foreground">
                  <Car className="size-10" />
                </div>
              )}
              <div className="p-4 flex-1 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-lg font-bold">{m.plate}</span>
                  {m.status === "in_yard" ? (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-success/15 text-success font-medium">No pátio</span>
                  ) : (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground">Saiu</span>
                  )}
                </div>
                <div className="text-sm">{m.model || "—"} · {m.color || "—"}</div>
                <div className="text-xs text-muted-foreground flex items-center gap-1">
                  <MapPin className="size-3" /> {m.estimated_spot || "Sem vaga"}
                </div>
                <div className="text-xs text-muted-foreground flex items-center gap-1">
                  <Calendar className="size-3" /> Entrada {format(new Date(m.entry_time), "dd/MM HH:mm")}
                </div>
                {m.status === "in_yard" && (
                  <Button size="sm" variant="outline" className="mt-auto" onClick={() => markExit(m.id)}>
                    <ExitIcon className="size-4 mr-1" /> Marcar saída
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="text-center">
        <Link to="/capture" className="text-sm text-primary underline">Registrar nova entrada</Link>
      </div>
    </div>
  );
}
