import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { isSongAdmin } from "@/lib/song-admin-auth";
import { createZip, type ZipEntry } from "@/lib/zip";

export const dynamic = "force-dynamic";

const BUCKET = "song-signatures";
const TABLE = "song_petitions";

interface PetitionRow {
  id: string;
  name: string;
  phone: string;
  is_over_14: boolean;
  privacy_agreed: boolean;
  third_party_agreed: boolean;
  signature_path: string;
  signature_filename: string;
  created_at: string;
}

async function downloadSignaturesInBatches(
  rows: PetitionRow[],
  batchSize = 10,
): Promise<Map<string, Uint8Array>> {
  const result = new Map<string, Uint8Array>();

  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);
    const downloaded = await Promise.all(
      batch.map(async (row) => {
        const { data: blob, error } = await supabaseAdmin.storage
          .from(BUCKET)
          .download(row.signature_path);
        if (error || !blob) return null;
        return {
          id: row.id,
          bytes: new Uint8Array(await blob.arrayBuffer()),
        };
      }),
    );

    for (const item of downloaded) {
      if (item) result.set(item.id, item.bytes);
    }
  }

  return result;
}

// PNG IHDR 헤더에서 실제 가로/세로 픽셀 크기 읽기
function getPngDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 24) return null;
  // PNG 시그니처 확인 (89 50 4E 47)
  if (
    bytes[0] !== 0x89 ||
    bytes[1] !== 0x50 ||
    bytes[2] !== 0x4e ||
    bytes[3] !== 0x47
  ) {
    return null;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint32(16, false);
  const height = view.getUint32(20, false);
  if (width === 0 || height === 0) return null;
  return { width, height };
}

async function buildXlsxWithImages(rows: PetitionRow[]): Promise<Uint8Array> {
  const imageMap = await downloadSignaturesInBatches(rows);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "송석준 의원실";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("탄핵반대 서명부", {
    views: [{ state: "frozen", ySplit: 3 }],
  });

  sheet.columns = [
    { key: "no", width: 8 },
    { key: "name", width: 16 },
    { key: "phone", width: 18 },
    { key: "signature", width: 28 },
    { key: "consent", width: 30 },
    { key: "created_at", width: 22 },
  ];

  const thinBorder: Partial<ExcelJS.Borders> = {
    top: { style: "thin", color: { argb: "FFD1D5DB" } },
    left: { style: "thin", color: { argb: "FFD1D5DB" } },
    bottom: { style: "thin", color: { argb: "FFD1D5DB" } },
    right: { style: "thin", color: { argb: "FFD1D5DB" } },
  };

  // Row 1: 제목 배너
  sheet.mergeCells("A1:F1");
  const titleCell = sheet.getCell("A1");
  titleCell.value = "조희대 대법원장 탄핵 반대 서명부 (사건번호 2026헌나1)";
  titleCell.font = { name: "맑은 고딕", size: 14, bold: true, color: { argb: "FFFFFFFF" } };
  titleCell.alignment = { vertical: "middle", horizontal: "center" };
  titleCell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFB91C1C" },
  };
  sheet.getRow(1).height = 34;

  // Row 2: 서명서 본문
  sheet.mergeCells("A2:F2");
  const bodyCell = sheet.getCell("A2");
  bodyCell.value =
    "사법부 수장을 탄핵해 재판을 마비시키는 것은 자유민주주의 국가에서는 있을 수 없는 야만적 폭거입니다. 국민은 물론 국제사회마저 경악하는 이 헌정 파괴를 더 이상 두고 볼 수 없습니다. 헌법재판소의 단호하고 즉각적인 탄핵 기각을 강력히 촉구하며 이에 서명합니다.";
  bodyCell.font = { name: "맑은 고딕", size: 10, color: { argb: "FF374151" } };
  bodyCell.alignment = {
    vertical: "middle",
    horizontal: "left",
    wrapText: true,
  };
  bodyCell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFF9FAFB" },
  };
  sheet.getRow(2).height = 46;

  // Row 3: 헤더
  const headerRow = sheet.getRow(3);
  headerRow.values = [
    "번호",
    "이름",
    "휴대전화 번호",
    "자필 서명",
    "개인정보 수집·이용 및 제3자 제공 동의",
    "서명일시",
  ];
  headerRow.height = 26;
  headerRow.eachCell((cell) => {
    cell.font = { name: "맑은 고딕", size: 10, bold: true, color: { argb: "FF111827" } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE5E7EB" },
    };
    cell.border = thinBorder;
  });

  // Row 4~: 서명 데이터 + 자필 서명 이미지 삽입
  rows.forEach((row, index) => {
    const excelRowNum = index + 4;
    const excelRow = sheet.getRow(excelRowNum);
    excelRow.height = 58;

    const consentText =
      row.privacy_agreed && row.third_party_agreed ? "동의" : "미동의";
    const dateText = new Date(row.created_at).toLocaleString("ko-KR", {
      timeZone: "Asia/Seoul",
    });

    excelRow.values = [
      rows.length - index,
      row.name,
      row.phone,
      "",
      consentText,
      dateText,
    ];

    excelRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      if (colNumber > 6) return;
      cell.font = { name: "맑은 고딕", size: 10, color: { argb: "FF111827" } };
      cell.alignment = { vertical: "middle", horizontal: "center" };
      cell.border = thinBorder;
      if (colNumber === 3) {
        cell.numFmt = "@";
      }
    });

    const imgBytes = imageMap.get(row.id);
    if (imgBytes) {
      const base64 = `data:image/png;base64,${Buffer.from(imgBytes).toString("base64")}`;
      const imageId = workbook.addImage({
        base64,
        extension: "png",
      });

      // 셀 크기(약 195 x 77 px) 안에 원본 가로/세로 비율을 유지해 중앙 배치
      const dims = getPngDimensions(imgBytes) ?? { width: 600, height: 240 };
      const cellW = 196;
      const cellH = 77;
      const maxW = 176;
      const maxH = 65;
      const scale = Math.min(maxW / dims.width, maxH / dims.height);
      const drawW = Math.round(dims.width * scale);
      const drawH = Math.round(dims.height * scale);

      const colOffset = Math.max(0.03, (cellW - drawW) / 2 / cellW);
      const rowOffset = Math.max(0.05, (cellH - drawH) / 2 / cellH);

      sheet.addImage(imageId, {
        tl: {
          col: 3 + colOffset,
          row: excelRowNum - 1 + rowOffset,
        } as ExcelJS.Anchor,
        ext: { width: drawW, height: drawH },
        editAs: "oneCell",
      });
    }
  });

  const buffer = await workbook.xlsx.writeBuffer();
  return new Uint8Array(buffer as ArrayBuffer);
}

