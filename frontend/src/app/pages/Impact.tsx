import { num } from '../../lib/farm';
import { useField } from '../field';
import { Icon } from '../icons';
import { Caveats, DataBadge, Loaded, PageHead, Pill, Sources } from '../ui';
import { KIND_ICON, KIND_TONE, UNIT, useImpact, useAdvisories } from './Overview';

export function Impact() {
  const { lang, bn, farm } = useField();
  const load = useImpact();
  const adv = useAdvisories();
  return (
    <>
      <PageHead icon="chart" title={bn ? 'সহনশীলতা ও সুফল' : 'Resilience Impact'} sub={bn ? `আপনার ${num(farm.area, lang)} ${UNIT[farm.unit].bn} জমিতে পরামর্শ মানলে কী বাঁচে, তার অনুমান।` : `An estimate of what following the advice saves on your ${farm.area} ${UNIT[farm.unit].en}.`}>
        <Pill tone="amber">{bn ? 'অনুমান' : 'Estimate'}</Pill>
        {adv.status === 'ready' && <DataBadge status={adv.data.window.dataStatus} />}
      </PageHead>
      <Loaded load={load} skeleton={2}>
        {(im) => (
          <>
            <div className="sf-impact-grid">
              {im.items.map((i) => (
                <article key={i.id} className={`sf-card sf-pad sf-impact-card k-${i.kind}`}>
                  <span className={`sf-chip big ${KIND_TONE[i.kind]}`}><Icon name={KIND_ICON[i.kind]} size={26} /></span>
                  <p className="sf-eyebrow">{i.label[lang]}</p>
                  <p className="sf-big"><b>{num(i.value.toLocaleString('en-US'), lang)}</b> <span>{i.unit[lang]}</span></p>
                  <p className="sf-text">{i.detail[lang]}</p>
                  <Sources items={i.evidence} lang={lang} />
                </article>
              ))}
            </div>
            <section className="sf-card sf-pad">
              <h2 className="sf-h2">{bn ? 'দুই দিকের সুফল' : 'Two kinds of outcome'}</h2>
              <div className="sf-two">
                <div><span className="sf-chip green"><Icon name="check" /></span><strong>{bn ? 'সহনশীলতা' : 'Resilience'}</strong><p className="sf-text">{bn ? 'বৃষ্টি, খরা আর তাপের আগে সতর্ক থাকায় ফসল ও খরচ কম ঝুঁকিতে পড়ে।' : 'Warnings before rain, drought and heat put less of the crop and the money at risk.'}</p></div>
                <div><span className="sf-chip blue"><Icon name="leaf" /></span><strong>{bn ? 'টেকসই চাষ' : 'Sustainability'}</strong><p className="sf-text">{bn ? 'কম পাম্প, কম ধুয়ে যাওয়া সার, ভূগর্ভের পানির ওপর কম চাপ।' : 'Fewer pump hours, less fertiliser washed into rivers, less pressure on groundwater.'}</p></div>
              </div>
              <Caveats items={im.caveats} lang={lang} />
            </section>
          </>
        )}
      </Loaded>
    </>
  );
}
