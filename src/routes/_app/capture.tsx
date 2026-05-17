import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { Camera, Loader2, Sparkles, CheckCircle2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/capture")({
  component: Capture,
});

type Analysis = { plate: string; model: string; color: string; estimatedSpot: string; description: string };

function Capture() {
  const nav = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [imageData, setImageData] = useState<string | null>(null); // base64 data url
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<Analysis>({ plate: "", model: "", color: "", estimatedSpot: "", description: "" });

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

  const analyze = async (dataUrl: string) => {
    setAnalyzing(true);
    try {
      const { data, error } = await supabase.functions.invoke("analyze-vehicle", {
        body: { imageBase64: dataUrl },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      const r = data?.result as Analysis;
      setForm({
        plate: (r?.plate || "").toUpperCase(),
        model: r?.model || "",
        color: r?.color || "",
        estimatedSpot: r?.estimatedSpot || "",
        description: r?.description || "",
      });
      toast.success("Análise concluída pela IA");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha na análise");
    } finally {
      setAnalyzing(false);
    }
  };

  const reset = () => {
    setImageData(null);
    setForm({ plate: "", model: "", color: "", estimatedSpot: "", description: "" });
    if (fileRef.current) fileRef.current.value = "";
  };

  const save = async () => {
    if (!form.plate.trim()) {
      toast.error("Informe a placa do veículo");
      return;
    }
    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Sessão expirada");

      let photo_url: string | null = null;
      if (imageData) {
        const blob = await (await fetch(imageData)).blob();
        const ext = blob.type.split("/")[1] || "jpg";
        const path = `${user.id}/${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage.from("vehicle-photos").upload(path, blob, { contentType: blob.type });
        if (!upErr) {
          const { data: signed } = await supabase.storage.from("vehicle-photos").createSignedUrl(path, 60 * 60 * 24 * 365);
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
      });
      if (error) throw error;
      toast.success("Veículo registrado no pátio");
      nav({ to: "/dashboard" });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold">Registrar entrada</h1>
        <p className="text-muted-foreground text-sm">Tire uma foto do veículo e a IA preenche os dados.</p>
      </div>

      {!imageData ? (
        <div className="bg-card border-2 border-dashed border-border rounded-2xl p-8 text-center">
          <div className="inline-flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary mb-4">
            <Camera className="size-8" />
          </div>
          <h2 className="font-bold text-lg mb-1">Capturar foto</h2>
          <p className="text-sm text-muted-foreground mb-5">Use a câmera ou envie uma imagem do veículo</p>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" onChange={onPick} className="hidden" />
          <Button size="lg" className="h-12" onClick={() => fileRef.current?.click()} style={{ background: "var(--gradient-primary)" }}>
            <Camera className="size-5 mr-2" /> Tirar / enviar foto
          </Button>
        </div>
      ) : (
        <div className="bg-card border rounded-2xl overflow-hidden shadow-[var(--shadow-card)]">
          <div className="relative">
            <img src={imageData} alt="Veículo" className="w-full max-h-80 object-cover" />
            {analyzing && (
              <div className="absolute inset-0 bg-background/80 backdrop-blur flex items-center justify-center flex-col gap-2">
                <Loader2 className="size-8 animate-spin text-primary" />
                <span className="text-sm font-medium flex items-center gap-2"><Sparkles className="size-4" /> IA analisando imagem...</span>
              </div>
            )}
            <Button size="sm" variant="secondary" onClick={reset} className="absolute top-3 right-3">
              <RotateCcw className="size-4 mr-1" /> Trocar
            </Button>
          </div>

          <div className="p-5 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Placa" value={form.plate} onChange={(v) => setForm({ ...form, plate: v.toUpperCase() })} placeholder="ABC1D23" mono />
              <Field label="Cor" value={form.color} onChange={(v) => setForm({ ...form, color: v })} placeholder="Branco" />
            </div>
            <Field label="Modelo" value={form.model} onChange={(v) => setForm({ ...form, model: v })} placeholder="VW Gol" />
            <Field label="Vaga / Setor" value={form.estimatedSpot} onChange={(v) => setForm({ ...form, estimatedSpot: v })} placeholder="Setor A - próximo ao portão" />
            <Field label="Observações" value={form.description} onChange={(v) => setForm({ ...form, description: v })} placeholder="Sob teto, ao lado da entrada" />

            <Button onClick={save} disabled={saving || analyzing} size="lg" className="w-full h-12" style={{ background: "var(--gradient-primary)" }}>
              {saving ? <Loader2 className="size-4 animate-spin" /> : <><CheckCircle2 className="size-5 mr-2" /> Confirmar entrada</>}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ label, value, onChange, placeholder, mono }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; mono?: boolean }) {
  return (
    <div>
      <Label>{label}</Label>
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={`h-11 ${mono ? "font-mono uppercase" : ""}`} />
    </div>
  );
}
