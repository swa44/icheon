import Link from "next/link";
import { DynamicActivities, DynamicPressReleases } from "@/components/song/DynamicReportContent";

export default function SongTwo() {
  return (
    <div className="h-full">
      <main>
        <div className="content-section"><img src="/song/assets/2509home.jpg" width="100%" alt="의정보고" /></div>
        <div className="activity-section">
          <h2 className="section-title">지역/국회 의정활동</h2>
          <DynamicActivities />
          <h2 className="section-title">보도자료</h2>
          <p className="section-subtitle">각 카드를 클릭하면 해당 기사로 연결됩니다</p>
          <div className="news-list" style={{ marginBottom: "50px" }}><DynamicPressReleases /></div>
        </div>
        <div id="navGuide" className="nav-guide"><div className="nav-guide-content"><i className="fas fa-hand-point-down" /><p>아래를 눌러 다른 페이지도 구경하세요!</p><i className="fas fa-hand-point-down" /></div></div>
      </main>
      <header><nav>
        <Link href="/song" aria-label="홈"><i className="fas fa-home icon" /><span>홈</span></Link>
        <Link href="/song/1_one" aria-label="송석준 소개"><i className="fas fa-user icon" /><span>송석준</span></Link>
        <Link href="/song/2_two" className="active" aria-label="의정보고 보기"><i className="fas fa-clipboard-list icon" /><span>의정보고</span></Link>
        <Link href="/song/4_four" aria-label="지역주요사업 보기"><i className="fas fa-map-marked-alt icon" /><span>지역주요사업</span></Link>
        <Link href="/song/3_three" aria-label="영상 보기"><i className="fas fa-play-circle icon" /><span>영상보기</span></Link>
      </nav></header>
    </div>
  );
}
