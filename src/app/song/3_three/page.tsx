"use client";

import Link from "next/link";
import { DynamicVideoContent } from "@/components/song/DynamicVideoContent";

export default function SongThree() {
  return (
    <div className="h-full">
      <main>
        <div className="content-section"><img src="/song/assets/3p_1.jpg" alt="영상보기 메인" width="100%" loading="eager" /></div>
        <div className="content-section" style={{ marginBottom: "50px" }}><DynamicVideoContent /></div>
        <div id="navGuide" className="nav-guide"><div className="nav-guide-content"><i className="fas fa-hand-point-down" /><p>아래를 눌러 다른 페이지도 구경하세요!</p><i className="fas fa-hand-point-down" /></div></div>
      </main>
      <header><nav>
        <Link href="/song" aria-label="홈"><i className="fas fa-home icon" /><span>홈</span></Link>
        <Link href="/song/1_one" aria-label="송석준 소개"><i className="fas fa-user icon" /><span>송석준</span></Link>
        <Link href="/song/2_two" aria-label="의정보고 보기"><i className="fas fa-clipboard-list icon" /><span>의정보고</span></Link>
        <Link href="/song/4_four" aria-label="지역주요사업 보기"><i className="fas fa-map-marked-alt icon" /><span>지역주요사업</span></Link>
        <Link href="/song/3_three" className="active" aria-label="영상 보기"><i className="fas fa-play-circle icon" /><span>영상보기</span></Link>
      </nav></header>
    </div>
  );
}
