"use client";

import { useState } from "react";
import Link from "next/link";
import SignaturePadModal from "./SignaturePadModal";

// 주의: 이 사이트는 Bootstrap을 함께 불러온다. p-3~5, m-3~5, gap-3~5, border 등은
// Bootstrap의 !important 규칙이 덮어써 여백이 커지므로 p-[16px]처럼 값을 직접 지정한다.

type FieldName = "name" | "phone" | "signature" | "consent";
type FieldErrors = Partial<Record<FieldName, string>>;

const FIELD_IDS: Record<FieldName, string> = {
  name: "petition-name",
  phone: "petition-phone",
  signature: "petition-signature",
  consent: "petition-consent",
};

const PETITION_INFO = [
  { label: "사건번호", value: "2026헌나1" },
  { label: "제출처", value: "헌법재판소" },
  { label: "주최", value: "송석준 의원실" },
];

const INPUT_CLASS =
  "w-full px-[16px] py-[12px] text-[17px] text-gray-900 bg-white border-[1px] border-gray-400 placeholder:text-gray-500 rounded-xl focus:outline-none focus:border-[#c8102e] focus:ring-2 focus:ring-[#c8102e]/15 aria-[invalid=true]:border-red-600 transition-all";

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p
      id={id}
      role="alert"
      className="m-0 pt-2 text-sm font-semibold text-red-700"
    >
      {message}
    </p>
  );
}

function StepHeading({ step, title }: { step: number; title: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-7 h-7 rounded-full bg-[#c8102e] text-white text-sm font-extrabold flex items-center justify-center shrink-0">
        {step}
      </span>
      <h3 className="text-lg font-extrabold text-gray-900 m-0">{title}</h3>
    </div>
  );
}

interface ConsentItemProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  isOpen: boolean;
  onToggle: () => void;
  detailId: string;
  details: string[];
}

