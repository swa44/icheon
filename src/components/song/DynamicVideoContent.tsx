"use client";

import { useEffect, useState } from "react";

type Video = { id: string; badge: string; title: string; video_url: string };

function youtubeId(value: string) {
  try {
    const url = new URL(value);
    if (url.hostname.includes("youtu.be")) return url.pathname.split("/").filter(Boolean)[0] ?? null;
    if (url.hostname.includes("youtube.com")) return url.searchParams.get("v") ?? url.pathname.split("/").filter(Boolean).at(-1) ?? null;
  } catch {
    return null;
  }
  return null;
}

export function DynamicVideoContent() {
  const [videos, setVideos] = useState<Video[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [playing, setPlaying] = useState<string | null>(null);
  useEffect(() => {
    fetch("/api/song-content", { cache: "no-store" })
      .then((response) => response.ok ? response.json() : null)
      .then((data) => { setVideos(data?.videos ?? []); setLoaded(Boolean(data)); })
      .catch(() => undefined);
  }, []);
  if (!videos.length) return loaded ? <p className="section-subtitle">등록된 영상이 없습니다.</p> : null;
  return <>{videos.map((video) => {
    const id = youtubeId(video.video_url);
    return <div className="floating-card" key={video.id}><div className="video-title"><span className="badge">{video.badge}</span><span>{video.title}</span></div><div className="video-container" onClick={() => setPlaying(video.id)}>{playing === video.id && id ? <iframe src={`https://www.youtube.com/embed/${id}?autoplay=1`} title={video.title} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen /> : id ? <div className="thumbnail-overlay"><img src={`https://img.youtube.com/vi/${id}/maxresdefault.jpg`} alt="" className="video-thumbnail" /><div className="play-button" aria-label="재생" /></div> : <a className="thumbnail-overlay flex items-center justify-center" href={video.video_url} target="_blank" rel="noreferrer">영상 열기</a>}</div></div>;
  })}</>;
}
