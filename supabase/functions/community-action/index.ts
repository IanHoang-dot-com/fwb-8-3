import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  const body = await req.json().catch(() => null);
  if (!body) return reply({ error: "Invalid request" }, 400);
  const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
  const secretKey = keys.default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!secretKey) return reply({ error: "Server storage key is not configured." }, 503);
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, secretKey);
  if (body.action === "reaction") {
    const { data, error } = await supabase.rpc("add_fwb_reaction", { target_wish: body.wishId });
    return error ? reply({ error: "Không lưu được cảm xúc." }, 502) : reply({ count: data });
  }
  if (body.action === "comment") {
    const author = String(body.author || "").trim().slice(0, 60), message = String(body.message || "").trim().slice(0, 240);
    if (!body.wishId || !author || !message) return reply({ error: "Điền tên và lời nhắn." }, 400);
    const allowedMedia = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "video/mp4", "video/quicktime", "video/webm"]);
    const mediaItems = Array.isArray(body.mediaItems) ? body.mediaItems : [];
    if (mediaItems.length > 5) return reply({ error: "Mỗi lời nhắn đính kèm tối đa 5 ảnh/video." }, 400);
    for (const item of mediaItems) {
      const expectedPrefix = `${Deno.env.get("SUPABASE_URL")}/storage/v1/object/public/fwb-media/comments/${body.wishId}/`;
      if (typeof item?.url !== "string" || !item.url.startsWith(expectedPrefix) || !allowedMedia.has(item.type)) return reply({ error: "Tệp đính kèm không hợp lệ." }, 400);
    }
    const { data, error } = await supabase.from("comments").insert({ wish_id: body.wishId, author, message, media_items: mediaItems }).select().single();
    if (error) {
      const paths = mediaItems.map((item: { url: string }) => item.url.split("/storage/v1/object/public/fwb-media/")[1]).filter(Boolean);
      if (paths.length) await supabase.storage.from("fwb-media").remove(paths);
      return reply({ error: "Không lưu được lời nhắn." }, 502);
    }
    return reply({ comment: data });
  }
  return reply({ error: "Unknown action" }, 400);
});
