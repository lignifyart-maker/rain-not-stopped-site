import { useEffect, useMemo, useState } from "react";
import rawContent from "./content.json";
import type { ContentUnit, MediaAsset, Person, Reply, SiteContent } from "./types";

const content = rawContent as SiteContent;
const STORAGE_KEY = `${content.site.id}-reactions-v1`;
type ReactionMap = Record<string, { liked?: boolean; reposted?: boolean }>;

function assetPath(p: string) { return `${import.meta.env.BASE_URL}${p.replace(/^\/+/, "")}`; }

function Avatar({ person }: { person: Person }) {
  if (person.avatar.image) return <img className="avatar" src={assetPath(person.avatar.image)} alt="" />;
  return <span className="avatar avatar-glyph" style={{ background: person.avatar.background, color: person.avatar.color }} aria-hidden="true">{person.avatar.glyph}</span>;
}
function Identity({ person }: { person: Person }) {
  return <span className="identity"><strong>{person.name}</strong><span>{person.handle}</span>{person.role && <small>{person.role}</small>}</span>;
}
function ReplyTree({ replies, people }: { replies: Reply[]; people: Map<string, Person> }) {
  return <div className="reply-tree">{replies.map(r => { const p = people.get(r.authorId); if (!p) return null; return <div className="reply" key={r.id}><Avatar person={p} /><div><Identity person={p} /><p>{r.body}</p>{r.replies?.length ? <ReplyTree replies={r.replies} people={people} /> : null}</div></div>; })}</div>;
}
function Gallery({ unit, onOpen }: { unit: ContentUnit; onOpen: (m: MediaAsset) => void }) {
  return <div className={`gallery gallery-${Math.min(unit.media.length, 3)}`}>{unit.media.map(m => <button className="media-button" key={m.id} onClick={() => onOpen(m)}><img src={assetPath(m.src)} alt={m.alt} width={m.width} height={m.height} loading="lazy" />{m.caption && <span>{m.caption}</span>}</button>)}</div>;
}

export default function App() {
  const people = useMemo(() => new Map(content.people.map(p => [p.id, p])), []);
  const [openUnits, setOpenUnits] = useState<Set<string>>(new Set());
  const [openReplies, setOpenReplies] = useState<Set<string>>(new Set());
  const [lightbox, setLightbox] = useState<MediaAsset | null>(null);
  const [reactions, setReactions] = useState<ReactionMap>(() => { try { return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}"); } catch { return {}; } });

  useEffect(() => { document.documentElement.style.setProperty("--accent", content.site.accent); const r = () => { const id = window.location.hash.slice(1); if (id) requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "start" })); }; r(); window.addEventListener("hashchange", r); return () => window.removeEventListener("hashchange", r); }, []);
  useEffect(() => { if (!lightbox) return; const c = (e: KeyboardEvent) => e.key === "Escape" && setLightbox(null); window.addEventListener("keydown", c); return () => window.removeEventListener("keydown", c); }, [lightbox]);

  function toggleSet(s: React.Dispatch<React.SetStateAction<Set<string>>>, id: string) { s(c => { const n = new Set(c); n.has(id) ? n.delete(id) : n.add(id); return n; }); }
  function toggleReaction(id: string, k: "liked" | "reposted") { setReactions(c => { const n = { ...c, [id]: { ...c[id], [k]: !c[id]?.[k] } }; try { localStorage.setItem(STORAGE_KEY, JSON.stringify(n)); } catch {} return n; }); }
  async function share(id: string) { const u = new URL(window.location.href); u.hash = id; try { await navigator.clipboard.writeText(u.toString()); } catch { window.location.hash = id; } }

  return (
    <div className={`app format-${content.site.format}`}>
      <header className="site-header"><span className="logo-mark" aria-hidden="true">☂</span><div><h1>{content.site.title}</h1>{content.site.episode && <span>{content.site.episode}</span>}</div></header>
      <main>
        <section className="hero"><p className="eyebrow">STATIC STORY · RAIN NOT STOPPED</p><h2>{content.site.title}</h2><p>{content.site.subtitle}</p></section>
        <p className="disclosure">{content.site.disclosure}</p>
        <section className="feed" aria-label="內容串">
          {content.units.map(unit => {
            const author = people.get(unit.authorId); if (!author) return null;
            const expanded = openUnits.has(unit.id), repliesExpanded = openReplies.has(unit.id), reaction = reactions[unit.id] ?? {};
            return (
              <article className="unit" id={unit.id} key={unit.id}>
                <div className="avatar-lane"><Avatar person={author} /><span className="thread-line" aria-hidden="true" /></div>
                <div className="unit-body">
                  <header><Identity person={author} /><span className="unit-time">{unit.label ?? unit.time}</span></header>
                  <p>{unit.body}</p>
                  <Gallery unit={unit} onOpen={setLightbox} />
                  <div className="actions" aria-label="互動">
                    <button aria-pressed={Boolean(reaction.liked)} onClick={() => toggleReaction(unit.id, "liked")}>♡ {unit.metrics?.likes ? unit.metrics.likes + (reaction.liked ? 1 : 0) : ""}</button>
                    <button onClick={() => toggleSet(setOpenUnits, unit.id)}>回應 {unit.metrics?.replies ?? ""}</button>
                    <button aria-pressed={Boolean(reaction.reposted)} onClick={() => toggleReaction(unit.id, "reposted")}>↻ {unit.metrics?.reposts ? unit.metrics.reposts + (reaction.reposted ? 1 : 0) : ""}</button>
                    <button onClick={() => share(unit.id)}>分享</button>
                  </div>
                  {unit.verdicts?.length ? <button className="expand" aria-expanded={expanded} onClick={() => toggleSet(setOpenUnits, unit.id)}>{expanded ? "收起" : "查看更多"}<span>{expanded ? "−" : "+"}</span></button> : null}
                  {expanded && unit.verdicts?.length ? <div className="verdicts">{unit.verdicts.map(v => { const voice = people.get(v.authorId); if (!voice) return null; return <section className="verdict" key={v.id}><Avatar person={voice} /><div><Identity person={voice} /><h3>{v.score != null && <b>{v.score}</b>}{v.heading}</h3><p>{v.body}</p>{v.lesson && <aside>{v.lesson}</aside>}</div></section>; })}{unit.replies?.length ? <><button className="reply-toggle" onClick={() => toggleSet(setOpenReplies, unit.id)}>{repliesExpanded ? "收起回覆" : `查看 ${unit.replies.length} 則回覆`}</button>{repliesExpanded && <ReplyTree replies={unit.replies} people={people} />}</> : null}</div> : null}
                </div>
              </article>
            );
          })}
        </section>
      </main>
      <footer>雨還沒停 · 靜態封存 · 濕透的衣服底下，皮膚比什麼都誠實</footer>
      {lightbox && <div className="lightbox" role="dialog" aria-modal="true" onClick={() => setLightbox(null)}><button aria-label="關閉" onClick={() => setLightbox(null)}>×</button><img src={assetPath(lightbox.src)} alt={lightbox.alt} width={lightbox.width} height={lightbox.height} onClick={e => e.stopPropagation()} /></div>}
    </div>
  );
}
