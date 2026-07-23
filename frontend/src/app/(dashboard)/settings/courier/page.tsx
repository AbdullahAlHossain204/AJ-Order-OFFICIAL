"use client";

import { useEffect, useState } from "react";
import { apiClient } from "@/lib/api-client";

export default function CourierSettingsPage() {
  const [apiKey, setApiKey] = useState("");
  const [secretKey, setSecretKey] = useState("");
  const [saving, setSaving] = useState(false);
  const [currentMasked, setCurrentMasked] = useState<string | null>(null);

  useEffect(() => {
    apiClient.get("/settings/courier").then(({ data }) => {
      if (data.data) setCurrentMasked(data.data.secretKey);
    });
  }, []);

  const handleSave = async () => {
    if (!apiKey || !secretKey) {
      alert("API Key এবং Secret Key দুটোই দিন");
      return;
    }
    try {
      setSaving(true);
      const { data } = await apiClient.put("/settings/courier", {
        apiKey,
        secretKey,
        provider: "STEADFAST",
      });
      alert(data.message);
      setApiKey("");
      setSecretKey("");
    } catch (error: any) {
      alert(error.message || "সেভ করতে সমস্যা হয়েছে");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 max-w-md">
      <h2 className="text-xl font-bold text-gray-800 mb-4">Steadfast Courier সেটিংস</h2>

      {currentMasked && (
        <p className="text-sm text-gray-500 mb-4">
          বর্তমান Secret Key: <span className="font-mono">{currentMasked}</span>
        </p>
      )}

      <div className="space-y-4 bg-white p-6 rounded-lg shadow">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">API Key</label>
          <input
            type="text"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            className="w-full border border-gray-300 rounded-md p-2"
            placeholder="Steadfast API Key"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Secret Key</label>
          <input
            type="password"
            value={secretKey}
            onChange={(e) => setSecretKey(e.target.value)}
            className="w-full border border-gray-300 rounded-md p-2"
            placeholder="Steadfast Secret Key"
          />
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="w-full bg-orange-500 hover:bg-orange-600 text-white font-medium py-2 rounded-md"
        >
          {saving ? "সেভ হচ্ছে..." : "সেভ করুন"}
        </button>
      </div>
    </div>
  );
}