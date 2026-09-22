"use client";

import * as React from "react";
import { api } from "@/lib/api";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Search, Plus, Trash2, Edit3, Save } from "lucide-react";

type Note = { id: string; title: string; content_markdown: string; updated_at: string };

export default function NotesPage() {
  const [notes, setNotes] = React.useState<Note[]>([]);
  const [search, setSearch] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(true);
  
  // Modal state
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [editingNote, setEditingNote] = React.useState<Note | null>(null);
  const [title, setTitle] = React.useState("");
  const [content, setContent] = React.useState("");

  const loadNotes = () => {
    setIsLoading(true);
    api.notes()
      .then((data) => setNotes(data.notes))
      .catch(console.error)
      .finally(() => setIsLoading(false));
  };

  React.useEffect(() => {
    loadNotes();
  }, []);

  const filteredNotes = notes.filter(n => 
    n.title.toLowerCase().includes(search.toLowerCase()) || 
    n.content_markdown.toLowerCase().includes(search.toLowerCase())
  );

  const handleOpenNew = () => {
    setEditingNote(null);
    setTitle("");
    setContent("");
    setIsModalOpen(true);
  };

  const handleOpenEdit = (note: Note) => {
    setEditingNote(note);
    setTitle(note.title);
    setContent(note.content_markdown);
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    try {
      if (editingNote) {
        await api.updateNote(editingNote.id, { title, content_markdown: content });
      } else {
        await api.createNote(title || "Нова нотатка", content);
      }
      setIsModalOpen(false);
      loadNotes();
    } catch (e) {
      console.error(e);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Видалити цю нотатку?")) return;
    try {
      await api.deleteNote(id);
      loadNotes();
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Нотатки</h1>
          <p className="text-stone-600 text-sm mt-1">Зберігайте важливі концепції та власні спостереження.</p>
        </div>
        <Button onClick={handleOpenNew}>
          <Plus className="w-4 h-4 mr-2" /> Створити нотатку
        </Button>
      </div>

      <div className="relative">
        <Search className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
        <Input 
          placeholder="Пошук нотаток..." 
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      {isLoading ? (
        <div className="animate-pulse">Завантаження...</div>
      ) : filteredNotes.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-xl border border-stone-200 border-dashed">
          <p className="text-stone-500">Немає нотаток. Створіть першу!</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredNotes.map((note) => (
            <Card 
              key={note.id} 
              className="p-5 cursor-pointer hover:border-indigo-300 transition-colors flex flex-col h-48"
              onClick={() => handleOpenEdit(note)}
            >
              <div className="flex justify-between items-start mb-2">
                <h3 className="font-semibold text-stone-900 line-clamp-1">{note.title}</h3>
                <div className="flex gap-1 shrink-0">
                  <button 
                    onClick={(e) => handleDelete(note.id, e)}
                    className="p-1.5 text-stone-400 hover:text-rose-500 hover:bg-rose-50 rounded"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <p className="text-sm text-stone-600 line-clamp-4 flex-1 whitespace-pre-wrap">
                {note.content_markdown}
              </p>
              <div className="mt-4 pt-3 border-t border-stone-100 text-xs text-stone-400">
                {new Date(note.updated_at).toLocaleDateString('uk-UA')}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)}
        title={editingNote ? "Редагувати нотатку" : "Нова нотатка"}
      >
        <div className="space-y-4">
          <Input 
            label="Заголовок" 
            value={title} 
            onChange={(e) => setTitle(e.target.value)} 
            placeholder="Введіть заголовок..."
          />
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-stone-700">Текст (Markdown)</label>
            <textarea
              className="w-full h-64 p-3 border border-stone-300 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 font-mono text-sm resize-none"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Введіть текст нотатки..."
            />
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-stone-100">
            <Button variant="ghost" onClick={() => setIsModalOpen(false)}>Скасувати</Button>
            <Button onClick={handleSave}>
              <Save className="w-4 h-4 mr-2" /> Зберегти
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
