"use client";

import { useEffect, useState, useCallback } from "react";
import { apiClient } from "@/lib/api-client";

// api-client.ts এর baseURL-এর শেষে /api/v1 থাকে — webhook URL দেখানোর জন্য সেটা বাদ দেওয়া হচ্ছে
const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1").replace(
  /\/api\/v1\/?$/,
  ""
);
const FACEBOOK_WEBHOOK_URL = `${API_BASE}/api/v1/webhooks/facebook`;
const WHATSAPP_WEBHOOK_URL = `${API_BASE}/api/v1/webhooks/whatsapp`;

interface SocialStatus {
  facebook: { connected: boolean; pageId?: string; label?: string | null };
  whatsapp: { connected: boolean; phoneNumberId?: string; label?: string | null };
}

export default function SocialSettingsPage() {
  const [status, setStatus] = useState<SocialStatus | null>(null);
  const [fetching, setFetching] = useState(true);

  // Facebook form state
  const [pageId, setPageId] = useState("");
  const [pageAccessToken, setPageAccessToken] = useState("");
  const [fbSaving, setFbSaving] = useState(false);

  // WhatsApp form state
  const [phoneNumberId, setPhoneNumberId] = useState("");
  const [waAccessToken, setWaAccessToken] = useState("");
  const [waSaving, setWaSaving] = useState(false);

  const fetchStatus = useCallback(async () => {
    try {
      setFetching(true);
      const { data } = await apiClient.get("/settings/social");
      if (data.success) setStatus(data.data);
    } catch (err: any) {
      console.error("Failed to fetch social settings:", err);
    } finally {
      setFetching(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const connectFacebook = async () => {
    if (!pageId.trim() || !pageAccessToken.trim()) {
      alert("Page ID এবং Page Access Token দুটোই দিন");
      return;
    }
    try {
      setFbSaving(true);
      const { data } = await apiClient.put("/settings/social/facebook", {
        pageId: pageId.trim(),
        pageAccessToken: pageAccessToken.trim(),
      });
      alert(data.message);
      setPageId("");
      setPageAccessToken("");
      fetchStatus();
    } catch (err: any) {
      alert(err.response?.data?.error || err.message || "কানেক্ট করতে সমস্যা হয়েছে");
    } finally {
      setFbSaving(false);
    }
  };

  const disconnectFacebook = async () => {
    if (!confirm("Facebook Page ডিসকানেক্ট করতে চান?")) return;
    await apiClient.delete("/settings/social/facebook");
    fetchStatus();
  };

  const connectWhatsapp = async () => {
    if (!phoneNumberId.trim() || !waAccessToken.trim()) {
      alert("Phone Number ID এবং Access Token দুটোই দিন");
      return;
    }
    try {
      setWaSaving(true);
      const { data } = await apiClient.put("/settings/social/whatsapp", {
        phoneNumberId: phoneNumberId.trim(),
        accessToken: waAccessToken.trim(),
      });
      alert(data.message);
      setPhoneNumberId("");
      setWaAccessToken("");
      fetchStatus();
    } catch (err: any) {
      alert(err.response?.data?.error || err.message || "কানেক্ট করতে সমস্যা হয়েছে");
    } finally {
      setWaSaving(false);
    }
  };

  const disconnectWhatsapp = async () => {
    if (!confirm("WhatsApp নাম্বার ডিসকানেক্ট করতে চান?")) return;
    await apiClient.delete("/settings/social/whatsapp");
    fetchStatus();
  };

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Messenger / WhatsApp অটো-অর্ডার</h1>
        <p className="text-gray-500 mt-1">
          কানেক্ট করলে কাস্টমার মেসেজ পাঠালেই অর্ডার সরাসরি তৈরি হয়ে যাবে — ম্যানুয়াল কপি-পেস্ট লাগবে না।
        </p>
      </div>

      {/* 📘 FACEBOOK MESSENGER */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">Facebook Messenger</h2>
          {!fetching && status?.facebook.connected && (
            <span className="px-3 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-800">
              কানেক্টেড
            </span>
          )}
        </div>

        {!fetching && status?.facebook.connected ? (
          <div className="flex items-center justify-between text-sm text-gray-600">
            <span>
              Page ID: <span className="font-mono">{status.facebook.pageId}</span>
            </span>
            <button onClick={disconnectFacebook} className="text-red-600 hover:underline">
              ডিসকানেক্ট করুন
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Page ID</label>
              <input
                type="text"
                value={pageId}
                onChange={(e) => setPageId(e.target.value)}
                className="w-full border border-gray-300 rounded-md p-2"
                placeholder="আপনার Facebook Page-এর ID"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Page Access Token</label>
              <input
                type="password"
                value={pageAccessToken}
                onChange={(e) => setPageAccessToken(e.target.value)}
                className="w-full border border-gray-300 rounded-md p-2"
                placeholder="Meta Developer Console থেকে জেনারেট করা Page Access Token"
              />
            </div>
            <button
              onClick={connectFacebook}
              disabled={fbSaving}
              className="w-full bg-orange-500 hover:bg-orange-600 text-white font-medium py-2 rounded-md"
            >
              {fbSaving ? "কানেক্ট হচ্ছে..." : "Facebook Page কানেক্ট করুন"}
            </button>
          </div>
        )}

        <details className="text-sm text-gray-500 border-t border-gray-100 pt-3">
          <summary className="cursor-pointer font-medium text-gray-700">কীভাবে সেটআপ করবেন?</summary>
          <ol className="list-decimal list-inside mt-2 space-y-1">
            <li>Meta Developer Console-এ একটা App বানান এবং Messenger product যোগ করুন</li>
            <li>App-এর Webhook সেটিংসে এই URL বসান: <code className="bg-gray-100 px-1 rounded break-all">{FACEBOOK_WEBHOOK_URL}</code></li>
            <li>Verify Token হিসেবে সার্ভারে সেট করা <code className="bg-gray-100 px-1 rounded">META_WEBHOOK_VERIFY_TOKEN</code>-এর মান বসান</li>
            <li>আপনার Page-এর জন্য একটা Page Access Token জেনারেট করে উপরে বসান</li>
          </ol>
        </details>
      </div>

      {/* 🟢 WHATSAPP */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">WhatsApp Business</h2>
          {!fetching && status?.whatsapp.connected && (
            <span className="px-3 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-800">
              কানেক্টেড
            </span>
          )}
        </div>

        {!fetching && status?.whatsapp.connected ? (
          <div className="flex items-center justify-between text-sm text-gray-600">
            <span>
              Phone Number ID: <span className="font-mono">{status.whatsapp.phoneNumberId}</span>
            </span>
            <button onClick={disconnectWhatsapp} className="text-red-600 hover:underline">
              ডিসকানেক্ট করুন
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number ID</label>
              <input
                type="text"
                value={phoneNumberId}
                onChange={(e) => setPhoneNumberId(e.target.value)}
                className="w-full border border-gray-300 rounded-md p-2"
                placeholder="WhatsApp Cloud API Phone Number ID"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Access Token</label>
              <input
                type="password"
                value={waAccessToken}
                onChange={(e) => setWaAccessToken(e.target.value)}
                className="w-full border border-gray-300 rounded-md p-2"
                placeholder="WhatsApp Cloud API Access Token"
              />
            </div>
            <button
              onClick={connectWhatsapp}
              disabled={waSaving}
              className="w-full bg-orange-500 hover:bg-orange-600 text-white font-medium py-2 rounded-md"
            >
              {waSaving ? "কানেক্ট হচ্ছে..." : "WhatsApp নাম্বার কানেক্ট করুন"}
            </button>
          </div>
        )}

        <details className="text-sm text-gray-500 border-t border-gray-100 pt-3">
          <summary className="cursor-pointer font-medium text-gray-700">কীভাবে সেটআপ করবেন?</summary>
          <ol className="list-decimal list-inside mt-2 space-y-1">
            <li>Meta Developer Console-এ WhatsApp product যোগ করুন</li>
            <li>Webhook URL হিসেবে বসান: <code className="bg-gray-100 px-1 rounded break-all">{WHATSAPP_WEBHOOK_URL}</code></li>
            <li>একই <code className="bg-gray-100 px-1 rounded">META_WEBHOOK_VERIFY_TOKEN</code> এখানেও ব্যবহার করুন</li>
            <li>Phone Number ID এবং একটা permanent Access Token জেনারেট করে উপরে বসান</li>
          </ol>
        </details>
      </div>

      <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-sm text-blue-800">
        💡 কাস্টমারকে বলুন এই ফরম্যাটে মেসেজ পাঠাতে, তাহলে অর্ডার সাথে সাথে তৈরি হয়ে যাবে:
        <pre className="mt-2 bg-white/60 p-2 rounded text-xs whitespace-pre-wrap">
{`Name: আপনার নাম
Phone: 01XXXXXXXXX
Address: আপনার ঠিকানা
Product: প্রোডাক্টের নাম
Qty: ১`}
        </pre>
      </div>
    </div>
  );
}
