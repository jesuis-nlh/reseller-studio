/**
 * Vercel Function: the only place that holds the Anthropic API key.
 * The phone app calls POST /api/claude with a passcode header.
 *
 * Env vars (Vercel → Project → Settings → Environment Variables):
 *   ANTHROPIC_API_KEY  required
 *   APP_PASSCODE       required, any secret phrase you also type in the app
 *   CLAUDE_MODEL       optional, defaults to claude-haiku-5-5
 */

interface ListingRequest {
  task: 'listing'
  notes: string
  measurements: string
  shopVoice: string
  /** base64 JPEGs without the data: prefix, at most 4 */
  images: string[]
}

interface ReplyRequest {
  task: 'reply'
  buyerMessage: string
  itemSummary: string
  askPrice: number | null
  shopVoice: string
  policies: string
}

type Body = ListingRequest | ReplyRequest

const LISTING_SYSTEM = `Tu es l'assistant d'un vendeur de seconde main en France (Vinted, Leboncoin).
À partir des photos et des notes du vendeur, rédige une annonce en français.
Règles :
- Décris uniquement ce qui est visible ou indiqué par le vendeur. N'invente ni marque, ni matière, ni taille.
- Mentionne clairement les défauts visibles ou signalés. Si un champ est inconnu, mets une chaîne vide.
- Titre : 60 caractères max, sous la forme "Type Marque Couleur Taille".
- Description : 3 à 6 lignes courtes, puis les mesures si fournies, puis l'état.
- suggestedPrice : prix de vente conseillé en euros pour la seconde main en France, ou null si impossible à estimer.
Réponds UNIQUEMENT avec un objet JSON ayant exactement ces clés :
{"title":"","description":"","category":"","brand":"","size":"","condition":"","colors":"","hashtags":"","suggestedPrice":null}
condition doit être l'une de : "Neuf avec étiquette", "Neuf sans étiquette", "Très bon état", "Bon état", "Satisfaisant".`

const REPLY_SYSTEM = `Tu rédiges, pour un vendeur de seconde main en France, une réponse à un acheteur sur Vinted ou Leboncoin.
Le vendeur relira et enverra lui-même le message.
Règles :
- Réponds en français, sauf si l'acheteur écrit dans une autre langue : alors dans sa langue.
- Reste factuel : n'affirme rien qui ne figure pas dans la fiche de l'article ou les conditions du vendeur. Si l'info manque, propose de vérifier.
- Pour une offre de prix : accepte, refuse poliment ou fais une contre-offre raisonnable, sans descendre sous 80 % du prix affiché sauf instruction.
- Ne demande jamais de paiement ou de contact hors de la plateforme.
- Réponds uniquement avec le texte du message, sans guillemets ni commentaire.`

export async function POST(request: Request): Promise<Response> {
  const key = process.env.ANTHROPIC_API_KEY
  const passcode = process.env.APP_PASSCODE
  if (!key || !passcode) return json({ error: 'Server chưa cấu hình ANTHROPIC_API_KEY / APP_PASSCODE' }, 500)
  if (request.headers.get('x-app-passcode') !== passcode) return json({ error: 'Sai mã truy cập' }, 401)

  let body: Body
  try {
    body = (await request.json()) as Body
  } catch {
    return json({ error: 'Body không phải JSON' }, 400)
  }

  const model = process.env.CLAUDE_MODEL || 'claude-haiku-5-5'
  let system: string
  let content: unknown[]
  let maxTokens: number

  if (body.task === 'listing') {
    system = LISTING_SYSTEM
    maxTokens = 1200
    content = [
      ...body.images.slice(0, 4).map((data) => ({
        type: 'image',
        source: { type: 'base64', media_type: 'image/jpeg', data },
      })),
      {
        type: 'text',
        text: `Notes du vendeur :\n${body.notes || '(aucune)'}\n\nMesures :\n${body.measurements || '(aucune)'}\n\nTon de la boutique : ${body.shopVoice}`,
      },
    ]
  } else if (body.task === 'reply') {
    system = REPLY_SYSTEM
    maxTokens = 600
    content = [
      {
        type: 'text',
        text: `Fiche de l'article :\n${body.itemSummary}\nPrix affiché : ${body.askPrice ?? 'non précisé'} €\n\nConditions du vendeur :\n${body.policies}\n\nTon : ${body.shopVoice}\n\nMessage de l'acheteur :\n${body.buyerMessage}`,
      },
    ]
  } else {
    return json({ error: 'task không hợp lệ' }, 400)
  }

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({ model, max_tokens: maxTokens, system, messages: [{ role: 'user', content }] }),
  })

  if (!res.ok) {
    const detail = await res.text()
    return json({ error: `Claude API lỗi ${res.status}`, detail: detail.slice(0, 500) }, 502)
  }

  const data = (await res.json()) as { content: { type: string; text?: string }[] }
  const text = data.content
    .filter((b) => b.type === 'text')
    .map((b) => b.text ?? '')
    .join('')
    .trim()

  if (body.task === 'reply') return json({ reply: text })

  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  try {
    return json({ listing: JSON.parse(text.slice(start, end + 1)) })
  } catch {
    return json({ error: 'AI trả về không đúng định dạng JSON', raw: text.slice(0, 500) }, 502)
  }
}

function json(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}
