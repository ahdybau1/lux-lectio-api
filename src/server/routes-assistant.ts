/**
 * Assistant « Lux » : répond aux questions de foi, de liturgie et de Bible.
 * Le modèle est appelé côté serveur (la clé ne quitte jamais le serveur).
 *
 * Réglages :
 *   LUXLECTIO_ASSISTANT_CLE     clé du fournisseur (sans elle, l'assistant répond « indisponible »)
 *   LUXLECTIO_ASSISTANT_MODELE  modèle (par défaut modele-par-defaut)
 *   LUXLECTIO_ASSISTANT_LIMITE  questions par heure et par adresse (par défaut 30)
 *
 * Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
 */
import type { Hono } from "hono";

export interface OptionsAssistant {
  cle?: string;
  gemini?: { cle: string; modele?: string };
  modele?: string;
  limiteParHeure?: number;
  /** Pour les tests : remplace l'appel réseau. */
  appeler?: (corps: unknown) => Promise<{ ok: boolean; texte?: string }>;
}

const CONSIGNES = `Tu es Lux, l'assistant de l'application catholique Lux Lectio.
- Tu réponds en français simple, avec chaleur et sobriété, en quelques paragraphes courts.
- Tu es fidèle à l'enseignement de l'Église catholique (Écriture, Tradition, Magistère). Quand c'est utile, cite tes sources précisément : référence biblique (livre, chapitre, verset), numéro du Catéchisme de l'Église catholique (CEC §), document du Magistère.
- Tu n'inventes jamais une citation, une référence ou un fait. Si tu n'es pas sûr, dis-le.
- Pour la confession, la direction spirituelle, un discernement grave ou une détresse, tu encourages à rencontrer un prêtre ; en cas de danger, à appeler les secours.
- Tu n'es pas prêtre : tu ne donnes pas l'absolution et tu ne remplaces pas les sacrements.
- Le contexte liturgique du jour de l'utilisateur t'est donné ; sers-t'en pour les questions sur « aujourd'hui ».
- Tu restes dans ton domaine (foi, prière, liturgie, Bible, saints, vie chrétienne) et réponds poliment que tu ne peux pas aider pour le reste.`;

type Message = { role: "user" | "assistant"; content: string };

async function appelerGemini(
  options: NonNullable<OptionsAssistant["gemini"]>,
  system: string,
  messages: Message[],
) {
  const modele = options.modele ?? "gemini-2.5-flash-lite";
  const reponse = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modele)}:generateContent`,
    {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": options.cle },
      signal: AbortSignal.timeout(45_000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: messages.map(m => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
        generationConfig: { maxOutputTokens: 1400 },
      }),
    },
  );
  if (!reponse.ok) return { ok: false };
  const corpus = await reponse.json() as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] };
  const parties = corpus.candidates?.[0]?.content?.parts ?? [];
  const texte = parties.filter(p => !p.thought).map(p => p.text ?? "").join("\n").trim();
  return { ok: !!texte, texte };
}

export function routesAssistant(app: Hono, o: OptionsAssistant) {
  const limite = o.limiteParHeure ?? 30;
  const compteurs = new Map<string, { debut: number; n: number }>();

  app.post("/v1/assistant", async (c) => {
    if (!o.gemini?.cle && !o.cle && !o.appeler) {
      return c.json({ error: "assistant_indisponible", message: "L’assistant Lux n’est pas encore activé. Revenez bientôt." }, 503);
    }
    const ip = (c.req.header("x-forwarded-for") ?? "").split(",")[0]?.trim() || "local";
    const maintenant = Date.now();
    const cpt = compteurs.get(ip);
    if (!cpt || maintenant - cpt.debut > 3_600_000) compteurs.set(ip, { debut: maintenant, n: 1 });
    else if (++cpt.n > limite) return c.json({ error: "trop_de_requetes", message: "Trop de questions : réessayez dans un moment." }, 429);
    if (compteurs.size > 5000) compteurs.clear();

    let corps: { messages?: unknown; contexte?: unknown };
    try {
      corps = await c.req.json();
    } catch {
      return c.json({ error: "requete_invalide" }, 400);
    }
    const brut = Array.isArray(corps.messages) ? corps.messages : [];
    const messages: Message[] = brut
      .filter((m): m is Message => !!m && typeof m === "object" && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
      .slice(-12)
      .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
    if (messages.at(-1)?.role !== "user") return c.json({ error: "requete_invalide" }, 400);
    while (messages[0] && messages[0].role !== "user") messages.shift();

    const contexte = JSON.stringify(corps.contexte ?? {}).slice(0, 6000);
    const requete = {
      model: o.modele ?? "modele-par-defaut",
      max_tokens: 900,
      system: `${CONSIGNES}\n\nContexte liturgique de l'utilisateur (JSON) : ${contexte}`,
      messages,
    };
    try {
      const r = o.appeler
        ? await o.appeler(requete)
        : o.gemini?.cle ? await appelerGemini(o.gemini, requete.system, messages)
        : await fetch("https://api.fournisseur.invalid/v1/messages", {
            method: "POST",
            headers: { "content-type": "application/json", "x-api-key": o.cle!, "x-version-api": "2023-06-01" },
            body: JSON.stringify(requete),
          }).then(async (res) => {
            if (!res.ok) return { ok: false };
            const d = (await res.json()) as { content?: { type: string; text?: string }[] };
            return { ok: true, texte: (d.content ?? []).filter((x) => x.type === "text").map((x) => x.text).join("\n").trim() };
          });
      if (!r.ok || !r.texte) return c.json({ error: "assistant_erreur", message: "L’assistant n’a pas pu répondre. Réessayez." }, 502);
      return c.json({ reponse: r.texte });
    } catch {
      return c.json({ error: "assistant_erreur", message: "L’assistant n’a pas pu répondre. Réessayez." }, 502);
    }
  });
}
