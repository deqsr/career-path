"use client";

import * as React from "react";
import { useAuthStore, useMentorStore } from "@/lib/store";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Save, User, Bot, Server } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import { LanguageSelector } from "@/components/ui/LanguageSelector";

export default function SettingsPage() {
  const { email } = useAuthStore();
  const { t } = useTranslation();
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
        <h1 className="text-2xl font-bold text-stone-900">{t("nav.settings")}</h1>
        <p className="text-stone-600 mt-1">{t("settings.description")}</p>
      </div>

      <Card className="p-6 space-y-2">
        <LanguageSelector />
        <p className="text-sm text-stone-500">{t("language.hint")}</p>
      </Card>

      {/* Account Settings */}
      <section>
        <h2 className="text-lg font-semibold text-stone-900 flex items-center gap-2 mb-4">
          <User className="w-5 h-5 text-stone-400" /> {t("settings.account")}
        </h2>
        <Card className="p-6">
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium text-stone-500">{t("settings.email")}</label>
              <p className="text-stone-900 font-medium mt-1">{email}</p>
            </div>
          </div>
        </Card>
      </section>

      {/* Mentor Settings */}
      <section>
        <h2 className="text-lg font-semibold text-stone-900 flex items-center gap-2 mb-4">
          <Bot className="w-5 h-5 text-indigo-500" /> {t("settings.mentor")}
        </h2>
        <Card className="p-6">
          <form onSubmit={handleSaveMentor} className="space-y-5">
            <div className="bg-indigo-50 text-indigo-800 p-4 rounded-lg text-sm mb-6 flex gap-3">
              <Server className="w-5 h-5 shrink-0" />
              <p>
                {t("settings.mentor.description")}
              </p>
            </div>

            <Input
              label="API Base URL"
              value={mentorSettings.apiBaseUrl}
              onChange={(e) => setMentorSettings({ ...mentorSettings, apiBaseUrl: e.target.value })}
              placeholder="http://localhost:20128/v1"
            />
            
            <Input
              label={t("settings.model")}
              value={mentorSettings.model}
              onChange={(e) => setMentorSettings({ ...mentorSettings, model: e.target.value })}
              placeholder="auto/claude-opus"
            />
            
            <Input
              label={t("settings.key")}
              type="password"
              value={mentorSettings.apiKey}
              onChange={(e) => setMentorSettings({ ...mentorSettings, apiKey: e.target.value })}
              placeholder="sk-..."
              helperText={t("settings.key.hint")}
            />

            <Input
              label={t("settings.fallbacks")}
              value={mentorSettings.fallbacks}
              onChange={(e) => setMentorSettings({ ...mentorSettings, fallbacks: e.target.value })}
              placeholder="auto/claude-sonnet,auto/gpt-4o"
            />

            <div className="pt-4 flex items-center gap-4 border-t border-stone-100">
              <Button type="submit">
                <Save className="w-4 h-4 mr-2" />
                {t("settings.save")}
              </Button>
              {isSaved && <span className="text-sm text-emerald-600 font-medium">{t("settings.saved")}</span>}
            </div>
          </form>
        </Card>
      </section>
    </div>
  );
}
