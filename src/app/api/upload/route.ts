import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { isSongAdmin } from "@/lib/song-admin-auth";

export async function POST(req: NextRequest) {
  if (!isSongAdmin(req)) {
    return NextResponse.json({ error: "관리자 로그인이 필요합니다." }, { status: 401 });
  }
  const formData = await req.formData();
  const file = formData.get("file") as File | null;

  if (!file) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  if (file.type !== "image/webp") {
    return NextResponse.json({ error: "WebP 이미지 파일만 업로드할 수 있습니다." }, { status: 400 });
  }

  if (file.size > 5 * 1024 * 1024) {
    return NextResponse.json({ error: "변환된 이미지는 5MB 이하여야 합니다." }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const fileName = `song/${crypto.randomUUID()}.webp`;

  const { error } = await supabaseAdmin.storage
    .from("post-images")
    .upload(fileName, buffer, { contentType: "image/webp", upsert: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const { data } = supabaseAdmin.storage
    .from("post-images")
    .getPublicUrl(fileName);

  return NextResponse.json({ publicUrl: data.publicUrl, storagePath: fileName });
}