export async function GET(req: NextRequest) {
  if (!isSongAdmin(req)) {
    return NextResponse.json(
      { error: "관리자 로그인이 필요합니다." },
      { status: 401 },
    );
  }

  const singleId = req.nextUrl.searchParams.get("id");
  const format = req.nextUrl.searchParams.get("format");

  // 개별 서명 이미지 다운로드 (파일명: 이름-전화번호.png)
  if (singleId) {
    const { data: row, error } = await supabaseAdmin
      .from(TABLE)
      .select("signature_path, signature_filename, name, phone")
      .eq("id", singleId)
      .maybeSingle();

    if (error || !row) {
      return NextResponse.json(
        { error: "서명 정보를 찾을 수 없습니다." },
        { status: 404 },
      );
    }

    const { data: fileBlob, error: dlError } = await supabaseAdmin.storage
      .from(BUCKET)
      .download(row.signature_path);

    if (dlError || !fileBlob) {
      return NextResponse.json(
        { error: "서명 이미지를 불러오지 못했습니다." },
        { status: 500 },
      );
    }

    const bytes = new Uint8Array(await fileBlob.arrayBuffer());
    const filename = row.signature_filename || `${row.name}-${row.phone}.png`;
    const encoded = encodeURIComponent(filename);

    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `attachment; filename="signature.png"; filename*=UTF-8''${encoded}`,
        "Cache-Control": "no-store",
      },
    });
  }

  const { data: rows, error } = await supabaseAdmin
    .from(TABLE)
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const typedRows = (rows ?? []) as PetitionRow[];

  if (typedRows.length === 0) {
    return NextResponse.json(
      { error: "다운로드할 서명 데이터가 없습니다." },
      { status: 404 },
    );
  }

  const today = new Date().toISOString().split("T")[0];

  // 이미지 포함 엑셀(.xlsx) 다운로드
  if (format === "xlsx") {
    const xlsxBytes = await buildXlsxWithImages(typedRows);
    const xlsxBody = new Uint8Array(xlsxBytes);
    const xlsxFilename = `탄핵반대_서명부_이미지포함_${today}.xlsx`;
    const encodedXlsxName = encodeURIComponent(xlsxFilename);

    return new NextResponse(xlsxBody, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="petitions_${today}.xlsx"; filename*=UTF-8''${encodedXlsxName}`,
        "Cache-Control": "no-store",
      },
    });
  }

  // 전체 서명 이미지 ZIP 일괄 다운로드
  const imageMap = await downloadSignaturesInBatches(typedRows);
  const entries: ZipEntry[] = [];
  const usedNames = new Set<string>();

  for (const row of typedRows) {
    const data = imageMap.get(row.id);
    if (!data) continue;

    let filename = row.signature_filename || `${row.name}-${row.phone}.png`;
    if (usedNames.has(filename)) {
      const base = filename.replace(/\.png$/i, "");
      let n = 2;
      while (usedNames.has(`${base}_${n}.png`)) n++;
      filename = `${base}_${n}.png`;
    }
    usedNames.add(filename);

    entries.push({
      filename,
      data,
      date: row.created_at ? new Date(row.created_at) : new Date(),
    });
  }

  const zipBytes = createZip(entries);
  const zipBody = new Uint8Array(zipBytes);
  const zipFilename = `탄핵반대_서명이미지_${today}.zip`;
  const encodedZipName = encodeURIComponent(zipFilename);

  return new NextResponse(zipBody, {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="signatures_${today}.zip"; filename*=UTF-8''${encodedZipName}`,
      "Cache-Control": "no-store",
    },
  });
}
