/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useRef, useState } from "react";

type Activity = { id: string; title: string; image_url: string; storage_path: string | null };
type Press = { id: string; title: string; article_url: string };
type Video = { id: string; badge: string; title: string; video_url: string };
type ActivityDraft = { key: string; title: string; image_url: string; storage_path: string | null; uploading: boolean };
type TextDraft = { key: string; badge?: string; title: string; url: string };
type ContentType = "activities" | "press" | "videos";

const createKey = () => globalThis.crypto?.randomUUID?.()
  ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 11)}`;
const newActivityDraft = (): ActivityDraft => ({ key: createKey(), title: "", image_url: "", storage_path: null, uploading: false });
const newTextDraft = (video = false): TextDraft => ({ key: createKey(), badge: video ? "" : undefined, title: "", url: "" });

async function convertToWebP(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) throw new Error("이미지 파일만 등록할 수 있습니다.");
  if (file.size > 15 * 1024 * 1024) throw new Error("원본 이미지는 15MB 이하로 올려 주세요.");

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("이미지를 읽지 못했습니다."));
      image.src = objectUrl;
    });
    const width = Math.min(800, image.naturalWidth);
    const height = Math.max(1, Math.round((image.naturalHeight * width) / image.naturalWidth));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d")?.drawImage(image, 0, 0, width, height);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => result ? resolve(result) : reject(new Error("WebP 변환에 실패했습니다.")), "image/webp", 0.82);
    });
    return new File([blob], `${createKey()}.webp`, { type: "image/webp" });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function SongContentAdmin({ section }: { section: "reports" | "videos" }) {
  const [reportTab, setReportTab] = useState<"activities" | "press">("activities");
  const [activities, setActivities] = useState<Activity[]>([]);
  const [press, setPress] = useState<Press[]>([]);
  const [videos, setVideos] = useState<Video[]>([]);
  const [activityDrafts, setActivityDrafts] = useState<ActivityDraft[]>([newActivityDraft()]);
  const [pressDrafts, setPressDrafts] = useState<TextDraft[]>([newTextDraft()]);
  const [videoDrafts, setVideoDrafts] = useState<TextDraft[]>([newTextDraft(true)]);
  const [saving, setSaving] = useState(false);
  const [saveProgress, setSaveProgress] = useState<{ completed: number; total: number; label: string } | null>(null);
  const [selected, setSelected] = useState<Record<ContentType, string[]>>({ activities: [], press: [], videos: [] });
  const [dragging, setDragging] = useState<{ type: ContentType; id: string } | null>(null);
  const [dragOver, setDragOver] = useState<{ type: ContentType; id: string; position: "before" | "after" } | null>(null);
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});

  const load = async () => {
    const response = await fetch("/api/song-content", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "목록을 불러오지 못했습니다.");
    setActivities(data.activities ?? []);
    setPress(data.press ?? []);
    setVideos(data.videos ?? []);
  };

  useEffect(() => {
    load().catch((error) => console.error(error));
  }, []);

  const uploadActivityImage = async (key: string, file?: File) => {
    if (!file) return;
    setActivityDrafts((items) => items.map((item) => item.key === key ? { ...item, uploading: true } : item));
    try {
      const webp = await convertToWebP(file);
      const formData = new FormData();
      formData.append("file", webp);
      const response = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "이미지를 업로드하지 못했습니다.");
      setActivityDrafts((items) => items.map((item) => item.key === key ? { ...item, image_url: data.publicUrl, storage_path: data.storagePath, uploading: false } : item));
    } catch (error) {
      setActivityDrafts((items) => items.map((item) => item.key === key ? { ...item, uploading: false } : item));
      alert(error instanceof Error ? error.message : "이미지를 업로드하지 못했습니다.");
    }
  };

  const save = async (type: "activities" | "press" | "videos") => {
    const drafts = type === "activities" ? activityDrafts : type === "press" ? pressDrafts : videoDrafts;
    const valid = type === "activities"
      ? (drafts as ActivityDraft[]).filter((item) => item.title.trim() && item.image_url && !item.uploading)
      : type === "press"
        ? (drafts as TextDraft[]).filter((item) => item.title.trim() && item.url.trim())
        : (drafts as TextDraft[]).filter((item) => item.badge?.trim() && item.title.trim() && item.url.trim());
    if (!valid.length) return alert(type === "activities" ? "사진 제목과 이미지를 입력해 주세요." : "모든 필수 항목을 입력해 주세요.");
    if (type === "activities" && (drafts as ActivityDraft[]).some((item) => item.uploading)) return alert("이미지 업로드가 끝난 뒤 등록해 주세요.");

    setSaving(true);
    setSaveProgress({ completed: 0, total: valid.length, label: type === "activities" ? "사진을 등록" : type === "press" ? "보도자료를 등록" : "영상을 등록" });
    try {
      const items = valid.map((item, index) => {
        const body = type === "activities"
          ? { type, title: (item as ActivityDraft).title, image_url: (item as ActivityDraft).image_url, storage_path: (item as ActivityDraft).storage_path, display_order: valid.length - index }
          : type === "press"
            ? { type, title: (item as TextDraft).title, article_url: (item as TextDraft).url, display_order: valid.length - index }
            : { type, badge: (item as TextDraft).badge, title: (item as TextDraft).title, video_url: (item as TextDraft).url, display_order: valid.length - index };
        return body;
      });
      const response = await fetch("/api/song-content", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type, items }) });
      const result = await response.json();
      if (!response.ok) {
        if (type === "activities" && result.cancelledUploads) setActivityDrafts([newActivityDraft()]);
        throw new Error(result.error ?? "저장에 실패했습니다.");
      }
      setSaveProgress((progress) => progress ? { ...progress, completed: progress.total } : progress);
      if (type === "activities") setActivityDrafts([newActivityDraft()]);
      if (type === "press") setPressDrafts([newTextDraft()]);
      if (type === "videos") setVideoDrafts([newTextDraft(true)]);
      await load();
      alert("등록했습니다.");
    } catch (error) {
      alert(error instanceof Error ? error.message : "저장에 실패했습니다.");
    } finally {
      setSaving(false);
      setSaveProgress(null);
    }
  };

  const remove = async (type: "activities" | "press" | "videos", id?: string, all = false) => {
    const label = all ? "등록된 항목 전체" : "이 항목";
    if (!confirm(`${label}를 삭제할까요? 삭제한 내용은 복구할 수 없습니다.`)) return;
    const response = await fetch("/api/song-content", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type, id, all }) });
    if (!response.ok) return alert((await response.json()).error ?? "삭제에 실패했습니다.");
    setSelected((items) => ({ ...items, [type]: [] }));
    await load();
  };

  const toggleSelected = (type: ContentType, id: string) => {
    setSelected((items) => ({ ...items, [type]: items[type].includes(id) ? items[type].filter((value) => value !== id) : [...items[type], id] }));
  };

  const removeSelected = async (type: ContentType) => {
    const ids = selected[type];
    if (!ids.length) return;
    if (!confirm(`선택한 ${ids.length}개 항목을 삭제할까요? 삭제한 내용은 복구할 수 없습니다.`)) return;
    const response = await fetch("/api/song-content", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type, ids }) });
    if (!response.ok) return alert((await response.json()).error ?? "삭제에 실패했습니다.");
    setSelected((items) => ({ ...items, [type]: [] }));
    await load();
  };

  const saveOrder = async (type: ContentType, ids: string[]) => {
    const response = await fetch("/api/song-content", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type, ids }) });
    if (!response.ok) {
      alert((await response.json()).error ?? "순서를 저장하지 못했습니다.");
      await load();
    }
  };

  const dropItem = (type: ContentType, targetId: string, position: "before" | "after") => {
    if (!dragging || dragging.type !== type || dragging.id === targetId) {
      setDragging(null);
      return setDragOver(null);
    }
    const source = type === "activities" ? activities : type === "press" ? press : videos;
    const from = source.findIndex((item) => item.id === dragging.id);
    if (from < 0) return setDragging(null);
    const next = [...source];
    const [moved] = next.splice(from, 1);
    const target = next.findIndex((item) => item.id === targetId);
    if (target < 0) return setDragging(null);
    next.splice(target + (position === "after" ? 1 : 0), 0, moved);
    if (type === "activities") setActivities(next as Activity[]);
    if (type === "press") setPress(next as Press[]);
    if (type === "videos") setVideos(next as Video[]);
    setDragging(null);
    setDragOver(null);
    void saveOrder(type, next.map((item) => item.id));
  };

  const previewDrop = (event: React.DragEvent<HTMLDivElement>, type: ContentType, id: string) => {
    event.preventDefault();
    if (!dragging || dragging.type !== type || dragging.id === id) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const position = event.clientY < bounds.top + bounds.height / 2 ? "before" : "after";
    setDragOver((current) => current?.type === type && current.id === id && current.position === position ? current : { type, id, position });
  };

  return (
    <div className="space-y-10">
      {saveProgress && <UploadProgress progress={saveProgress} />}
      <div className={section === "videos" ? "hidden" : "space-y-6"}>
        <div className="flex border-b border-gray-200 gap-5">
          <button type="button" onClick={() => setReportTab("activities")} className={`pb-3 font-bold border-b-2 ${reportTab === "activities" ? "border-[#e61e2b] text-[#e61e2b]" : "border-transparent text-gray-500"}`}>의정활동</button>
          <button type="button" onClick={() => setReportTab("press")} className={`pb-3 font-bold border-b-2 ${reportTab === "press" ? "border-[#e61e2b] text-[#e61e2b]" : "border-transparent text-gray-500"}`}>보도자료</button>
        </div>
      <section className={reportTab === "press" ? "hidden" : "bg-white p-6 rounded-xl shadow-sm border border-gray-200"}>
        <div className="mb-5"><h2 className="text-xl font-bold">의정활동</h2><p className="text-sm text-gray-500 mt-1">이미지는 가로 최대 800px WebP로 변환되어 저장됩니다.</p></div>
        <div className="space-y-4">
          {activityDrafts.map((draft) => <div key={draft.key} className="border rounded-xl p-4 space-y-3">
            <label><span className="text-sm font-bold text-gray-700">사진 제목</span><input value={draft.title} onChange={(event) => setActivityDrafts((items) => items.map((item) => item.key === draft.key ? { ...item, title: event.target.value } : item))} className="w-full border p-2 rounded mt-1" placeholder="의정활동 제목" /></label>
            <div onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); uploadActivityImage(draft.key, event.dataTransfer.files[0]); }} onClick={() => inputs.current[draft.key]?.click()} className="min-h-24 cursor-pointer border-2 border-dashed rounded-lg bg-gray-50 flex items-center justify-center overflow-hidden text-sm text-gray-500">
              {draft.image_url ? <img src={draft.image_url} alt="업로드 미리보기" className="w-full h-28 object-cover" /> : <span>{draft.uploading ? "변환·업로드 중…" : "사진을 끌어놓거나 선택"}</span>}
              <input ref={(element) => { inputs.current[draft.key] = element; }} type="file" accept="image/*" className="hidden" onChange={(event) => uploadActivityImage(draft.key, event.target.files?.[0])} />
            </div>
            <button type="button" onClick={() => setActivityDrafts((items) => items.length > 1 ? items.filter((item) => item.key !== draft.key) : [newActivityDraft()])} className="text-red-600 text-sm font-bold">삭제</button>
          </div>)}
        </div>
        <button type="button" disabled={saving} onClick={() => setActivityDrafts((items) => [...items, newActivityDraft()])} className="mt-4 w-full rounded-lg border border-dashed border-gray-300 py-3 font-bold text-gray-600 hover:border-[#e61e2b] hover:text-[#e61e2b] disabled:opacity-50">+ 항목 추가</button>
        <button type="button" disabled={saving} onClick={() => save("activities")} className="mt-5 w-full bg-[#e61e2b] text-white py-3 rounded-lg font-bold disabled:opacity-50">{saving ? "저장 중…" : "의정활동 등록"}</button>
        <ContentList title={`등록된 의정활동 (${activities.length})`} selectedCount={selected.activities.length} onDeleteSelected={() => removeSelected("activities")} onDeleteAll={() => remove("activities", undefined, true)} empty="등록된 의정활동이 없습니다.">
          {activities.map((item) => <div key={item.id} onDragEnter={(event) => previewDrop(event, "activities", item.id)} onDragOver={(event) => previewDrop(event, "activities", item.id)} onDrop={() => dropItem("activities", item.id, dragOver?.type === "activities" && dragOver.id === item.id ? dragOver.position : "before")} className={`relative flex gap-3 items-center border rounded-lg p-3 ${dragging?.id === item.id ? "opacity-40" : ""}`}>{dragOver?.type === "activities" && dragOver.id === item.id && <DropIndicator position={dragOver.position} />}<RowControls type="activities" id={item.id} checked={selected.activities.includes(item.id)} label={`${item.title} 선택`} onStart={setDragging} onEnd={() => { setDragging(null); setDragOver(null); }} onToggle={() => toggleSelected("activities", item.id)} /><img src={item.image_url} alt="" className="w-16 h-16 rounded object-cover" /><span className="flex-1 font-medium">{item.title}</span><button onClick={() => remove("activities", item.id)} className="text-red-600 text-sm font-bold">삭제</button></div>)}
        </ContentList>
      </section>

      <section className={reportTab === "activities" ? "hidden" : "bg-white p-6 rounded-xl shadow-sm border border-gray-200"}>
        <div className="mb-5"><h2 className="text-xl font-bold">보도자료</h2></div>
        <div className="space-y-3">{pressDrafts.map((draft) => <div key={draft.key} className="border rounded-xl p-4 space-y-3"><input value={draft.title} onChange={(event) => setPressDrafts((items) => items.map((item) => item.key === draft.key ? { ...item, title: event.target.value } : item))} className="w-full border p-2 rounded" placeholder="기사 제목" /><input value={draft.url} onChange={(event) => setPressDrafts((items) => items.map((item) => item.key === draft.key ? { ...item, url: event.target.value } : item))} className="w-full border p-2 rounded" placeholder="https:// 기사 주소" /><button type="button" onClick={() => setPressDrafts((items) => items.length > 1 ? items.filter((item) => item.key !== draft.key) : [newTextDraft()])} className="text-red-600 text-sm font-bold">삭제</button></div>)}</div>
        <button type="button" disabled={saving} onClick={() => setPressDrafts((items) => [...items, newTextDraft()])} className="mt-4 w-full rounded-lg border border-dashed border-gray-300 py-3 font-bold text-gray-600 hover:border-[#e61e2b] hover:text-[#e61e2b] disabled:opacity-50">+ 항목 추가</button>
        <button type="button" disabled={saving} onClick={() => save("press")} className="mt-5 w-full bg-[#e61e2b] text-white py-3 rounded-lg font-bold disabled:opacity-50">{saving ? "저장 중…" : "보도자료 등록"}</button>
        <ContentList title={`등록된 보도자료 (${press.length})`} selectedCount={selected.press.length} onDeleteSelected={() => removeSelected("press")} onDeleteAll={() => remove("press", undefined, true)} empty="등록된 보도자료가 없습니다.">
          {press.map((item) => <div key={item.id} onDragEnter={(event) => previewDrop(event, "press", item.id)} onDragOver={(event) => previewDrop(event, "press", item.id)} onDrop={() => dropItem("press", item.id, dragOver?.type === "press" && dragOver.id === item.id ? dragOver.position : "before")} className={`relative flex gap-3 items-center border rounded-lg p-3 ${dragging?.id === item.id ? "opacity-40" : ""}`}>{dragOver?.type === "press" && dragOver.id === item.id && <DropIndicator position={dragOver.position} />}<RowControls type="press" id={item.id} checked={selected.press.includes(item.id)} label={`${item.title} 선택`} onStart={setDragging} onEnd={() => { setDragging(null); setDragOver(null); }} onToggle={() => toggleSelected("press", item.id)} /><a className="flex-1 font-medium hover:underline" href={item.article_url} target="_blank" rel="noreferrer">{item.title}</a><button onClick={() => remove("press", item.id)} className="text-red-600 text-sm font-bold">삭제</button></div>)}
        </ContentList>
      </section>
      </div>

      <section className={section === "reports" ? "hidden" : "bg-white p-6 rounded-xl shadow-sm border border-gray-200"}>
        <div className="mb-5"><h2 className="text-xl font-bold">영상보기</h2></div>
        <div className="space-y-3">{videoDrafts.map((draft) => <div key={draft.key} className="border rounded-xl p-4 space-y-3"><input value={draft.badge} onChange={(event) => setVideoDrafts((items) => items.map((item) => item.key === draft.key ? { ...item, badge: event.target.value } : item))} className="w-full border p-2 rounded" placeholder="뱃지" /><input value={draft.title} onChange={(event) => setVideoDrafts((items) => items.map((item) => item.key === draft.key ? { ...item, title: event.target.value } : item))} className="w-full border p-2 rounded" placeholder="영상 제목" /><input value={draft.url} onChange={(event) => setVideoDrafts((items) => items.map((item) => item.key === draft.key ? { ...item, url: event.target.value } : item))} className="w-full border p-2 rounded" placeholder="유튜브 영상 주소" /><button type="button" onClick={() => setVideoDrafts((items) => items.length > 1 ? items.filter((item) => item.key !== draft.key) : [newTextDraft(true)])} className="text-red-600 text-sm font-bold">삭제</button></div>)}</div>
        <button type="button" disabled={saving} onClick={() => setVideoDrafts((items) => [...items, newTextDraft(true)])} className="mt-4 w-full rounded-lg border border-dashed border-gray-300 py-3 font-bold text-gray-600 hover:border-[#e61e2b] hover:text-[#e61e2b] disabled:opacity-50">+ 항목 추가</button>
        <button type="button" disabled={saving} onClick={() => save("videos")} className="mt-5 w-full bg-[#e61e2b] text-white py-3 rounded-lg font-bold disabled:opacity-50">{saving ? "저장 중…" : "영상 등록"}</button>
        <ContentList title={`등록된 영상 (${videos.length})`} selectedCount={selected.videos.length} onDeleteSelected={() => removeSelected("videos")} onDeleteAll={() => remove("videos", undefined, true)} empty="등록된 영상이 없습니다.">
          {videos.map((item) => <div key={item.id} onDragEnter={(event) => previewDrop(event, "videos", item.id)} onDragOver={(event) => previewDrop(event, "videos", item.id)} onDrop={() => dropItem("videos", item.id, dragOver?.type === "videos" && dragOver.id === item.id ? dragOver.position : "before")} className={`relative flex gap-3 items-center border rounded-lg p-3 ${dragging?.id === item.id ? "opacity-40" : ""}`}>{dragOver?.type === "videos" && dragOver.id === item.id && <DropIndicator position={dragOver.position} />}<RowControls type="videos" id={item.id} checked={selected.videos.includes(item.id)} label={`${item.title} 선택`} onStart={setDragging} onEnd={() => { setDragging(null); setDragOver(null); }} onToggle={() => toggleSelected("videos", item.id)} /><span className="px-2 py-1 rounded bg-red-50 text-[#e61e2b] text-xs font-bold">{item.badge}</span><a className="flex-1 font-medium hover:underline" href={item.video_url} target="_blank" rel="noreferrer">{item.title}</a><button onClick={() => remove("videos", item.id)} className="text-red-600 text-sm font-bold">삭제</button></div>)}
        </ContentList>
      </section>
    </div>
  );
}

function ContentList({ title, selectedCount, onDeleteSelected, onDeleteAll, empty, children }: { title: string; selectedCount: number; onDeleteSelected: () => void; onDeleteAll: () => void; empty: string; children: React.ReactNode }) {
  const hasChildren = Array.isArray(children) && children.length > 0;
  return <div className="mt-8"><div className="flex flex-wrap justify-between items-center gap-2 mb-3"><h3 className="font-bold">{title}</h3>{hasChildren && <div className="flex gap-3"><button onClick={onDeleteSelected} disabled={!selectedCount} className="text-red-600 text-sm font-bold disabled:opacity-40">선택 삭제{selectedCount ? ` (${selectedCount})` : ""}</button><button onClick={onDeleteAll} className="text-red-600 text-sm font-bold">전체 삭제</button></div>}</div><div className="space-y-2">{hasChildren ? children : <p className="text-gray-500 text-sm py-4">{empty}</p>}</div></div>;
}

function UploadProgress({ progress }: { progress: { completed: number; total: number; label: string } }) {
  const percent = Math.round((progress.completed / progress.total) * 100);
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 px-5" role="status" aria-live="polite">
    <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl">
      <div className="mx-auto mb-4 h-9 w-9 animate-spin rounded-full border-4 border-gray-200 border-t-[#e61e2b]" />
      <p className="text-lg font-bold">{progress.label} 중입니다</p>
      <p className="mt-1 text-sm text-gray-500">화면을 닫지 말고 잠시만 기다려 주세요.</p>
      <div className="mt-5 h-2 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full bg-[#e61e2b] transition-[width] duration-300" style={{ width: `${percent}%` }} /></div>
      <p className="mt-3 text-sm font-bold text-[#e61e2b]">{progress.completed} / {progress.total} · {percent}%</p>
    </div>
  </div>;
}

function DropIndicator({ position }: { position: "before" | "after" }) {
  return <span aria-hidden="true" className={`pointer-events-none absolute inset-x-0 z-20 h-px bg-[#e61e2b] shadow-[0_0_5px_rgba(230,30,43,0.7)] ${position === "before" ? "top-0" : "bottom-0"}`} />;
}

function RowControls({ type, id, checked, label, onStart, onEnd, onToggle }: { type: ContentType; id: string; checked: boolean; label: string; onStart: (value: { type: ContentType; id: string }) => void; onEnd: () => void; onToggle: () => void }) {
  return <div className="flex w-9 shrink-0 flex-col items-center justify-center gap-2 border-r border-gray-100 pr-2">
    <DragHandle type={type} id={id} onStart={onStart} onEnd={onEnd} />
    <input type="checkbox" checked={checked} onChange={onToggle} aria-label={label} className="h-4 w-4 cursor-pointer" />
  </div>;
}

function DragHandle({ type, id, onStart, onEnd }: { type: ContentType; id: string; onStart: (value: { type: ContentType; id: string }) => void; onEnd: () => void }) {
  return <span draggable onDragStart={(event) => { event.dataTransfer.effectAllowed = "move"; onStart({ type, id }); }} onDragEnd={onEnd} className="flex h-8 w-8 cursor-grab select-none items-center justify-center rounded-md text-2xl leading-none text-gray-400 hover:bg-gray-100 active:cursor-grabbing" title="잡아서 순서 변경" aria-label="잡아서 순서 변경">⠿</span>;
}
