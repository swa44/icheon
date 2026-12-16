"use client";

import { useState } from "react";
import Link from "next/link";
import SignaturePadModal from "./SignaturePadModal";

export default function PetitionPage() {
  const [isOver14, setIsOver14] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null);
  const [isPadOpen, setIsPadOpen] = useState(false);

  const [privacyAgreed, setPrivacyAgreed] = useState(false);
  const [thirdPartyAgreed, setThirdPartyAgreed] = useState(false);
  const [openAccordion, setOpenAccordion] = useState<"privacy" | "thirdParty" | null>(
    null,
  );

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);

  const allRequiredAgreed = privacyAgreed && thirdPartyAgreed;

  const handleToggleAllConsent = () => {
    const next = !allRequiredAgreed;
    setPrivacyAgreed(next);
    setThirdPartyAgreed(next);
  };

  const handlePhoneChange = (value: string) => {
    const digitsOnly = value.replace(/\D/g, "").slice(0, 11);
    setPhone(digitsOnly);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!isOver14) {
      setErrorMsg("만 14세 이상 본인 확인 항목에 체크해 주세요.");
      return;
    }
    if (name.trim().length < 2) {
      setErrorMsg("이름을 2글자 이상 입력해 주세요.");
      return;
    }
    if (!/^01[016789]\d{7,8}$/.test(phone)) {
      setErrorMsg("휴대전화 번호를 정확히 입력해 주세요. (하이픈 없이 숫자만)");
      return;
    }
    if (!signatureDataUrl) {
      setErrorMsg("자필 서명을 입력해 주세요.");
      return;
    }
    if (!privacyAgreed || !thirdPartyAgreed) {
      setErrorMsg("개인정보 수집·이용 및 제3자 제공 동의에 모두 체크해 주세요.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/song-petition", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone,
          isOver14,
          privacyAgreed,
          thirdPartyAgreed,
          signatureDataUrl,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorMsg(data.error || "서명 제출에 실패했습니다. 다시 시도해 주세요.");
        return;
      }

      setSubmitted(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setErrorMsg("네트워크 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    const shareText =
      "조희대 대법원장 탄핵 반대 서명운동에 함께해 주세요. (송석준 의원실)";

    if (navigator.share) {
      try {
        await navigator.share({
          title: "대법원장 탄핵 반대 서명운동",
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch {
        // 사용자 취소 등 무시 후 클립보드 fallback 생략
        return;
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      alert(`아래 주소를 복사해 공유해 주세요.\n${shareUrl}`);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-screen flex flex-col bg-gray-50">
        <main className="flex-1 flex flex-col items-center justify-center px-6 py-12">
          <div className="w-full max-w-md bg-white rounded-3xl shadow-md border border-gray-100 p-8 text-center">
            <div className="w-20 h-20 bg-[#c8102e] text-white rounded-full flex items-center justify-center mb-6 text-4xl mx-auto shadow-lg">
              <i className="fas fa-check"></i>
            </div>
            <h2 className="text-2xl font-extrabold mb-3 text-gray-900">
              서명이 완료되었습니다
            </h2>
            <p className="text-gray-600 text-sm leading-relaxed mb-8 break-keep">
              자유민주주의와 사법부 독립을 지키는 뜻에 함께해 주셔서 진심으로
              감사드립니다.
              <br />
              소중한 서명은 헌법재판소에 정확히 전달하겠습니다.
            </p>

            <div className="space-y-3">
              <button
                type="button"
                onClick={handleShare}
                className="w-full py-3.5 rounded-2xl font-bold text-white bg-[#1e293b] hover:bg-[#0f172a] transition-colors border-0 flex items-center justify-center gap-2"
              >
                <i className="fas fa-share-nodes"></i>
                {copied ? "링크가 복사되었습니다!" : "주변에 서명운동 공유하기"}
              </button>

              <Link
                href="/song"
                className="w-full py-3.5 rounded-2xl font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors no-underline flex items-center justify-center gap-2"
              >
                <i className="fas fa-home"></i>
                홈으로 돌아가기
              </Link>
            </div>
          </div>
        </main>

        <BottomNav />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f5f7]">
      <main className="pb-28">
        {/* 상단 히어로 배너 */}
        <div
          className="text-white px-5 pt-5 pb-8 rounded-b-[28px] shadow-md"
          style={{
            backgroundImage:
              "linear-gradient(135deg, #161b26 0%, #2b141a 55%, #7f1222 100%)",
          }}
        >
          <div className="flex items-center justify-between mb-5">
            <Link
              href="/song"
              className="inline-flex items-center gap-1.5 text-white/80 hover:text-white text-sm font-medium no-underline"
            >
              <i className="fas fa-arrow-left text-xs"></i>
              홈으로
            </Link>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-white/10 border border-white/15 text-red-200">
              <i className="fas fa-file-signature text-[11px]"></i>
              사건번호 2026헌나1
            </span>
          </div>

          <h1 className="text-2xl sm:text-[28px] font-extrabold text-white leading-snug mb-2 break-keep">
            조희대 대법원장
            <br />
            탄핵 반대 서명서
          </h1>
          <p className="text-white/75 text-xs sm:text-sm m-0 break-keep">
            자유민주주의와 삼권분립 수호를 위해 국민 여러분의 뜻을 모아 주세요.
          </p>
        </div>

        <div className="px-4 -mt-4 space-y-4">
          {/* 서명서 본문 카드 */}
          <section className="bg-white rounded-2xl shadow-sm border border-gray-200/80 p-5">
            <div className="flex items-center gap-2 mb-3">
              <span className="w-7 h-7 rounded-lg bg-red-50 text-[#c8102e] flex items-center justify-center text-sm">
                <i className="fas fa-scroll"></i>
              </span>
              <h2 className="text-base font-extrabold text-gray-900 m-0">
                서명서 본문
              </h2>
            </div>

            <p className="text-[14.5px] text-gray-700 leading-relaxed break-keep mb-4">
              사법부 수장을 탄핵해 재판을 마비시키는 것은 자유민주주의 국가에서는
              있을 수 없는 야만적 폭거입니다. 국민은 물론 국제사회마저 경악하는
              이 헌정 파괴를 더 이상 두고 볼 수 없습니다. 헌법재판소의 단호하고
              즉각적인 탄핵 기각을 강력히 촉구하며 이에 서명합니다.
            </p>

            <div className="pt-3 border-t border-gray-100 space-y-1.5 text-xs sm:text-sm">
              <div className="flex items-center justify-between">
                <span className="text-gray-400 font-medium">제출처</span>
                <span className="text-gray-900 font-bold">헌법재판소</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-400 font-medium">주최</span>
                <span className="text-gray-900 font-bold">송석준 의원실</span>
              </div>
            </div>
          </section>

          {/* 서명 참여 폼 카드 */}
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl shadow-sm border border-gray-200/80 p-5 space-y-6"
          >
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h2 className="text-lg font-extrabold text-gray-900 m-0">
                서명 참여
              </h2>
              <span className="text-xs text-[#c8102e] font-semibold">
                모든 항목 필수
              </span>
            </div>

            {/* 만 14세 이상 본인 확인 */}
            <div>
              <label
                className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors select-none ${
                  isOver14
                    ? "bg-red-50/70 border-[#c8102e]/50"
                    : "bg-gray-50 border-gray-200"
                }`}
              >
                <input
                  type="checkbox"
                  checked={isOver14}
                  onChange={(e) => setIsOver14(e.target.checked)}
                  className="mt-0.5 w-5 h-5 accent-[#c8102e] shrink-0 cursor-pointer"
                />
                <div>
                  <span className="block text-sm font-bold text-gray-900">
                    (필수) 만 14세 이상이며 본인이 직접 서명합니다
                  </span>
                  <span className="block text-xs text-gray-500 mt-0.5">
                    만 14세 이상만 참여할 수 있습니다.
                  </span>
                </div>
              </label>
            </div>

            {/* Step 1: 이름과 휴대전화 */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#c8102e] text-white text-xs font-extrabold flex items-center justify-center">
                  1
                </span>
                <h3 className="text-base font-extrabold text-gray-900 m-0">
                  이름과 휴대전화
                </h3>
              </div>

              <div>
                <label
                  htmlFor="petition-name"
                  className="block text-xs font-bold text-gray-700 mb-1.5"
                >
                  이름
                </label>
                <input
                  id="petition-name"
                  type="text"
                  autoComplete="name"
                  placeholder="이름을 입력해 주세요"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={50}
                  className="w-full px-4 py-3 text-[15px] bg-white border border-gray-300 rounded-xl focus:outline-none focus:border-[#c8102e] focus:ring-2 focus:ring-[#c8102e]/15 transition-all"
                />
              </div>

              <div>
                <label
                  htmlFor="petition-phone"
                  className="block text-xs font-bold text-gray-700 mb-1.5"
                >
                  휴대전화 번호
                </label>
                <input
                  id="petition-phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  placeholder="01012345678"
                  value={phone}
                  onChange={(e) => handlePhoneChange(e.target.value)}
                  maxLength={11}
                  className="w-full px-4 py-3 text-[15px] bg-white border border-gray-300 rounded-xl focus:outline-none focus:border-[#c8102e] focus:ring-2 focus:ring-[#c8102e]/15 transition-all"
                />
                <p className="text-xs text-gray-400 mt-1.5 mb-0">
                  하이픈(-) 없이 숫자만 입력해 주세요.
                </p>
              </div>
            </div>

            <hr className="border-gray-100 my-0" />

            {/* Step 2: 자필 서명 */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-[#c8102e] text-white text-xs font-extrabold flex items-center justify-center">
                    2
                  </span>
                  <h3 className="text-base font-extrabold text-gray-900 m-0">
                    자필 서명
                  </h3>
                </div>
                {signatureDataUrl && (
                  <button
                    type="button"
                    onClick={() => setIsPadOpen(true)}
                    className="text-xs font-bold text-[#c8102e] bg-transparent border-0 p-1 hover:underline"
                  >
                    다시 서명하기
                  </button>
                )}
              </div>

              <p className="text-xs text-gray-500 m-0">
                본인이 직접 서명해 주세요.
              </p>

              {signatureDataUrl ? (
                <button
                  type="button"
                  onClick={() => setIsPadOpen(true)}
                  className="w-full rounded-xl border-2 border-[#c8102e]/40 bg-white p-3 overflow-hidden text-center hover:border-[#c8102e] transition-colors"
                >
                  <img
                    src={signatureDataUrl}
                    alt="입력한 자필 서명 미리보기"
                    className="w-full max-h-40 object-contain mx-auto"
                  />
                  <span className="inline-block mt-2 text-xs text-gray-500 font-medium">
                    <i className="fas fa-pen mr-1"></i>
                    수정하려면 서명 영역을 다시 눌러주세요
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsPadOpen(true)}
                  className="w-full py-9 px-4 rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 hover:bg-red-50/40 hover:border-[#c8102e]/50 transition-colors flex flex-col items-center justify-center gap-1.5"
                >
                  <span className="w-11 h-11 rounded-full bg-white shadow-sm border border-gray-200 flex items-center justify-center text-[#c8102e] text-lg mb-1">
                    <i className="fas fa-pen-nib"></i>
                  </span>
                  <span className="text-sm font-extrabold text-gray-900">
                    여기를 눌러 서명하기
                  </span>
                  <span className="text-xs text-gray-500">
                    화면 전체가 서명 칸으로 바뀝니다
                  </span>
                </button>
              )}
            </div>

            <hr className="border-gray-100 my-0" />

            {/* Step 3: 개인정보 수집 및 이용, 제3자 제공 동의 */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#c8102e] text-white text-xs font-extrabold flex items-center justify-center">
                  3
                </span>
                <h3 className="text-base font-extrabold text-gray-900 m-0">
                  개인정보 동의
                </h3>
              </div>

              {/* 전체 동의 */}
              <label
                className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors select-none ${
                  allRequiredAgreed
                    ? "bg-red-50/60 border-[#c8102e]/50"
                    : "bg-gray-50 border-gray-200"
                }`}
              >
                <input
                  type="checkbox"
                  checked={allRequiredAgreed}
                  onChange={handleToggleAllConsent}
                  className="mt-0.5 w-5 h-5 accent-[#c8102e] shrink-0 cursor-pointer"
                />
                <div>
                  <span className="block text-sm font-extrabold text-gray-900">
                    필수 항목에 모두 동의합니다
                  </span>
                  <span className="block text-xs text-gray-500 mt-0.5">
                    아래 각 항목의 안내를 확인하고 선택할 수 있습니다.
                  </span>
                </div>
              </label>

              {/* 개별 항목 1: 개인정보 수집 및 이용 동의 */}
              <div className="border border-gray-200 rounded-xl overflow-hidden">
                <div className="flex items-center justify-between px-3.5 py-3 bg-white">
                  <label className="flex items-center gap-2.5 cursor-pointer select-none flex-1">
                    <input
                      type="checkbox"
                      checked={privacyAgreed}
                      onChange={(e) => setPrivacyAgreed(e.target.checked)}
                      className="w-4 h-4 accent-[#c8102e] shrink-0 cursor-pointer"
                    />
                    <span className="text-xs sm:text-sm font-semibold text-gray-800">
                      [필수] 1. 개인정보 수집 및 이용 동의
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenAccordion(
                        openAccordion === "privacy" ? null : "privacy",
                      )
                    }
                    className="text-gray-400 hover:text-gray-700 px-2 py-1 bg-transparent border-0 text-xs"
                    aria-label="개인정보 수집 및 이용 동의 내용 보기"
                  >
                    <i
                      className={`fas fa-chevron-down transition-transform ${
                        openAccordion === "privacy" ? "rotate-180" : ""
                      }`}
                    ></i>
                  </button>
                </div>
                {openAccordion === "privacy" && (
                  <div className="px-4 py-3 bg-gray-50 border-t border-gray-200 text-xs text-gray-600 leading-relaxed space-y-1">
                    <p className="m-0">
                      - 수집 및 이용하는 개인정보 항목 : 이름, 휴대전화 번호, 자필 서명
                    </p>
                    <p className="m-0">
                      - 수집 및 이용 목적 : 탄핵 반대 서명부 작성, 중복 서명 확인, 문의 응대, 관련 공지
                    </p>
                    <p className="m-0">
                      - 보유 및 이용기간 : 헌법재판소 결정 선고일부터 30일 이내에 파기
                    </p>
                  </div>
                )}
              </div>

              {/* 개별 항목 2: 개인정보 제3자 제공 동의 */}
              <div className="border border-gray-200 rounded-xl overflow-hidden">
                <div className="flex items-center justify-between px-3.5 py-3 bg-white">
                  <label className="flex items-center gap-2.5 cursor-pointer select-none flex-1">
                    <input
                      type="checkbox"
                      checked={thirdPartyAgreed}
                      onChange={(e) => setThirdPartyAgreed(e.target.checked)}
                      className="w-4 h-4 accent-[#c8102e] shrink-0 cursor-pointer"
                    />
                    <span className="text-xs sm:text-sm font-semibold text-gray-800">
                      [필수] 2. 개인정보 제3자 제공 동의
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenAccordion(
                        openAccordion === "thirdParty" ? null : "thirdParty",
                      )
                    }
                    className="text-gray-400 hover:text-gray-700 px-2 py-1 bg-transparent border-0 text-xs"
                    aria-label="개인정보 제3자 제공 동의 내용 보기"
                  >
                    <i
                      className={`fas fa-chevron-down transition-transform ${
                        openAccordion === "thirdParty" ? "rotate-180" : ""
                      }`}
                    ></i>
                  </button>
                </div>
                {openAccordion === "thirdParty" && (
                  <div className="px-4 py-3 bg-gray-50 border-t border-gray-200 text-xs text-gray-600 leading-relaxed space-y-1">
                    <p className="m-0">- 제공받는 자 : 헌법재판소</p>
                    <p className="m-0">
                      - 제공받는 자의 이용 목적 : 2026헌나1 사건에 대한 국민 의견 접수
                    </p>
                    <p className="m-0">
                      - 제공하는 항목 : 이름, 휴대전화 번호, 자필 서명
                    </p>
                    <p className="m-0">
                      - 제공받는 자의 보유 및 이용기간 : 헌법재판소의 기록 보존 기준에 따름
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* 에러 메시지 */}
            {errorMsg && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-semibold flex items-center gap-2"
              >
                <i className="fas fa-circle-exclamation shrink-0"></i>
                <span>{errorMsg}</span>
              </div>
            )}

            {/* 제출 버튼 */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-4 rounded-2xl font-extrabold text-base text-white shadow-lg transition-all border-0 disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              style={{
                backgroundImage:
                  "linear-gradient(to right, #b30e29, #e61e2b)",
                backgroundColor: "#c8102e",
              }}
            >
              {isSubmitting ? (
                <>
                  <i className="fas fa-spinner fa-spin"></i>
                  서명 제출 중...
                </>
              ) : (
                <>
                  <i className="fas fa-file-signature"></i>
                  서명 보내기
                </>
              )}
            </button>
          </form>
        </div>
      </main>

      {/* 전체화면 자필 서명 모달 */}
      <SignaturePadModal
        isOpen={isPadOpen}
        onClose={() => setIsPadOpen(false)}
        onConfirm={(dataUrl) => {
          setSignatureDataUrl(dataUrl);
          setIsPadOpen(false);
          setErrorMsg(null);
        }}
      />

      <BottomNav />
    </div>
  );
}

function BottomNav() {
  return (
    <header>
      <nav>
        <Link href="/song" aria-label="홈">
          <i className="fas fa-home icon"></i>
          <span>홈</span>
        </Link>
        <Link href="/song/1_one" aria-label="송석준 소개">
          <i className="fas fa-user icon"></i>
          <span>송석준</span>
        </Link>
        <Link href="/song/2_two" aria-label="의정보고 보기">
          <i className="fas fa-clipboard-list icon"></i>
          <span>의정보고</span>
        </Link>
        <Link href="/song/4_four" aria-label="지역주요사업 보기">
          <i className="fas fa-map-marked-alt icon"></i>
          <span>지역주요사업</span>
        </Link>
        <Link href="/song/3_three" aria-label="영상 보기">
          <i className="fas fa-play-circle icon"></i>
          <span>영상보기</span>
        </Link>
      </nav>
    </header>
  );
}
