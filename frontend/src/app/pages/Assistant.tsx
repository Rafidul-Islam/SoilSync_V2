import { Fragment, useRef, useState, type ReactNode } from 'react';
import { api } from '../../api/client';
import type { AskResult, ChatTurn } from '../../api/types';
import { useField } from '../field';
import { Icon } from '../icons';
import { verdictView } from '../verdict';
import { PageHead, Pill, Sources } from '../ui';

type Msg = { id: number; q: string; state: 'loading' | 'error' | 'done'; r?: AskResult };

const SUGGEST = {
  en: ['What should I do on my field this week?', 'Should I apply urea tomorrow?', 'When is my next irrigation?', 'Which Aman variety handles drought?', 'Should I burn the rice straw?'],
  bn: ['এই সপ্তাহে জমিতে কী করব?', 'কাল কি ইউরিয়া দেব?', 'পরের সেচ কবে?', 'খরায় কোন আমন জাত ভালো?', 'ধানের খড় কি পোড়াব?'],
};

export function Assistant() {
  const { lang, bn, field, forecast, farm, today } = useField();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const next = useRef(1);
  const end = useRef<HTMLDivElement>(null);
  const busy = msgs.some((m) => m.state === 'loading');

  const send = (q: string) => {
    const question = q.trim();
    if (question.length < 2 || busy) return;
    const id = next.current++;
    // The last three exchanges travel with the question, so "and tomorrow?" makes sense.
    const history: ChatTurn[] = msgs
      .filter((m) => m.state === 'done' && m.r)
      .slice(-3)
      .flatMap((m) => [{ role: 'user' as const, content: m.q }, { role: 'assistant' as const, content: m.r!.answer }]);
    setMsgs((m) => [...m, { id, q: question, state: 'loading' }]);
    setText('');
    api.ask(question, lang, field, { forecast, cropId: farm.cropId, sownOn: farm.sownOn, today, history })
      .then((r) => setMsgs((m) => m.map((x) => (x.id === id ? { ...x, state: 'done', r } : x))))
      .catch(() => setMsgs((m) => m.map((x) => (x.id === id ? { ...x, state: 'error' } : x))))
      .finally(() => setTimeout(() => end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 50));
  };

  const last = [...msgs].reverse().find((m) => m.state === 'done');
  const chips = last?.r?.followUps.length ? last.r.followUps : SUGGEST[lang];

  return (
    <>
      <PageHead icon="chat" title={bn ? 'AI কৃষি সহকারী' : 'AI Farming Assistant'} sub={bn ? 'বাংলা, ইংরেজি বা Banglish-এ প্রশ্ন করুন। উত্তর আপনার জমির আবহাওয়া, ফসলের পর্যায় আর যাচাই করা উৎস দেখে।' : 'Ask in Bangla, English or Banglish. Answers use your field’s weather, crop stage and checked sources.'} />
      <section className="sf-card sf-chat">
        <div className="sf-chat-log" aria-live="polite">
          {msgs.length === 0 && (
            <div className="sf-chat-empty">
              <span className="sf-chip big"><Icon name="chat" size={26} /></span>
              <p>{bn ? 'নিচের একটি প্রশ্ন বাছুন বা নিজে লিখুন।' : 'Pick a question below or type your own.'}</p>
            </div>
          )}
          {msgs.map((m) => (
            <div key={m.id} className="sf-turn">
              <p className="sf-bubble me">{m.q}</p>
              {m.state === 'loading' && <p className="sf-bubble ai sf-typing">{bn ? 'আপনার জমির তথ্য আর উৎস দেখছি…' : 'Checking your field and the sources…'}</p>}
              {m.state === 'error' && <p className="sf-bubble ai err">{bn ? 'উত্তর আনা গেল না। আবার চেষ্টা করুন।' : 'Could not get an answer. Please try again.'}</p>}
              {m.state === 'done' && m.r && <Answer r={m.r} />}
            </div>
          ))}
          <div ref={end} />
        </div>
        <div className="sf-suggest" aria-label={bn ? 'প্রস্তাবিত প্রশ্ন' : 'Suggested questions'}>
          {chips.map((q) => <button key={q} type="button" disabled={busy} onClick={() => send(q)}>{q}</button>)}
        </div>
        <form className="sf-chat-form" onSubmit={(e) => { e.preventDefault(); send(text); }}>
          <label className="sf-sr" htmlFor="ask">{bn ? 'আপনার প্রশ্ন' : 'Your question'}</label>
          <input id="ask" value={text} maxLength={500} onChange={(e) => setText(e.target.value)} placeholder={bn ? 'আপনার জমি নিয়ে প্রশ্ন লিখুন…' : 'Ask about your field…'} autoComplete="off" />
          <button type="submit" className="sf-send" aria-label={bn ? 'পাঠান' : 'Send'} disabled={text.trim().length < 2 || busy}><Icon name="send" /></button>
        </form>
      </section>
    </>
  );
}

const MODE = {
  'ai-grounded': { tone: 'green', en: 'AI answer from checked sources', bn: 'যাচাই করা উৎস থেকে AI উত্তর' },
  'grounded-template': { tone: 'green', en: 'From checked sources', bn: 'যাচাই করা উৎস থেকে' },
  'ai-general': { tone: 'amber', en: 'General advice, not from a checked source. Confirm with your agriculture officer.', bn: 'সাধারণ পরামর্শ, যাচাই করা উৎস নয়। কৃষি কর্মকর্তার সাথে মিলিয়ে নিন।' },
  'no-evidence': { tone: 'amber', en: 'No reliable source found', bn: 'নির্ভরযোগ্য উৎস পাওয়া যায়নি' },
} as const;

/** Turns "[S2]" tags into small numbered markers that match the source list. */
function withMarkers(text: string): ReactNode[] {
  return text.split(/(\[S\d+\])/g).map((part, i) => {
    const m = /^\[S(\d+)\]$/.exec(part);
    return m ? <sup key={i} className="sf-cite">{m[1]}</sup> : <Fragment key={i}>{part}</Fragment>;
  });
}

function Answer({ r }: { r: AskResult }) {
  const { lang, bn } = useField();
  const v = r.firewall ? verdictView(r.firewall) : null;
  const mode = MODE[r.mode];
  return (
    <div className="sf-bubble ai">
      {v && <div className={`sf-answer-verdict sf-${v.tone}`}><b>{v.word[lang]}</b> {v.heading[lang]}</div>}
      <p className="sf-answer">{withMarkers(r.answer)}</p>
      <div className="sf-answer-meta">
        <Pill tone={mode.tone}>{mode[lang]}</Pill>
        {r.retrieval.method === 'hybrid' && <Pill tone="blue">{bn ? 'অর্থভিত্তিক খোঁজ' : 'Meaning search'}</Pill>}
      </div>
      {r.facts.length > 0 && (
        <details className="sf-sources sf-facts">
          <summary>{bn ? 'আপনার জমির যে তথ্য দেখা হয়েছে' : 'Field facts used'}<Icon name="down" /></summary>
          <ul>{r.facts.map((f) => <li key={f.en}><p>{f[lang]}</p></li>)}</ul>
        </details>
      )}
      <Sources items={r.citations} lang={lang} numbered />
    </div>
  );
}
