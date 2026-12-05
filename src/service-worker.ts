/// <reference lib="webworker" />
/* eslint-disable no-restricted-globals */

// react-scripts 5 は src/service-worker.ts があると Workbox の InjectManifest で
// ビルドし、build/service-worker.js として出力する。
// self.__WB_MANIFEST にビルド成果物の一覧が埋め込まれる。

import { clientsClaim } from "workbox-core";
import { ExpirationPlugin } from "workbox-expiration";
import { createHandlerBoundToURL, precacheAndRoute } from "workbox-precaching";
import { registerRoute } from "workbox-routing";
import { StaleWhileRevalidate } from "workbox-strategies";

declare const self: ServiceWorkerGlobalScope;

clientsClaim();

// ビルドで生成された JS / CSS / HTML をプリキャッシュする
precacheAndRoute(self.__WB_MANIFEST);

// SPA のページ遷移は index.html を返す（オフラインでも起動できるように）
const fileExtensionRegexp = new RegExp("/[^/?]+\\.[^/]+$");
registerRoute(({ request, url }: { request: Request; url: URL }) => {
  if (request.mode !== "navigate") return false;
  // Firebase Hosting の予約パス（/__/auth/handler など）は対象外
  if (url.pathname.startsWith("/__/")) return false;
  // ファイルへのリクエストは対象外
  if (url.pathname.match(fileExtensionRegexp)) return false;
  return true;
}, createHandlerBoundToURL(process.env.PUBLIC_URL + "/index.html"));

// public/ 配下の画像（アイコンなど）はキャッシュ優先で返し、裏で更新する
registerRoute(
  ({ url }) =>
    url.origin === self.location.origin && /\.(png|jpe?g|svg|ico|webp)$/.test(url.pathname),
  new StaleWhileRevalidate({
    cacheName: "images",
    plugins: [new ExpirationPlugin({ maxEntries: 60 })],
  })
);

// 新しいサービスワーカーを即座に有効化するためのメッセージ
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});
