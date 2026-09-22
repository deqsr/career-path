"use client";

import * as React from "react";
import { useAuthStore, useMentorStore } from "@/lib/store";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Save, User, Bot, Server } from "lucide-react";

export default function SettingsPage() {
  const { email } = useAuthStore();
  const mentorStore = useMentorStore();
  
  const [mentorSettings, setMentorSettings] = React.useState({
    apiBaseUrl: mentorStore.apiBaseUrl,
    model: mentorStore.model,
    apiKey: mentorStore.apiKey,
    fallbacks: mentorStore.fallbacks,
  });

  const [isSaved, setIsSaved] = React.useState(false);

  const handleSaveMentor = (e: React.FormEvent) => {
    e.preventDefault();
    mentorStore.updateSettings(mentorSettings);
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2000);
  };

  return (
    <div className="space-y-8 max-w-3xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Налаштування</h1>
        <p className="text-stone-600 mt-1">Керуйте своїм акаунтом та налаштуваннями платформи.</p>
      </div>

      {/* Account Settings */}
      <section>
        <h2 className="text-lg font-semibold text-stone-900 flex items-center gap-2 mb-4">
          <User className="w-5 h-5 text-stone-400" /> Акаунт
        </h2>
        <Card className="p-6">
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium text-stone-500">Email адреса</label>
              <p className="text-stone-900 font-medium mt-1">{email}</p>
            </div>
          </div>
        </Card>
      </section>

      {/* Mentor Settings */}
      <section>
        <h2 className="text-lg font-semibold text-stone-900 flex items-center gap-2 mb-4">
          <Bot className="w-5 h-5 text-indigo-500" /> ШІ Наставник
        </h2>
        <Card className="p-6">
          <form onSubmit={handleSaveMentor} className="space-y-5">
            <div className="bg-indigo-50 text-indigo-800 p-4 rounded-lg text-sm mb-6 flex gap-3">
              <Server className="w-5 h-5 shrink-0" />
              <p>
                Наставник використовує LiteLLM. За замовчуванням підключено до локального проксі, 
                але ви можете налаштувати власні ключі та моделі.
              </p>
            </div>

            <Input
              label="API Base URL"
              value={mentorSettings.apiBaseUrl}
              onChange={(e) => setMentorSettings({ ...mentorSettings, apiBaseUrl: e.target.value })}
              placeholder="http://localhost:20128/v1"
            />
            
            <Input
              label="Модель"
              value={mentorSettings.model}
              onChange={(e) => setMentorSettings({ ...mentorSettings, model: e.target.value })}
              placeholder="auto/claude-opus"
            />
            
            <Input
              label="API Ключ (опціонально)"
              type="password"
              value={mentorSettings.apiKey}
              onChange={(e) => setMentorSettings({ ...mentorSettings, apiKey: e.target.value })}
              placeholder="sk-..."
              helperText="Зберігається лише локально у вашому браузері"
            />

            <Input
              label="Резервні моделі (через кому)"
              value={mentorSettings.fallbacks}
              onChange={(e) => setMentorSettings({ ...mentorSettings, fallbacks: e.target.value })}
              placeholder="auto/claude-sonnet,auto/gpt-4o"
            />

            <div className="pt-4 flex items-center gap-4 border-t border-stone-100">
              <Button type="submit">
                <Save className="w-4 h-4 mr-2" />
                Зберегти налаштування наставника
              </Button>
              {isSaved && <span className="text-sm text-emerald-600 font-medium">Збережено!</span>}
            </div>
          </form>
        </Card>
      </section>
    </div>
  );
}
