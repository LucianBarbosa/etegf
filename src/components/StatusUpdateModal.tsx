import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Car, KeyRound, Loader2, MapPin, User as UserIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import type { Movement } from "@/hooks/use-movements";

type Props = {
  movement: Movement | null;
  currentUserId: string | null;
  onClose: () => void;
  onSaved?: () => void;
};

const STATUS_OPTIONS = [
  { value: "in_yard", label: "No pátio", icon: MapPin },
  { value: "in_use", label: "Em uso", icon: Car },
  { value: "exited", label: "Saiu", icon: Car },
];

const KEY_OPTIONS = [
  { value: "on_board", label: "No quadro", icon: KeyRound },
  { value: "in_vehicle", label: "Dentro do carro", icon: Car },
  { value: "with_user", label: "Comigo", icon: UserIcon },
];

export function StatusUpdateModal({ movement, currentUserId, onClose, onSaved }: Props) {
  const [status, setStatus] = useState<string>(movement?.current_status || "in_yard");
  const [keyLoc, setKeyLoc] = useState<string>(movement?.key_location || "on_board");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  if (!movement) return null;

  const save = async () => {
    if (!currentUserId) return;
    setSaving(true);
    const { error } = await supabase.from("movement_updates").insert({
      movement_id: movement.id,
      user_id: currentUserId,
      status,
      key_location: keyLoc,
      key_holder_user_id: keyLoc === "with_user" ? currentUserId : null,
      note: note.trim() || null,
    });
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Status atualizado");
    onSaved?.();
    onClose();
  };

  return (
    <Dialog open={!!movement} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-mono">{movement.plate}</DialogTitle>
        </DialogHeader>
        <div className="space-y-5">
          <section className="space-y-2">
            <div className="text-[10px] tracking-widest text-muted-foreground uppercase">Status do veículo</div>
            <div className="grid grid-cols-3 gap-2">
              {STATUS_OPTIONS.map((o) => {
                const active = status === o.value;
                return (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() => setStatus(o.value)}
                    className={`h-16 rounded-xl text-xs font-semibold flex flex-col items-center justify-center gap-1 transition ${
                      active
                        ? "bg-primary text-primary-foreground shadow-[var(--shadow-card)]"
                        : "bg-muted text-muted-foreground hover:bg-muted/80"
                    }`}
                  >
                    <o.icon className="size-4" />
                    {o.label}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="space-y-2">
            <div className="text-[10px] tracking-widest text-muted-foreground uppercase">Localização da chave</div>
            <div className="grid grid-cols-3 gap-2">
              {KEY_OPTIONS.map((o) => {
                const active = keyLoc === o.value;
                return (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() => setKeyLoc(o.value)}
                    className={`h-16 rounded-xl text-xs font-semibold flex flex-col items-center justify-center gap-1 transition ${
                      active
                        ? "bg-primary text-primary-foreground shadow-[var(--shadow-card)]"
                        : "bg-muted text-muted-foreground hover:bg-muted/80"
                    }`}
                  >
                    <o.icon className="size-4" />
                    {o.label}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="space-y-2">
            <div className="text-[10px] tracking-widest text-muted-foreground uppercase">Observação (opcional)</div>
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex: Levou para abastecer"
              rows={2}
              className="rounded-xl"
            />
          </section>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="size-4 mr-2 animate-spin" />} Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
