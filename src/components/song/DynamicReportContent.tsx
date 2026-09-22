"use client";

import { useEffect, useState } from "react";

type Activity = { id: string; title: string; image_url: string };
type Press = { id: string; title: string; article_url: string };

export function DynamicActivities() {
  const [items, setItems] = useState<Activity[]>([]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    fetch("/api/song-content", { cache: "no-store" })
      .then((response) => response.ok ? response.json() : null)
      .then((data) => { setItems(data?.activities ?? []); setLoaded(Boolean(data)); })
      .catch(() => undefined);
  }, []);
  if (!items.length) return loaded ? <p className="section-subtitle">등록된 의정활동이 없습니다.</p> : null;
  return <>{items.map((item) => <div className="activity-card" key={item.id}><div className="activity-title"><span>{item.title}</span></div><img src={item.image_url} width="100%" loading="lazy" alt={item.title} /></div>)}</>;
}

export function DynamicPressReleases() {
  const [items, setItems] = useState<Press[]>([]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    fetch("/api/song-content", { cache: "no-store" })
      .then((response) => response.ok ? response.json() : null)
      .then((data) => { setItems(data?.press ?? []); setLoaded(Boolean(data)); })
      .catch(() => undefined);
  }, []);
  if (!items.length) return loaded ? <p className="section-subtitle">등록된 보도자료가 없습니다.</p> : null;
  return <>{items.map((item) => <a key={item.id} href={item.article_url} target="_blank" rel="noopener" className="article-card"><div className="activity-title"><span>{item.title}</span></div></a>)}</>;
}
