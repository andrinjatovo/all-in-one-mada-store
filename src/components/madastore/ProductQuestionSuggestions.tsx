import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, MessageCircleQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";
import { askProductQuestion, readProductQuestions } from "@/lib/product-questions.functions";
import type { QuestionKey } from "@/lib/product-questions";
import { toast } from "sonner";

export function ProductQuestionSuggestions({ conversationId, productId, onAnswered }: { conversationId: string; productId: string; onAnswered: () => void }) {
  const read = useServerFn(readProductQuestions);
  const ask = useServerFn(askProductQuestion);
  const [data, setData] = useState<{ title: string; questions: { key: QuestionKey; label: string }[] } | null>(null);
  const [pending, setPending] = useState<QuestionKey | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setData(null); setError("");
    read({ data: { conversationId, productId } }).then(result => { if (active) setData(result); }).catch(() => { if (active) setError("Les questions de ce produit ne sont pas disponibles."); });
    return () => { active = false; };
  }, [conversationId, productId, retry, read]);
  async function select(key: QuestionKey) {
    if (pending) return;
    setPending(key);
    try {
      await ask({ data: { conversationId, productId, key, requestId: crypto.randomUUID() } });
      onAnswered();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Réponse indisponible."); }
    finally { setPending(null); }
  }
  return <section className="shrink-0 border-b border-border px-3 py-2" aria-label="Questions sur le produit">
    <div className="mb-2 flex items-center gap-2 text-xs font-semibold"><MessageCircleQuestion className="h-4 w-4 shrink-0 text-mada-green" /><span className="min-w-0 break-words">{data?.title ?? "Questions produit"}</span></div>
    {error ? <div className="text-xs text-muted-foreground">{error} <Button variant="link" size="sm" onClick={() => setRetry(v => v + 1)}>Réessayer</Button></div> : !data ? <Loader2 aria-label="Chargement des questions" className="h-4 w-4 animate-spin" /> : <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
      {data.questions.map(q => <Button key={q.key} variant="outline" size="sm" disabled={pending !== null} className="h-auto max-w-full whitespace-normal py-2 text-left text-xs" onClick={() => select(q.key)}>{pending === q.key && <Loader2 className="h-3 w-3 animate-spin" />}{q.label}</Button>)}
    </div>}
  </section>;
}