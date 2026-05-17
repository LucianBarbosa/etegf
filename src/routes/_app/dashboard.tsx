import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useRef, useState, useEffect } from "react";
import {
  Car,
  Search as SearchIcon,
  Plus,
  Camera,
  Loader2,
  Sparkles,
  CheckCircle2,
  RotateCcw,
  MapPin,
  Calendar,
  History as HistoryIcon,
  LogOut,
  Trash2,
  KeyRound,
  User as UserIcon,
  RefreshCw,
} from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { wipeAllData } from "@/lib/admin.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useMovements, type Movement } from "@/hooks/use-movements";
import { StatusUpdateModal } from "@/components/StatusUpdateModal";
import { format, formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/dashboard")({
  component: CivPage,
});

type Analysis = { plate: string; model: string; color: string; estimatedSpot: string; description: string };

const ADMIN_EMAIL = "lucianbarbosaalmeida@gmail.com";

function CivPage() {
  const { user, signOut } = useAuth();
  const [tab, setTab] = useState<"consult" | "history" | "register">("consult");
  const [username, setUsername] = useState<string>("");
  const [wiping, setWiping] = useState(false);
  const wipe = useServerFn(wipeAllData);

  const movementsState = useMovements();

  useEffect(() => {
    if (!user) return;
    supabase
      .from("profiles")
      .select("username")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        setUsername(data?.username || (user.email || "U").split("@")[0]);
      });
  }, [user]);

  const initial = (username || user?.email || "U").charAt(0).toUpperCase();
  const isAdmin = (user?.email || "").toLowerCase() === ADMIN_EMAIL;

  const handleWipe = async () => {
    if (!confirm("Apagar TODO o histórico e fotos? Esta ação não pode ser desfeita.")) return;
    setWiping(true);
    try {
      await wipe();
      toast.success("Histórico apagado");
      window.location.reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao apagar");
    } finally {
      setWiping(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex justify-center px-4 py-6">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div
              className="size-12 rounded-2xl flex items-center justify-center text-primary-foreground shadow-[var(--shadow-card)]"
              style={{ background: "var(--gradient-primary)" }}
            >
              <Car className="size-6" />
            </div>
            <div>
              <div className="font-bold text-lg leading-tight">CIV</div>
              <div className="text-[10px] tracking-widest text-muted-foreground uppercase">
                Controle Inteligente de Veículos
              </div>
            </div>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                aria-label="Abrir menu da conta"
                className="size-10 rounded-full bg-muted flex items-center justify-center text-sm font-semibold text-muted-foreground hover:bg-muted/70 transition focus:outline-none focus:ring-2 focus:ring-primary"
              >
                {initial}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuLabel>
                <div className="text-sm font-semibold truncate">{username || "—"}</div>
                <div className="text-xs text-muted-foreground font-normal truncate">{user?.email}</div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {isAdmin && (
                <>
                  <DropdownMenuItem
                    onClick={handleWipe}
                    disabled={wiping}
                    className="cursor-pointer text-destructive focus:text-destructive"
                  >
                    {wiping ? <Loader2 className="size-4 mr-2 animate-spin" /> : <Trash2 className="size-4 mr-2" />}
                    Apagar todo histórico
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                </>
              )}
              <DropdownMenuItem onClick={() => signOut()} className="cursor-pointer text-destructive focus:text-destructive">
                <LogOut className="size-4 mr-2" /> Sair
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-3 gap-2 mb-4">
          {[
            { k: "consult", label: "CONSULTAR", icon: SearchIcon },
            { k: "history", label: "HISTÓRICO", icon: HistoryIcon },
            { k: "register", label: "REGISTRAR", icon: Plus },
          ].map((t) => (
            <button
              key={t.k}
              onClick={() => setTab(t.k as typeof tab)}
              className={`h-12 rounded-xl flex items-center justify-center gap-1.5 text-xs font-semibold transition ${
                tab === t.k
                  ? "text-primary-foreground shadow-[var(--shadow-card)]"
                  : "bg-card border text-muted-foreground"
              }`}
              style={tab === t.k ? { background: "var(--gradient-primary)" } : {}}
            >
              <t.icon className="size-4" /> {t.label}
            </button>
          ))}
        </div>

        {tab === "consult" ? (
          <ConsultPanel state={movementsState} currentUserId={user?.id ?? null} />
        ) : tab === "history" ? (
          <HistoryPanel state={movementsState} currentUserId={user?.id ?? null} />
        ) : (
          <RegisterPanel onDone={() => setTab("consult")} />
        )}

        <div className="text-center text-[10px] tracking-widest text-muted-foreground/60 uppercase mt-8">
          CIV · Controle Inteligente de Veículos
        </div>
      </div>
    </div>
  );
}

/* ---------------- Card ---------------- */

function StatusBadge({ s }: { s: string }) {
  if (s === "in_yard")
    return <span className="text-[10px] px-2 py-0.5 rounded-full bg-success/15 text-success font-semibold">NO PÁTIO</span>;
  if (s === "in_use")
    return <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 font-semibold">EM USO</span>;
  return <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-semibold">SAIU</span>;
}

function KeyBadge({ m, holderName }: { m: Movement; holderName: string | null }) {
  const base = "text-[10px] px-2 py-0.5 rounded-full inline-flex items-center gap-1 font-medium";
  if (m.key_location === "on_board")
    return (
      <span className={`${base} bg-emerald-500/10 text-emerald-700 dark:text-emerald-400`}>
        <KeyRound className="size-3" /> Quadro
      </span>
    );
  if (m.key_location === "in_vehicle")
    return (
      <span className={`${base} bg-blue-500/10 text-blue-700 dark:text-blue-400`}>
        <Car className="size-3" /> No carro
      </span>
    );
  return (
    <span className={`${base} bg-orange-500/10 text-orange-700 dark:text-orange-400`}>
      <UserIcon className="size-3" /> {holderName || "Com alguém"}
    </span>
  );
}

function MovementCard({
  m,
  updatedByName,
  holderName,
  onUpdate,
}: {
  m: Movement;
  updatedByName: string | null;
  holderName: string | null;
  onUpdate: () => void;
}) {
  return (
    <div className="bg-card border rounded-2xl p-4 shadow-[var(--shadow-card)] flex gap-3">
      {m.photo_url ? (
        <img src={m.photo_url} alt={m.plate} className="size-20 rounded-xl object-cover" loading="lazy" />
      ) : (
        <div className="size-20 rounded-xl bg-muted flex items-center justify-center text-muted-foreground">
          <Car className="size-8" />
        </div>
      )}
      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-base font-bold">{m.plate}</span>
          <StatusBadge s={m.current_status} />
        </div>
        <div className="text-xs text-muted-foreground truncate">
          {m.model || "—"} · {m.color || "—"}
        </div>
        <div className="text-[11px] text-muted-foreground flex items-center gap-1">
          <MapPin className="size-3" /> {m.estimated_spot || "Sem vaga"}
        </div>
        <div>
          <KeyBadge m={m} holderName={holderName} />
        </div>
        {(updatedByName || m.last_note) && (
          <div className="text-[11px] text-muted-foreground pt-1 leading-tight">
            {updatedByName && (
              <div>
                Atualizado por <span className="font-medium text-foreground">{updatedByName}</span>
                {" · "}
                {formatDistanceToNow(new Date(m.last_updated_at), { addSuffix: true, locale: ptBR })}
              </div>
            )}
            {m.last_note && <div className="italic truncate">"{m.last_note}"</div>}
          </div>
        )}
        <div className="text-[10px] text-muted-foreground/70 flex items-center gap-1">
          <Calendar className="size-3" /> Entrada {format(new Date(m.entry_time), "dd/MM HH:mm")}
        </div>
        <Button size="sm" variant="outline" className="mt-2 h-8 text-xs" onClick={onUpdate}>
          <RefreshCw className="size-3 mr-1" /> Atualizar status
        </Button>
      </div>
    </div>
  );
}

/* ---------------- Consult ---------------- */

function ConsultPanel({
  state,
  currentUserId,
}: {
  state: ReturnType<typeof useMovements>;
  currentUserId: string | null;
}) {
  const { items, loading, nameOf } = state;
  const [q, setQ] = useState("");
  const [searched, setSearched] = useState(false);
  const [selected, setSelected] = useState<Movement | null>(null);

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return [];
    return items.filter(
      (m) =>
        m.plate.toLowerCase().includes(term) ||
        (m.model ?? "").toLowerCase().includes(term) ||
        (m.color ?? "").toLowerCase().includes(term) ||
        (m.estimated_spot ?? "").toLowerCase().includes(term),
    );
  }, [items, q]);

  return (
    <div className="space-y-4">
      <div className="bg-card border rounded-2xl p-5 shadow-[var(--shadow-card)]">
        <div className="flex items-center gap-2 mb-3 text-muted-foreground">
          <SearchIcon className="size-4" />
          <span className="text-xs tracking-widest font-medium uppercase">Central de Busca</span>
        </div>
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value.toUpperCase())}
          placeholder="DIGITE A PLACA DO VEÍCULO..."
          className="h-12 rounded-xl text-center font-mono tracking-wider mb-3 placeholder:text-muted-foreground/60"
        />
        <Button
          onClick={() => setSearched(true)}
          disabled={!q.trim() || loading}
          className="w-full h-12 rounded-full bg-foreground text-background hover:bg-foreground/90 font-semibold tracking-wider"
        >
          CONSULTAR
        </Button>
      </div>

      {searched && q.trim() && (
        <div className="space-y-3">
          {loading ? (
            <div className="text-center text-muted-foreground py-6">Carregando...</div>
          ) : results.length === 0 ? (
            <div className="text-center text-sm text-muted-foreground py-6 bg-card border rounded-2xl">
              Nenhum veículo encontrado
            </div>
          ) : (
            results.map((m) => (
              <MovementCard
                key={m.id}
                m={m}
                updatedByName={nameOf(m.last_updated_by)}
                holderName={nameOf(m.key_holder_user_id)}
                onUpdate={() => setSelected(m)}
              />
            ))
          )}
        </div>
      )}

      {!searched && (
        <div className="opacity-30 text-center pt-12">
          <Car className="size-24 mx-auto" strokeWidth={1} />
        </div>
      )}

      <StatusUpdateModal movement={selected} currentUserId={currentUserId} onClose={() => setSelected(null)} />
    </div>
  );
}

