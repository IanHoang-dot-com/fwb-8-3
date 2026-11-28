import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const clean = (v: FormDataEntryValue | null, max: number) => String(v || "").trim().slice(0, max);

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  const expected = Deno.env.get("FWB_ACCESS_CODE");
  if (!expected) return reply({ error: "Server access code is not configured." }, 503);
  const form = await req.formData();
  if (clean(form.get("accessCode"), 100) !== expected) return reply({ error: "Mã truy cập chưa đúng." }, 401);
  const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
  const secretKey = keys.default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!secretKey) return reply({ error: "Server storage key is not configured." }, 503);
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, secretKey);
  const action = clean(form.get("action"), 30) || "wish";
  const file = form.get("media");
  let mediaUrl = "", mediaType = "";
  if (file instanceof File && file.size) {
    if (file.size > 12 * 1024 * 1024 || !/^(image|audio|video)\//.test(file.type)) return reply({ error: "Tệp không hợp lệ hoặc lớn hơn 12 MB." }, 400);
    const allowed = new Set(["image/jpeg","image/png","image/webp","image/gif","audio/mpeg","audio/mp4","audio/wav","audio/ogg","video/mp4","video/quicktime","video/webm"]);
    if (!allowed.has(file.type)) return reply({ error: "Định dạng tệp chưa được hỗ trợ." }, 400);
    mediaType = file.type;
    const path = `${crypto.randomUUID()}.${file.name.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "") || "bin"}`;
    const { error } = await supabase.storage.from("fwb-media").upload(path, file, { contentType: file.type, upsert: false });
    if (error) return reply({ error: "Không tải được tệp lên." }, 502);
    mediaUrl = supabase.storage.from("fwb-media").getPublicUrl(path).data.publicUrl;
  }

  if (action === "wish") {
    const memberId = clean(form.get("memberId"), 80), author = clean(form.get("author"), 60), message = clean(form.get("message"), 1200);
    if (!memberId || !author || message.length < 2) return reply({ error: "Hãy điền người nhận, tên và lời chúc." }, 400);
    const { data: member } = await supabase.from("members").select("id,team").eq("id", memberId).maybeSingle();
    if (!member) return reply({ error: "Không tìm thấy người nhận." }, 404);
    const { data, error } = await supabase.from("wishes").insert({ member_id: member.id, author, message, team: member.team, media_url: mediaUrl, media_type: mediaType }).select().single();
    if (error) return reply({ error: "Không lưu được lời chúc." }, 502);
    return reply({ wish: data });
  }

  if (action === "member") {
    const name = clean(form.get("name"), 60), team = clean(form.get("team"), 50) || "Friends With Badminton";
    if (!name) return reply({ error: "Cần nhập tên thành viên." }, 400);
    const slug = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + crypto.randomUUID().slice(0, 6);
    const { data, error } = await supabase.from("members").insert({ id: slug, name, team, role: "Member", photo: mediaUrl }).select().single();
    if (error) return reply({ error: "Không thêm được thành viên." }, 502);
    return reply({ member: data });
  }

  if (action === "memory") {
    const caption = clean(form.get("caption"), 120);
    if (!caption || !mediaUrl) return reply({ error: "Cần có mô tả và tệp kỷ niệm." }, 400);
    const { data, error } = await supabase.from("memories").insert({ caption, media_url: mediaUrl, media_type: mediaType }).select().single();
    if (error) return reply({ error: "Không lưu được kỷ niệm." }, 502);
    return reply({ memory: data });
  }
  return reply({ error: "Unknown action" }, 400);
});
