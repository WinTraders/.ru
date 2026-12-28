// Win Traders Worker — deployment trigger
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/setup") {
      if (request.method === "GET") {
        return new Response(`<!doctype html>
<html lang="ru">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Win Traders — настройка Telegram</title></head>
<body style="font:16px system-ui;max-width:520px;margin:40px auto;padding:0 18px;background:#0b1020;color:white">
<h2>Подключение Telegram</h2>
<p>Введите значение WEBHOOK_SECRET, которое сохранено в Cloudflare Worker Secrets. Сам токен бота вводить не нужно.</p>
<form method="post" action="/setup">
<input name="secret" type="password" autocomplete="off" required placeholder="WEBHOOK_SECRET" style="box-sizing:border-box;width:100%;padding:14px;margin:12px 0">
<button style="padding:12px 18px">Подключить бота</button>
</form></body></html>`, { headers: { "Content-Type": "text/html; charset=utf-8" } });
      }

      if (request.method === "POST") {
        let form;
        try {
          form = await request.formData();
        } catch {
          return new Response("Bad request", { status: 400 });
        }
        if (!env.WEBHOOK_SECRET || form.get("secret") !== env.WEBHOOK_SECRET) {
          return new Response("Неверный WEBHOOK_SECRET", { status: 401 });
        }
        const telegramResponse = await fetch(
          `https://api.telegram.org/bot${env.BOT_TOKEN}/setWebhook`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              url: url.origin,
              secret_token: env.WEBHOOK_SECRET,
              allowed_updates: ["message"]
            })
          }
        );
        const result = await telegramResponse.json();
        return new Response(
          result.ok ? "Готово! Telegram webhook подключён. Теперь откройте бота и отправьте /start." : JSON.stringify(result),
          { status: result.ok ? 200 : 502, headers: { "Content-Type": "text/plain; charset=utf-8" } }
        );
      }

      return new Response("Method not allowed", { status: 405 });
    }

    if (request.method !== "POST") {
      return new Response("Win Traders Telegram bot is running.");
    }

    const secret = request.headers.get("X-Telegram-Bot-Api-Secret-Token");
    if (!env.WEBHOOK_SECRET || secret !== env.WEBHOOK_SECRET) {
      return new Response("Unauthorized", { status: 401 });
    }

    let update;
    try {
      update = await request.json();
    } catch {
      return new Response("Bad request", { status: 400 });
    }

    const message = update.message;
    if (!message?.text || !/^\/(?:start|старт)(?:@[A-Za-z0-9_]+)?(?:\s|$)/iu.test(message.text)) {
      return new Response("OK");
    }

    const text =
      "Добро пожаловать в Win Traders!\n\n" +
      "Откройте приложение, чтобы ознакомиться с информацией и доступными функциями.\n\n" +
      "Баланс и любые условия оплаты отображаются только по подтверждённым данным. " +
      "Не отправляйте средства, пока не проверили условия и получателя платежа.";

    const keyboard = {
      inline_keyboard: [[
        {
          text: "Открыть Win Traders",
          web_app: { url: "https://wintraders.github.io/.ru/" }
        }
      ]]
    };

    // Download the image in the Worker and upload it directly to Telegram.
    // This avoids relying on Telegram to fetch the GitHub raw URL itself.
    let photoSent = false;
    try {
      const imageResponse = await fetch(
        "https://raw.githubusercontent.com/WinTraders/.ru/main/photo.jpg"
      );
      if (imageResponse.ok) {
        const imageBlob = await imageResponse.blob();
        const form = new FormData();
        form.set("chat_id", String(message.chat.id));
        form.set("photo", imageBlob, "photo.jpg");
        form.set("caption", text);
        form.set("reply_markup", JSON.stringify(keyboard));

        const photoResponse = await fetch(
          `https://api.telegram.org/bot${env.BOT_TOKEN}/sendPhoto`,
          { method: "POST", body: form }
        );
        photoSent = photoResponse.ok;
      }
    } catch {
      photoSent = false;
    }

    // Keep the existing text fallback if photo upload fails.
    if (!photoSent) {
      const fallbackResponse = await fetch(
        `https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: message.chat.id,
            text,
            reply_markup: keyboard
          })
        }
      );

      if (!fallbackResponse.ok) {
        return new Response("Telegram API error", { status: 502 });
      }
    }

    return new Response("OK");
  }
};
