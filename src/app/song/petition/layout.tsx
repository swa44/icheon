import type { Metadata } from "next";

// 서명 페이지를 카톡·문자 등으로 공유할 때 보이는 제목/설명/이미지
const title = "국회의원 송석준";
const description =
  "사법부 독립수호, 대법원장 탄핵기각 촉구 서명에 동참해주십시오";
const url = "https://www.xn--hu5bi8g.com/song/petition/";
const image = "https://www.xn--hu5bi8g.com/song/assets/petition-og.jpg";

export const metadata: Metadata = {
  title,
  description,
  openGraph: {
    url,
    type: "website",
    title,
    description,
    images: [{ url: image, width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [image],
  },
};

export default function PetitionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