function ConsentItem({
  label,
  checked,
  onChange,
  isOpen,
  onToggle,
  detailId,
  details,
}: ConsentItemProps) {
  return (
    <div className="border-[1px] border-gray-200 rounded-xl overflow-hidden">
      <div className="flex items-stretch justify-between bg-white">
        <label className="flex items-center gap-[12px] pl-[16px] py-[14px] cursor-pointer select-none flex-1 min-w-0">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => onChange(e.target.checked)}
            className="w-6 h-6 accent-[#c8102e] shrink-0 cursor-pointer"
          />
          <span className="text-[15px] leading-snug font-semibold text-gray-800 break-keep">
            {label}
          </span>
        </label>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isOpen}
          aria-controls={detailId}
          aria-label={`${label} 내용 ${isOpen ? "닫기" : "보기"}`}
          className="min-h-12 px-[16px] text-sm font-bold text-gray-900 underline underline-offset-4 shrink-0 bg-transparent hover:bg-gray-50 border-0 transition-colors"
        >
          {isOpen ? "닫기" : "내용 보기"}
        </button>
      </div>
      <div
        id={detailId}
        hidden={!isOpen}
        className="px-[16px] py-[14px] bg-gray-50 border-t border-gray-200 text-sm text-gray-700 leading-relaxed space-y-1.5 break-keep"
      >
        {details.map((detail) => (
          <p key={detail} className="mb-0">
            - {detail}
          </p>
        ))}
      </div>
    </div>
  );
}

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
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);

  const allRequiredAgreed = isOver14 && privacyAgreed && thirdPartyAgreed;

  const clearFieldError = (field: FieldName) => {
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const handleToggleAllConsent = () => {
    const next = !allRequiredAgreed;
    setIsOver14(next);
    setPrivacyAgreed(next);
    setThirdPartyAgreed(next);
    clearFieldError("consent");
  };

  const handlePhoneChange = (value: string) => {
    // 하이픈이나 국가번호(+82)가 포함된 붙여넣기·자동완성도 숫자만 남겨 처리
    const digitsOnly = value
      .replace(/\D/g, "")
      .replace(/^820?1/, "01")
      .slice(0, 11);
    setPhone(digitsOnly);
    clearFieldError("phone");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const errors: FieldErrors = {};
    if (name.trim().length < 2) {
      errors.name = "이름을 2글자 이상 입력해 주세요.";
    }
    if (!/^01[016789]\d{7,8}$/.test(phone)) {
      errors.phone = "휴대전화 번호를 정확히 입력해 주세요.";
    }
    if (!signatureDataUrl) {
      errors.signature = "자필 서명을 입력해 주세요.";
    }
    if (!allRequiredAgreed) {
      errors.consent = "필수 항목 3개에 모두 체크해 주세요.";
    }
    setFieldErrors(errors);

    const firstInvalid = (Object.keys(FIELD_IDS) as FieldName[]).find(
      (field) => errors[field],
    );
    if (firstInvalid) {
      const target = document.getElementById(FIELD_IDS[firstInvalid]);
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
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
          <div className="w-full max-w-md bg-white rounded-3xl shadow-md p-8 text-center">
            <div className="w-20 h-20 bg-[#c8102e] text-white rounded-full flex items-center justify-center mb-6 text-4xl mx-auto shadow-lg">
              <i className="fas fa-check"></i>
            </div>
            <h2 className="text-2xl font-extrabold mb-[12px] text-gray-900">
              서명이 완료되었습니다
            </h2>
            <p className="text-gray-700 text-base leading-relaxed mb-8 break-keep">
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
          className="text-white px-[20px] pt-[12px] pb-12"
          style={{
            backgroundImage:
              "linear-gradient(135deg, #161b26 0%, #2b141a 55%, #7f1222 100%)",
          }}
        >
          <Link
            href="/song"
            className="inline-flex items-center gap-2 min-h-11 text-white/65 hover:text-white text-[15px] font-medium no-underline"
          >
            <i className="fas fa-arrow-left text-sm"></i>
            홈으로
          </Link>

          <h1 className="text-center text-[38px] font-extrabold tracking-tight text-white leading-[1.2] mt-[10px] mb-[16px] break-keep">
            조희대 대법원장
            <br />
            탄핵 반대 서명서
          </h1>
          <p className="text-center text-white/75 text-base leading-[1.35] m-0 break-keep">
            자유민주주의와 삼권분립 수호를 위해
            <br />
            국민 여러분의 뜻을 모아 주세요.
          </p>
        </div>

        <div className="relative px-[16px] -mt-6 space-y-5">
          {/* 서명서 본문 카드 */}
          <section className="bg-white rounded-2xl shadow-sm p-[20px] sm:p-6">
            <div className="flex items-center gap-2 mb-[14px]">
              <span className="w-8 h-8 rounded-lg bg-red-50 text-[#c8102e] flex items-center justify-center text-sm shrink-0">
                <i className="fas fa-scroll"></i>
              </span>
              <h2 className="text-lg font-extrabold text-gray-900 m-0">
                서명서 본문
              </h2>
            </div>

            <p className="text-[17px] text-gray-800 leading-[1.75] break-keep mb-[18px]">
              사법부 수장을 탄핵해 재판을 마비시키는 것은 자유민주주의 국가에서는
              있을 수 없는 야만적 폭거입니다. 국민은 물론 국제사회마저 경악하는
              이 헌정 파괴를 더 이상 두고 볼 수 없습니다. 헌법재판소의 단호하고
              즉각적인 탄핵 기각을 강력히 촉구하며 이에 서명합니다.
            </p>

            <dl className="divide-y divide-gray-200 rounded-xl bg-gray-50 border-[1px] border-gray-200 px-[16px] m-0">
              {PETITION_INFO.map(({ label, value }) => (
                <div
                  key={label}
                  className="flex items-center justify-between py-[11px]"
                >
                  <dt className="text-[15px] font-medium text-gray-600">
                    {label}
                  </dt>
                  <dd className="m-0 text-base font-bold text-gray-900">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          {/* 서명 참여 폼 카드 */}
          <form
            onSubmit={handleSubmit}
            noValidate
            className="bg-white rounded-2xl shadow-sm p-[20px] sm:p-6 space-y-6"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-extrabold text-gray-900 m-0">
                  서명 참여
                </h2>
                <p className="text-sm text-gray-600 m-0 pt-1">
                  아래 3단계를 순서대로 작성해 주세요
                </p>
              </div>
              <span className="text-[13px] text-[#b30e29] font-bold bg-red-50 px-[10px] py-1 rounded-full shrink-0">
                전체 필수
              </span>
            </div>

            {/* 1: 이름과 휴대전화 */}
            <div className="space-y-4 border-t border-gray-200 pt-6">
              <StepHeading step={1} title="이름과 휴대전화" />

              <div>
                <label
                  htmlFor={FIELD_IDS.name}
                  className="block text-[15px] font-bold text-gray-800 mb-1.5"
                >
                  이름
                </label>
                <input
                  id={FIELD_IDS.name}
                  type="text"
                  autoComplete="name"
                  placeholder="이름을 입력해 주세요"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    clearFieldError("name");
                  }}
                  maxLength={50}
                  aria-invalid={!!fieldErrors.name}
                  aria-describedby="name-error"
                  className={INPUT_CLASS}
                />
                <FieldError id="name-error" message={fieldErrors.name} />
              </div>

              <div>
                <label
                  htmlFor={FIELD_IDS.phone}
                  className="block text-[15px] font-bold text-gray-800 mb-1.5"
                >
                  휴대전화 번호
                </label>
                <input
                  id={FIELD_IDS.phone}
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  placeholder="01012345678"
                  value={phone}
                  onChange={(e) => handlePhoneChange(e.target.value)}
                  aria-invalid={!!fieldErrors.phone}
                  aria-describedby="phone-hint phone-error"
                  className={INPUT_CLASS}
                />
                <FieldError id="phone-error" message={fieldErrors.phone} />
                <p
                  id="phone-hint"
                  className="text-sm text-gray-600 m-0 pt-2 break-keep"
                >
                  휴대전화 번호는 중복 서명을 막기 위해 확인합니다.
                </p>
              </div>
            </div>

            {/* 2: 자필 서명 */}
            <div className="space-y-3 border-t border-gray-200 pt-6">
              <div className="flex items-center justify-between">
                <StepHeading step={2} title="자필 서명" />
                {signatureDataUrl && (
                  <button
                    type="button"
                    onClick={() => setIsPadOpen(true)}
                    className="text-sm font-bold text-[#c8102e] bg-transparent border-0 py-2 underline underline-offset-4"
                  >
                    다시 서명하기
                  </button>
                )}
              </div>

              {signatureDataUrl ? (
                <button
                  id={FIELD_IDS.signature}
                  type="button"
                  onClick={() => setIsPadOpen(true)}
                  className="w-full rounded-xl border-2 border-[#c8102e]/40 bg-white p-[12px] overflow-hidden text-center hover:border-[#c8102e] transition-colors"
                >
                  <img
                    src={signatureDataUrl}
                    alt="입력한 자필 서명 미리보기"
                    className="w-full max-h-40 object-contain mx-auto"
                  />
                  <span className="inline-block mt-2 text-sm text-gray-600 font-medium">
                    수정하려면 서명 영역을 다시 눌러주세요
                  </span>
                </button>
              ) : (
                <button
                  id={FIELD_IDS.signature}
                  type="button"
                  onClick={() => setIsPadOpen(true)}
                  aria-describedby="signature-error"
                  className={`w-full py-9 px-[16px] rounded-xl border-2 border-dashed hover:bg-red-50/40 hover:border-[#c8102e]/50 transition-colors flex flex-col items-center justify-center gap-1.5 ${
                    fieldErrors.signature
                      ? "border-red-600 bg-red-50/50"
                      : "border-gray-400 bg-gray-50"
                  }`}
                >
                  <span className="w-12 h-12 rounded-full bg-white shadow-sm flex items-center justify-center text-[#c8102e] text-lg mb-1">
                    <i className="fas fa-pen-nib"></i>
                  </span>
                  <span className="text-[17px] font-extrabold text-gray-900">
                    여기를 눌러 서명하기
                  </span>
                  <span className="text-sm text-gray-600">
                    화면 전체가 서명 칸으로 바뀝니다
                  </span>
                </button>
              )}
              <FieldError
                id="signature-error"
                message={fieldErrors.signature}
              />
            </div>

            {/* 3: 본인 확인과 동의 */}
            <div className="space-y-3 border-t border-gray-200 pt-6">
              <StepHeading step={3} title="본인 확인과 동의" />

              {/* 전체 동의 */}
              <label
                className={`flex items-center gap-[12px] p-[15px] rounded-xl border-2 cursor-pointer transition-colors select-none ${
                  allRequiredAgreed
                    ? "bg-red-50/60 border-[#c8102e]"
                    : fieldErrors.consent
                      ? "bg-red-50/50 border-red-600"
                      : "bg-gray-50 border-gray-300"
                }`}
              >
                <input
                  id={FIELD_IDS.consent}
                  type="checkbox"
                  checked={allRequiredAgreed}
                  onChange={handleToggleAllConsent}
                  aria-describedby="consent-error"
                  className="w-6 h-6 accent-[#c8102e] shrink-0 cursor-pointer"
                />
                <div>
                  <span className="block text-[17px] font-extrabold text-gray-900 break-keep">
                    3개 항목 모두 동의합니다
                  </span>
                  <span className="block text-sm text-gray-600 mt-0.5 break-keep">
                    항목별로 내용을 확인하고 따로 선택할 수도 있습니다.
                  </span>
                </div>
              </label>

              <label className="flex items-center gap-[12px] px-[16px] py-[14px] border-[1px] border-gray-200 rounded-xl cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isOver14}
                  onChange={(e) => {
                    setIsOver14(e.target.checked);
                    clearFieldError("consent");
                  }}
                  className="w-6 h-6 accent-[#c8102e] shrink-0 cursor-pointer"
                />
                <span className="text-[15px] leading-snug font-semibold text-gray-800 break-keep">
                  [필수] 만 14세 이상이며 본인이 직접 서명합니다
                </span>
              </label>

              <ConsentItem
                label="[필수] 개인정보 수집 및 이용 동의"
                checked={privacyAgreed}
                onChange={(checked) => {
                  setPrivacyAgreed(checked);
                  clearFieldError("consent");
                }}
                isOpen={openAccordion === "privacy"}
                onToggle={() =>
                  setOpenAccordion(
                    openAccordion === "privacy" ? null : "privacy",
                  )
                }
                detailId="consent-privacy-detail"
                details={[
                  "수집 및 이용하는 개인정보 항목 : 이름, 휴대전화 번호, 자필 서명",
                  "수집 및 이용 목적 : 탄핵 반대 서명부 작성, 중복 서명 확인, 문의 응대, 관련 공지",
                  "보유 및 이용기간 : 헌법재판소 결정 선고일부터 30일 이내에 파기",
                ]}
              />

              <ConsentItem
                label="[필수] 개인정보 제3자 제공 동의"
                checked={thirdPartyAgreed}
                onChange={(checked) => {
                  setThirdPartyAgreed(checked);
                  clearFieldError("consent");
                }}
                isOpen={openAccordion === "thirdParty"}
                onToggle={() =>
                  setOpenAccordion(
                    openAccordion === "thirdParty" ? null : "thirdParty",
                  )
                }
                detailId="consent-third-party-detail"
                details={[
                  "제공받는 자 : 헌법재판소",
                  "제공받는 자의 이용 목적 : 2026헌나1 사건에 대한 국민 의견 접수",
                  "제공하는 항목 : 이름, 휴대전화 번호, 자필 서명",
                  "제공받는 자의 보유 및 이용기간 : 헌법재판소의 기록 보존 기준에 따름",
                ]}
              />

              <FieldError id="consent-error" message={fieldErrors.consent} />
            </div>

            {/* 에러 메시지 */}
            {errorMsg && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-red-50 border-[1px] border-red-200 text-red-700 text-sm font-semibold flex items-center gap-2"
              >
                <i className="fas fa-circle-exclamation shrink-0"></i>
                <span>{errorMsg}</span>
              </div>
            )}

            {/* 제출 버튼 */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-[16px] rounded-2xl font-extrabold text-lg text-white shadow-md transition-all border-0 disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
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
          clearFieldError("signature");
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
