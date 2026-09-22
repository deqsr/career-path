"use client";

import { useEffect, useState } from "react";

import { api } from "@/lib/api";

export function NotesPanel() {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [notes, setNotes] = useState<{ id: string; title: string; content_markdown: string }[]>([]);
  const [status, setStatus] = useState("");

  useEffect(() => { void api.notes().then((data) => setNotes(data.notes)).catch(() => setStatus("Нотатки тимчасово недоступні.")); }, []);

  async function save() {
    if (!title.trim() || !content.trim()) return;
    try {
      await api.createNote(title, content);
      setNotes((previous) => [{ id: crypto.randomUUID(), title, content_markdown: content }, ...previous]);
      setTitle(""); setContent(""); setStatus("Нотатку збережено.");
    } catch (cause) { setStatus(cause instanceof Error ? cause.message : "Не вдалося зберегти нотатку."); }
  }

  return (
    <section className="panel" id="notes">
      <p className="eyebrow">Власні пояснення</p>
      <h2>Нотатки, які допомагають згадати</h2>
      <p>Пишіть своїми словами: «коли це застосовують», «де я помилився», «як поясню на співбесіді».</p>
      <label>Назва <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Наприклад: коли потрібна транзакція" /></label>
      <label style={{ marginTop: 10 }}>Нотатка <textarea value={content} onChange={(event) => setContent(event.target.value)} placeholder="Своє пояснення без копіювання документації…" /></label>
      <div className="inline-actions"><button className="button" type="button" onClick={() => void save()}>Зберегти нотатку</button>{status && <span className="status">{status}</span>}</div>
      {notes.slice(0, 3).map((note) => <details key={note.id} style={{ marginTop: 12 }}><summary><strong>{note.title}</strong></summary><p>{note.content_markdown}</p></details>)}
    </section>
  );
}
