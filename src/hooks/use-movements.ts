import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

export type Movement = {
  id: string;
  plate: string;
  model: string | null;
  color: string | null;
  estimated_spot: string | null;
  description: string | null;
  photo_url: string | null;
  status: string;
  current_status: string;
  key_location: string;
  key_holder_user_id: string | null;
  last_updated_by: string | null;
  last_updated_at: string;
  last_note: string | null;
  entry_time: string;
  exit_time: string | null;
};

export type ProfileLite = { id: string; username: string | null; email: string | null };

export function useMovements() {
  const [items, setItems] = useState<Movement[]>([]);
  const [profiles, setProfiles] = useState<Record<string, ProfileLite>>({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("movements")
      .select("*")
      .order("entry_time", { ascending: false })
      .limit(500);
    const list = (data ?? []) as Movement[];
    setItems(list);

    const ids = new Set<string>();
    list.forEach((m) => {
      if (m.last_updated_by) ids.add(m.last_updated_by);
      if (m.key_holder_user_id) ids.add(m.key_holder_user_id);
    });
    if (ids.size) {
      const { data: profs } = await supabase
        .from("profiles")
        .select("id, username, email")
        .in("id", Array.from(ids));
      const map: Record<string, ProfileLite> = {};
      (profs ?? []).forEach((p) => {
        map[p.id] = p as ProfileLite;
      });
      setProfiles((prev) => ({ ...prev, ...map }));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    const channel = supabase
      .channel("movements-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "movements" }, () => load())
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "movement_updates" }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [load]);

  const nameOf = (id: string | null) => {
    if (!id) return null;
    const p = profiles[id];
    return p?.username || p?.email?.split("@")[0] || null;
  };

  return { items, loading, reload: load, nameOf };
}
