"use client";

import { useEffect, useState } from "react";

interface PetitionItem {
  id: string;
  name: string;
  phone: string;
  is_over_14: boolean;
  privacy_agreed: boolean;
  third_party_agreed: boolean;
  signature_path: string;
  signature_filename: string;
  signature_url: string | null;
  created_at: string;
}

const DELETE_ALL_PHRASE = "전체 삭제";

export function SongPetitionAdmin() {
  const [petitions, setPetitions] = useState<PetitionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [downloadingXlsx, setDownloadingXlsx] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [deleteAllText, setDeleteAllText] = useState("");
  const [deletingAll, setDeletingAll] = useState(false);

  const fetchPetitions = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/song-petition", {
        cache: "no-store",
        headers: { Pragma: "no-cache" },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "서명 목록을 불러오지 못했습니다.");
      }
      const data = await res.json();
      setPetitions(data.petitions ?? []);
    } catch (err) {
      console.error(err);
      alert(
        err instanceof Error
          ? err.message
          : "서명 목록을 불러오는 중 오류가 발생했습니다.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPetitions();
  }, []);

  const filtered = petitions.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.phone.includes(q.replace(/\D/g, "") || q)
    );
  });

  const downloadCSV = () => {
    if (petitions.length === 0) {
      alert("다운로드할 서명 데이터가 없습니다.");
      return;
    }

    const headers = [
      "번호",
      "이름",
      "휴대전화 번호",
      "만14세이상",
      "개인정보수집동의",
      "제3자제공동의",
      "서명파일명",
      "서명일시",
    ];

    const rows = petitions.map((p, idx) => [
      petitions.length - idx,
      `"${p.name.replace(/"/g, '""')}"`,
      `="${p.phone}"`,
      p.is_over_14 ? "동의" : "미동의",
      p.privacy_agreed ? "동의" : "미동의",
      p.third_party_agreed ? "동의" : "미동의",
      `"${(p.signature_filename || `${p.name}-${p.phone}.png`).replace(/"/g, '""')}"`,
      `"${new Date(p.created_at).toLocaleString("ko-KR")}"`,
    ]);

    const BOM = "\uFEFF";
    const csvContent =
      BOM + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute(
      "download",
      `탄핵반대_서명명부_${new Date().toISOString().split("T")[0]}.csv`,
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const downloadXlsx = async () => {
    if (petitions.length === 0) {
      alert("다운로드할 서명 데이터가 없습니다.");
      return;
    }

    setDownloadingXlsx(true);
    try {
      const res = await fetch("/api/song-petition/export?format=xlsx", {
        cache: "no-store",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "엑셀 다운로드에 실패했습니다.");
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute(
        "download",
        `탄핵반대_서명부_이미지포함_${new Date().toISOString().split("T")[0]}.xlsx`,
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      alert(
        err instanceof Error
          ? err.message
          : "이미지 포함 엑셀 다운로드 중 오류가 발생했습니다.",
      );
    } finally {
      setDownloadingXlsx(false);
    }
  };

  const downloadAllZip = async () => {
    if (petitions.length === 0) {
      alert("다운로드할 서명 이미지가 없습니다.");
      return;
    }

    setDownloadingZip(true);
    try {
      const res = await fetch("/api/song-petition/export", {
        cache: "no-store",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "ZIP 다운로드에 실패했습니다.");
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute(
        "download",
        `탄핵반대_서명이미지_${new Date().toISOString().split("T")[0]}.zip`,
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      alert(
        err instanceof Error
          ? err.message
          : "서명 이미지 일괄 다운로드 중 오류가 발생했습니다.",
      );
    } finally {
      setDownloadingZip(false);
    }
  };

  const handleDelete = async (item: PetitionItem) => {
    if (!confirm(`${item.name} (${item.phone}) 서명을 삭제하시겠습니까?`))
      return;

    try {
      const res = await fetch("/api/song-petition", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id }),
      });
      if (!res.ok) throw new Error("삭제 실패");
      fetchPetitions();
    } catch {
      alert("삭제 중 오류가 발생했습니다.");
    }
  };

  const handleDeleteAll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deleteAllText.trim() !== DELETE_ALL_PHRASE || deletingAll) return;

    setDeletingAll(true);
    try {
      const res = await fetch("/api/song-petition", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deleteAll: true }),
      });
      if (!res.ok) throw new Error("전체 삭제 실패");
      setDeleteAllText("");
      alert("모든 서명이 삭제되었습니다.");
      fetchPetitions();
    } catch {
      alert("삭제 중 오류가 발생했습니다.");
    } finally {
      setDeletingAll(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
        <h2 className="text-2xl font-bold text-gray-800 m-0">
          탄핵반대 서명 ({petitions.length}명)
        </h2>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={fetchPetitions}
            className="bg-gray-200 text-gray-700 px-3 py-2 rounded-lg font-bold hover:bg-gray-300 flex items-center gap-1.5 text-sm border-0"
          >
            <i className="fas fa-rotate-right"></i> 새로고침
          </button>
          <button
            type="button"
            onClick={downloadXlsx}
            disabled={downloadingXlsx}
            className="bg-emerald-700 text-white px-4 py-2 rounded-lg font-bold hover:bg-emerald-800 flex items-center gap-2 text-sm border-0 disabled:opacity-50"
          >
            <i
              className={`fas ${downloadingXlsx ? "fa-spinner fa-spin" : "fa-file-excel"}`}
            ></i>
            {downloadingXlsx ? "엑셀 생성 중..." : "엑셀(.xlsx, 서명 포함)"}
          </button>
          <button
            type="button"
            onClick={downloadCSV}
            className="bg-green-600 text-white px-4 py-2 rounded-lg font-bold hover:bg-green-700 flex items-center gap-2 text-sm border-0"
          >
            <i className="fas fa-file-csv"></i> CSV 명부
          </button>
          <button
            type="button"
            onClick={downloadAllZip}
            disabled={downloadingZip}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg font-bold hover:bg-blue-700 flex items-center gap-2 text-sm border-0 disabled:opacity-50"
          >
            <i
              className={`fas ${downloadingZip ? "fa-spinner fa-spin" : "fa-file-zipper"}`}
            ></i>
            {downloadingZip ? "압축 중..." : "서명 이미지 ZIP"}
          </button>
        </div>
      </div>

      {/* 검색창 */}
      <div className="mb-4">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="이름 또는 전화번호로 검색..."
          className="w-full max-w-sm border border-gray-300 rounded-lg px-3.5 py-2 text-sm bg-white focus:outline-none focus:border-[#e61e2b]"
        />
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-gray-200 py-16 text-center text-gray-500">
          <i className="fas fa-spinner fa-spin mr-2"></i>
          서명 목록을 불러오는 중입니다...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 py-16 text-center text-gray-500">
          {petitions.length === 0
            ? "접수된 서명이 없습니다."
            : "검색 결과가 없습니다."}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="bg-white p-4 rounded-xl shadow-sm border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-32 h-16 rounded-lg border border-gray-200 bg-gray-50 flex items-center justify-center overflow-hidden shrink-0">
                  {item.signature_url ? (
                    <img
                      src={item.signature_url}
                      alt={`${item.name} 자필 서명`}
                      className="w-full h-full object-contain bg-white"
                    />
                  ) : (
                    <span className="text-xs text-gray-400">미리보기 없음</span>
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-gray-900 text-base">
                      {item.name}
                    </span>
                    <span className="text-sm text-gray-700 font-mono">
                      {item.phone}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1 mb-0 truncate">
                    파일명: {item.signature_filename}
                  </p>
                  <p className="text-xs text-gray-400 mt-0.5 mb-0">
                    {new Date(item.created_at).toLocaleString("ko-KR")}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={`/api/song-petition/export?id=${encodeURIComponent(item.id)}`}
                  className="px-3 py-1.5 text-xs bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 font-semibold no-underline inline-flex items-center gap-1"
                >
                  <i className="fas fa-download"></i>
                  PNG 저장
                </a>
                <button
                  type="button"
                  onClick={() => handleDelete(item)}
                  className="px-3 py-1.5 text-xs bg-red-50 text-red-600 rounded-lg hover:bg-red-100 font-semibold border-0"
                >
                  삭제
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 전체 삭제: 실수 방지를 위해 목록 아래에 분리하고 문구 입력을 요구 */}
      {!loading && petitions.length > 0 && (
        <form
          onSubmit={handleDeleteAll}
          className="mt-12 bg-white p-[20px] rounded-xl border-[1px] border-red-200"
        >
          <h3 className="text-base font-extrabold text-gray-900 m-0">
            전체 서명 삭제
          </h3>
          <p
            id="delete-all-hint"
            className="text-sm text-gray-600 mt-1 mb-[12px] break-keep"
          >
            서명 {petitions.length}건과 서명 이미지를 모두 삭제하며 되돌릴 수
            없습니다. 계속하려면 &lsquo;{DELETE_ALL_PHRASE}&rsquo;를 입력해
            주세요.
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={deleteAllText}
              onChange={(e) => setDeleteAllText(e.target.value)}
              placeholder={DELETE_ALL_PHRASE}
              aria-label="전체 삭제 확인 문구"
              aria-describedby="delete-all-hint"
              autoComplete="off"
              className="w-full sm:w-64 border-[1px] border-gray-400 rounded-lg px-3.5 py-2 text-base focus:outline-none focus:border-red-600"
            />
            <button
              type="submit"
              disabled={
                deleteAllText.trim() !== DELETE_ALL_PHRASE || deletingAll
              }
              className="bg-red-600 text-white px-[16px] py-2 rounded-lg font-bold text-sm border-0 hover:bg-red-700 disabled:bg-gray-200 disabled:text-gray-500 disabled:cursor-not-allowed"
            >
              {deletingAll ? "삭제 중..." : "모두 삭제"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
