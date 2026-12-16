import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { isSongAdmin } from "@/lib/song-admin-auth";

export const dynamic = "force-dynamic";

const BUCKET = "song-signatures";
const TABLE = "song_petitions";
const MAX_SIGNATURE_BYTES = 2 * 1024 * 1024; // 2MB

function sanitizeFilenamePart(value: string): string {
  return value
    .trim()
    .replace(/[\\/:*?"<>|\r\n\t]+/g, "")
    .replace(/\s+/g, " ")
    .slice(0, 40);
}

// 관리자용: 서명 목록 + 서명 이미지 Signed URL 조회
export async function GET(req: NextRequest) {
  if (!isSongAdmin(req)) {
    return NextResponse.json(
      { error: "관리자 로그인이 필요합니다." },
      { status: 401 },
    );
  }

  const { data: petitions, error } = await supabaseAdmin
    .from(TABLE)
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const rows = petitions ?? [];
  const paths = rows
    .map((p) => p.signature_path)
    .filter((p): p is string => typeof p === "string" && p.length > 0);

  const signedUrlMap = new Map<string, string>();
  if (paths.length > 0) {
    const { data: signedData } = await supabaseAdmin.storage
      .from(BUCKET)
      .createSignedUrls(paths, 3600);

    if (signedData) {
      for (const item of signedData) {
        if (item.path && item.signedUrl) {
          signedUrlMap.set(item.path, item.signedUrl);
        }
      }
    }
  }

  const enriched = rows.map((row) => ({
    ...row,
    signature_url: signedUrlMap.get(row.signature_path) ?? null,
  }));

  return NextResponse.json({ petitions: enriched });
}

// 공개: 탄핵 반대 서명 제출
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const rawName = typeof body.name === "string" ? body.name.trim() : "";
    const rawPhone = typeof body.phone === "string" ? body.phone : "";
    const cleanPhone = rawPhone.replace(/\D/g, "");
    const isOver14 = body.isOver14 === true;
    const privacyAgreed = body.privacyAgreed === true;
    const thirdPartyAgreed = body.thirdPartyAgreed === true;
    const signatureDataUrl =
      typeof body.signatureDataUrl === "string" ? body.signatureDataUrl : "";

    if (!isOver14) {
      return NextResponse.json(
        { error: "만 14세 이상 본인 확인에 동의해 주세요." },
        { status: 400 },
      );
    }

    if (!rawName || rawName.length < 2 || rawName.length > 50) {
      return NextResponse.json(
        { error: "이름을 정확히 입력해 주세요." },
        { status: 400 },
      );
    }

    if (!/^01[016789]\d{7,8}$/.test(cleanPhone)) {
      return NextResponse.json(
        { error: "올바른 휴대전화 번호를 입력해 주세요. (하이픈 없이 숫자만)" },
        { status: 400 },
      );
    }

    if (!privacyAgreed || !thirdPartyAgreed) {
      return NextResponse.json(
        { error: "개인정보 수집·이용 및 제3자 제공에 모두 동의해 주세요." },
        { status: 400 },
      );
    }

    const prefix = "data:image/png;base64,";
    if (!signatureDataUrl.startsWith(prefix)) {
      return NextResponse.json(
        { error: "자필 서명을 입력해 주세요." },
        { status: 400 },
      );
    }

    const base64Data = signatureDataUrl.slice(prefix.length);
    const pngBuffer = Buffer.from(base64Data, "base64");

    if (pngBuffer.length < 100 || pngBuffer.length > MAX_SIGNATURE_BYTES) {
      return NextResponse.json(
        { error: "서명 이미지가 올바르지 않습니다. 다시 서명해 주세요." },
        { status: 400 },
      );
    }

    // 중복 서명 사전 확인
    const { data: existing, error: existingErr } = await supabaseAdmin
      .from(TABLE)
      .select("id")
      .eq("phone", cleanPhone)
      .maybeSingle();

    if (existingErr) {
      return NextResponse.json(
        { error: "서명 확인 중 오류가 발생했습니다." },
        { status: 500 },
      );
    }

    if (existing) {
      return NextResponse.json(
        { error: "이미 서명하셨습니다.", duplicate: true },
        { status: 409 },
      );
    }

    const safeName = sanitizeFilenamePart(rawName) || "서명자";
    const signatureFilename = `${safeName}-${cleanPhone}.png`;
    // Supabase Storage 키는 ASCII 안전 경로 사용, 다운로드 시 signature_filename(이름-전화번호.png)으로 제공
    const storagePath = `signatures/${cleanPhone}_${Date.now()}.png`;

    const { error: uploadError } = await supabaseAdmin.storage
      .from(BUCKET)
      .upload(storagePath, pngBuffer, {
        contentType: "image/png",
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: `서명 이미지 저장에 실패했습니다: ${uploadError.message}` },
        { status: 500 },
      );
    }

    const { error: insertError } = await supabaseAdmin.from(TABLE).insert([
      {
        name: rawName,
        phone: cleanPhone,
        is_over_14: true,
        privacy_agreed: true,
        third_party_agreed: true,
        signature_path: storagePath,
        signature_filename: signatureFilename,
      },
    ]);

    if (insertError) {
      // 실패 시 업로드된 스토리지 파일 정리
      await supabaseAdmin.storage.from(BUCKET).remove([storagePath]);

      if (insertError.code === "23505") {
        return NextResponse.json(
          { error: "이미 서명하셨습니다.", duplicate: true },
          { status: 409 },
        );
      }

      return NextResponse.json(
        { error: `서명 저장 중 오류가 발생했습니다: ${insertError.message}` },
        { status: 500 },
      );
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("POST /api/song-petition error:", err);
    return NextResponse.json(
      { error: "요청을 처리하는 중 오류가 발생했습니다." },
      { status: 500 },
    );
  }
}

// 관리자용: 개별 또는 전체 서명 삭제 (+ 스토리지 파일 정리)
export async function DELETE(req: NextRequest) {
  if (!isSongAdmin(req)) {
    return NextResponse.json(
      { error: "관리자 로그인이 필요합니다." },
      { status: 401 },
    );
  }

  const body = await req.json();

  if (body.id) {
    const { data: target } = await supabaseAdmin
      .from(TABLE)
      .select("signature_path")
      .eq("id", body.id)
      .maybeSingle();

    const { error } = await supabaseAdmin.from(TABLE).delete().eq("id", body.id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (target?.signature_path) {
      await supabaseAdmin.storage.from(BUCKET).remove([target.signature_path]);
    }

    return NextResponse.json({ success: true });
  }

  if (body.deleteAll) {
    const { data: allRows } = await supabaseAdmin
      .from(TABLE)
      .select("id, signature_path");

    const paths = (allRows ?? [])
      .map((r) => r.signature_path)
      .filter((p): p is string => typeof p === "string" && p.length > 0);

    const { error } = await supabaseAdmin
      .from(TABLE)
      .delete()
      .not("id", "is", null);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (paths.length > 0) {
      // 스토리지는 한 번에 100개씩 삭제
      for (let i = 0; i < paths.length; i += 100) {
        await supabaseAdmin.storage
          .from(BUCKET)
          .remove(paths.slice(i, i + 100));
      }
    }

    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: "Invalid request" }, { status: 400 });
}