/* ---------------- History ---------------- */

function HistoryPanel({
  state,
  currentUserId,
}: {
  state: ReturnType<typeof useMovements>;
  currentUserId: string | null;
}) {
  const { items, loading, nameOf } = state;
  const [selected, setSelected] = useState<Movement | null>(null);

  if (loading) return <div className="text-center text-muted-foreground py-6">Carregando...</div>;
  if (items.length === 0)
    return (
      <div className="text-center text-sm text-muted-foreground py-10 bg-card border rounded-2xl">
        Nenhum registro ainda
      </div>
    );

  return (
    <div className="space-y-3">
      {items.map((m) => (
        <MovementCard
          key={m.id}
          m={m}
          updatedByName={nameOf(m.last_updated_by)}
          holderName={nameOf(m.key_holder_user_id)}
          onUpdate={() => setSelected(m)}
        />
      ))}
      <StatusUpdateModal movement={selected} currentUserId={currentUserId} onClose={() => setSelected(null)} />
    </div>
  );
}

/* ---------------- Register ---------------- */

function RegisterPanel({ onDone }: { onDone: () => void }) {
  const _nav = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [imageData, setImageData] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<Analysis>({ plate: "", model: "", color: "", estimatedSpot: "", description: "" });

  const downscaleImage = (dataUrl: string, maxSize: number, quality: number): Promise<string> =>
    new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(dataUrl);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;
      setImageData(dataUrl);
      const optimized = await downscaleImage(dataUrl, 1024, 0.75);
      await analyze(optimized);
    };
    reader.readAsDataURL(file);
  };

  const analyze = async (dataUrl: string) => {
    setAnalyzing(true);
    try {
      const { data, error } = await supabase.functions.invoke("analyze-vehicle", {
        body: { imageBase64: dataUrl },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      const r = data?.result as Analysis;
      setForm((prev) => ({
        plate: (r?.plate || prev.plate || "").toUpperCase(),
        model: r?.model || prev.model,
        color: r?.color || prev.color,
        estimatedSpot: r?.estimatedSpot || prev.estimatedSpot,
        description: r?.description || prev.description,
      }));
      toast.success("IA preencheu os dados");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha na análise");
    } finally {
      setAnalyzing(false);
    }
  };

  const reset = () => {
    setImageData(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  const save = async () => {
    if (!form.plate.trim()) {
      toast.error("Informe a placa do veículo");
      return;
    }
    setSaving(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Sessão expirada");

      let photo_url: string | null = null;
      if (imageData) {
        const blob = await (await fetch(imageData)).blob();
        const ext = blob.type.split("/")[1] || "jpg";
        const path = `${user.id}/${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from("vehicle-photos")
          .upload(path, blob, { contentType: blob.type });
        if (!upErr) {
          const { data: signed } = await supabase.storage
            .from("vehicle-photos")
            .createSignedUrl(path, 60 * 60 * 24 * 365);
          photo_url = signed?.signedUrl ?? path;
        }
      }

      const { error } = await supabase.from("movements").insert({
        user_id: user.id,
        plate: form.plate.trim().toUpperCase(),
        model: form.model || null,
        color: form.color || null,
        estimated_spot: form.estimatedSpot || null,
        description: form.description || null,
        photo_url,
        status: "in_yard",
        current_status: "in_yard",
        key_location: "on_board",
        last_updated_by: user.id,
      });
      if (error) throw error;
      toast.success("Veículo registrado");
      setForm({ plate: "", model: "", color: "", estimatedSpot: "", description: "" });
      setImageData(null);
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  };

  const setSetor = (s: string) => setForm({ ...form, estimatedSpot: s });

  return (
    <div className="bg-card border rounded-2xl p-5 shadow-[var(--shadow-card)] space-y-5">
      <div className="flex items-center gap-2 text-muted-foreground">
        <span className="text-xs tracking-widest font-medium uppercase">Novo Registro</span>
      </div>

      <section className="space-y-3">
        <div className="text-[10px] tracking-widest text-muted-foreground uppercase"># Identificação</div>
        <Input
          value={form.plate}
          onChange={(e) => setForm({ ...form, plate: e.target.value.toUpperCase() })}
          placeholder="PLACA DO VEÍCULO"
          className="h-12 rounded-xl text-center font-mono tracking-wider placeholder:text-muted-foreground/60"
        />

        <input ref={fileRef} type="file" accept="image/*" capture="environment" onChange={onPick} className="hidden" />
        {!imageData ? (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-full border-2 border-dashed border-border rounded-2xl py-8 flex flex-col items-center justify-center gap-3 text-muted-foreground hover:bg-muted/40 transition"
          >
            <div className="size-14 rounded-full bg-muted flex items-center justify-center">
              <Camera className="size-6" />
            </div>
            <span className="text-xs tracking-widest uppercase">Registrar Evidência Visual</span>
          </button>
        ) : (
          <div className="relative rounded-2xl overflow-hidden border">
            <img src={imageData} alt="Veículo" className="w-full max-h-64 object-cover" />
            {analyzing && (
              <div className="absolute inset-0 bg-background/80 backdrop-blur flex items-center justify-center flex-col gap-2">
                <Loader2 className="size-7 animate-spin text-primary" />
                <span className="text-xs font-medium flex items-center gap-1">
                  <Sparkles className="size-3" /> IA analisando...
                </span>
              </div>
            )}
            <Button size="sm" variant="secondary" onClick={reset} className="absolute top-2 right-2 h-8">
              <RotateCcw className="size-3 mr-1" /> Trocar
            </Button>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div className="text-[10px] tracking-widest text-muted-foreground uppercase flex items-center gap-1">
          <MapPin className="size-3" /> Setor de Destino
        </div>
        <div className="grid grid-cols-2 gap-2">
          {["Bolsão", "Anexo 2", "Setor A", "Setor B"].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSetor(s)}
              className={`h-11 rounded-xl text-xs tracking-widest uppercase font-medium transition ${
                form.estimatedSpot === s
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <Input
          value={form.estimatedSpot}
          onChange={(e) => setForm({ ...form, estimatedSpot: e.target.value })}
          placeholder="Ou digite outro setor / vaga"
          className="h-11 rounded-xl"
        />
      </section>

      <section className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label className="text-[10px] tracking-widest text-muted-foreground uppercase">Modelo</Label>
            <Input
              value={form.model}
              onChange={(e) => setForm({ ...form, model: e.target.value })}
              placeholder="VW Gol"
              className="h-11 rounded-xl"
            />
          </div>
          <div>
            <Label className="text-[10px] tracking-widest text-muted-foreground uppercase">Cor</Label>
            <Input
              value={form.color}
              onChange={(e) => setForm({ ...form, color: e.target.value })}
              placeholder="Branco"
              className="h-11 rounded-xl"
            />
          </div>
        </div>
        <div>
          <Label className="text-[10px] tracking-widest text-muted-foreground uppercase">Observação</Label>
          <Input
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Sob teto, próximo ao portão..."
            className="h-11 rounded-xl"
          />
        </div>
      </section>

      <Button
        onClick={save}
        disabled={saving || analyzing || !form.plate.trim()}
        className="w-full h-12 rounded-full bg-foreground text-background hover:bg-foreground/90 font-semibold tracking-wider disabled:opacity-40"
      >
        {saving ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <>
            <CheckCircle2 className="size-4 mr-2" /> FINALIZAR REGISTRO
          </>
        )}
      </Button>
    </div>
  );
}
