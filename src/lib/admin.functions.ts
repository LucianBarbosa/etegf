import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const ADMIN_EMAIL = "lucianbarbosaalmeida@gmail.com";

export const wipeAllData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const email = (context.claims?.email as string | undefined)?.toLowerCase();
    if (email !== ADMIN_EMAIL) {
      throw new Error("Apenas o administrador pode executar esta ação");
    }

    // Delete all movements
    const { error: delErr } = await supabaseAdmin
      .from("movements")
      .delete()
      .not("id", "is", null);
    if (delErr) throw new Error(delErr.message);

    // Empty the vehicle-photos bucket
    const removeFolder = async (prefix: string) => {
      const { data: list } = await supabaseAdmin.storage
        .from("vehicle-photos")
        .list(prefix, { limit: 1000 });
      if (!list || list.length === 0) return;
      const files: string[] = [];
      for (const item of list) {
        const path = prefix ? `${prefix}/${item.name}` : item.name;
        if (item.id === null) {
          await removeFolder(path);
        } else {
          files.push(path);
        }
      }
      if (files.length) {
        await supabaseAdmin.storage.from("vehicle-photos").remove(files);
      }
    };
    await removeFolder("");

    return { ok: true };
  });
