import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { isSongAdmin } from "@/lib/song-admin-auth";

type ContentType = "activities" | "press" | "videos";

const tables: Record<ContentType, string> = {
  activities: "song_activities",
  press: "song_press_releases",
  videos: "song_videos",
};

function validUrl(value: unknown) {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function validType(value: unknown): value is ContentType {
  return value === "activities" || value === "press" || value === "videos";
}

async function cancelActivityUploads(rows: Array<{ storage_path: string | null }>) {
  const paths = rows.map((item) => item.storage_path).filter((path): path is string => Boolean(path?.startsWith("song/")));
  if (paths.length) await supabaseAdmin.storage.from("post-images").remove(paths);
}

export async function GET() {
  const [activities, press, videos] = await Promise.all([
    supabase.from(tables.activities).select("*").order("display_order", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from(tables.press).select("*").order("display_order", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from(tables.videos).select("*").order("display_order", { ascending: false }).order("created_at", { ascending: false }),
  ]);

  if (activities.error || press.error || videos.error) {
    return NextResponse.json({ error: "콘텐츠를 불러오지 못했습니다." }, { status: 500 });
  }

  return NextResponse.json({ activities: activities.data ?? [], press: press.data ?? [], videos: videos.data ?? [] });
}

export async function POST(request: NextRequest) {
  if (!isSongAdmin(request)) return NextResponse.json({ error: "관리자 로그인이 필요합니다." }, { status: 401 });
  const body = await request.json();
  const type: unknown = body.type;
  if (!validType(type)) return NextResponse.json({ error: "잘못된 콘텐츠 유형입니다." }, { status: 400 });
  const items: unknown[] = Array.isArray(body.items) ? body.items : [body];
  if (!items.length) return NextResponse.json({ error: "등록할 항목이 없습니다." }, { status: 400 });

  if (type === "activities") {
    const rows = items.map((item) => {
      const value = item as Record<string, unknown>;
      return {
        title: typeof value.title === "string" ? value.title.trim() : "",
        image_url: typeof value.image_url === "string" ? value.image_url : "",
        storage_path: typeof value.storage_path === "string" ? value.storage_path : null,
        display_order: Number(value.display_order) || 0,
      };
    });
    if (rows.some((item) => !item.title || !validUrl(item.image_url))) return NextResponse.json({ error: "사진 제목과 이미지를 확인해 주세요." }, { status: 400 });
    if (new Set(rows.map((item) => item.image_url)).size !== rows.length) {
      await cancelActivityUploads(rows);
      return NextResponse.json({ error: "이번에 등록하는 의정활동에 같은 사진이 있습니다.", cancelledUploads: true }, { status: 409 });
    }
    const { data: existing, error: checkError } = await supabaseAdmin.from(tables.activities).select("image_url").in("image_url", rows.map((item) => item.image_url));
    if (checkError) {
      await cancelActivityUploads(rows);
      return NextResponse.json({ error: checkError.message, cancelledUploads: true }, { status: 500 });
    }
    if (existing?.length) {
      await cancelActivityUploads(rows);
      return NextResponse.json({ error: "이미 등록된 사진이 포함되어 있습니다.", cancelledUploads: true }, { status: 409 });
    }
    const { error } = await supabaseAdmin.from(tables.activities).insert(rows);
    if (error) {
      await cancelActivityUploads(rows);
      return NextResponse.json({ error: error.code === "23505" ? "이미 등록된 사진이 포함되어 있습니다." : error.message, cancelledUploads: true }, { status: error.code === "23505" ? 409 : 500 });
    }
  }

  if (type === "press") {
    const rows = items.map((item) => {
      const value = item as Record<string, unknown>;
      return {
        title: typeof value.title === "string" ? value.title.trim() : "",
        article_url: typeof value.article_url === "string" ? value.article_url.trim() : "",
        display_order: Number(value.display_order) || 0,
      };
    });
    if (rows.some((item) => !item.title || !validUrl(item.article_url))) return NextResponse.json({ error: "기사 제목과 주소를 확인해 주세요." }, { status: 400 });
    if (new Set(rows.map((item) => item.article_url)).size !== rows.length) return NextResponse.json({ error: "이번에 등록하는 보도자료에 같은 기사 주소가 있습니다." }, { status: 409 });
    const { data: existing, error: checkError } = await supabaseAdmin.from(tables.press).select("article_url").in("article_url", rows.map((item) => item.article_url));
    if (checkError) return NextResponse.json({ error: checkError.message }, { status: 500 });
    if (existing?.length) return NextResponse.json({ error: "이미 등록된 기사 주소가 포함되어 있습니다." }, { status: 409 });
    const { error } = await supabaseAdmin.from(tables.press).insert(rows);
    if (error) return NextResponse.json({ error: error.code === "23505" ? "이미 등록된 기사 주소가 포함되어 있습니다." : error.message }, { status: error.code === "23505" ? 409 : 500 });
  }

  if (type === "videos") {
    const rows = items.map((item) => {
      const value = item as Record<string, unknown>;
      return {
        badge: typeof value.badge === "string" ? value.badge.trim() : "",
        title: typeof value.title === "string" ? value.title.trim() : "",
        video_url: typeof value.video_url === "string" ? value.video_url.trim() : "",
        display_order: Number(value.display_order) || 0,
      };
    });
    if (rows.some((item) => !item.badge || !item.title || !validUrl(item.video_url))) return NextResponse.json({ error: "뱃지, 제목, 영상 주소를 확인해 주세요." }, { status: 400 });
    if (new Set(rows.map((item) => item.video_url)).size !== rows.length) return NextResponse.json({ error: "이번에 등록하는 영상에 같은 영상 주소가 있습니다." }, { status: 409 });
    const { data: existing, error: checkError } = await supabaseAdmin.from(tables.videos).select("video_url").in("video_url", rows.map((item) => item.video_url));
    if (checkError) return NextResponse.json({ error: checkError.message }, { status: 500 });
    if (existing?.length) return NextResponse.json({ error: "이미 등록된 영상 주소가 포함되어 있습니다." }, { status: 409 });
    const { error } = await supabaseAdmin.from(tables.videos).insert(rows);
    if (error) return NextResponse.json({ error: error.code === "23505" ? "이미 등록된 영상 주소가 포함되어 있습니다." : error.message }, { status: error.code === "23505" ? 409 : 500 });
  }

  return NextResponse.json({ success: true, count: items.length });
}

export async function DELETE(request: NextRequest) {
  if (!isSongAdmin(request)) return NextResponse.json({ error: "관리자 로그인이 필요합니다." }, { status: 401 });
  const body = await request.json();
  const type: unknown = body.type;
  if (!validType(type)) return NextResponse.json({ error: "잘못된 콘텐츠 유형입니다." }, { status: 400 });

  const table = tables[type];
  if (body.all) {
    if (type === "activities") {
      const { data } = await supabaseAdmin.from(table).select("storage_path");
      const paths = (data ?? []).map((item) => item.storage_path).filter(Boolean);
      if (paths.length) await supabaseAdmin.storage.from("post-images").remove(paths);
    }
    const { error } = await supabaseAdmin.from(table).delete().not("id", "is", null);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  }

  const ids = Array.isArray(body.ids) ? body.ids.filter((id: unknown): id is string => typeof id === "string") : [];
  if (ids.length) {
    if (type === "activities") {
      const { data } = await supabaseAdmin.from(table).select("storage_path").in("id", ids);
      const paths = (data ?? []).map((item) => item.storage_path).filter(Boolean);
      if (paths.length) await supabaseAdmin.storage.from("post-images").remove(paths);
    }
    const { error } = await supabaseAdmin.from(table).delete().in("id", ids);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  }

  if (!body.id) return NextResponse.json({ error: "삭제할 항목이 없습니다." }, { status: 400 });
  if (type === "activities") {
    const { data } = await supabaseAdmin.from(table).select("storage_path").eq("id", body.id).maybeSingle();
    if (data?.storage_path) await supabaseAdmin.storage.from("post-images").remove([data.storage_path]);
  }
  const { error } = await supabaseAdmin.from(table).delete().eq("id", body.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}

export async function PATCH(request: NextRequest) {
  if (!isSongAdmin(request)) return NextResponse.json({ error: "관리자 로그인이 필요합니다." }, { status: 401 });
  const body = await request.json();
  const type: unknown = body.type;
  const rawIds: unknown[] = Array.isArray(body.ids) ? body.ids : [];
  const ids: string[] = rawIds.filter((id): id is string => typeof id === "string");
  if (!validType(type) || !ids.length) return NextResponse.json({ error: "순서 정보를 확인해 주세요." }, { status: 400 });

  const updates = ids.map((id, index) =>
    supabaseAdmin.from(tables[type]).update({ display_order: ids.length - index }).eq("id", id),
  );
  const results = await Promise.all(updates);
  const failed = results.find((result) => result.error);
  if (failed?.error) return NextResponse.json({ error: failed.error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
