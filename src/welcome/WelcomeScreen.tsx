/** The welcome on the 1920x1080 stage, with its emblem and sound. */
import { use, useEffect, useState } from 'react';
import { Stage } from '../dc/Stage';
import { showCatalogue } from '../screens/site/live';
import { saveCompany } from '../shell/settings/company';
import { aiKept, keepAi, settings } from '../shell/settings/store';
import { Sound } from './sound';
import { Welcome } from './Welcome';

/** The emblem with a size of its own: without one a canvas cannot draw it in every browser. */
const readEmblem = async () => {
  const svg = await (await fetch('/emaar-logo.svg')).text();
  return `data:image/svg+xml,${encodeURIComponent(svg.replace('<svg ', '<svg width="1000" height="1000" '))}`;
};

// Read once with the screen. Without the emblem the welcome offers the way to the dashboard.
const reading = readEmblem().catch(() => 'data:,');

export default function WelcomeScreen({ company, lang, onLang, onDone }: { company?: { slug: string; name: string }; lang: 'en' | 'ar'; onLang: () => void; onDone: () => void }) {
  const emblem = use(reading), [sound, setSound] = useState<Sound | undefined | null>(null);
  // A browser without sound still gets the pictures.
  // The film flies over the camps of the catalogue, whatever the backend holds.
  useEffect(() => { showCatalogue(); let s: Sound | undefined; try { s = new Sound(); if (!settings().sound) s.mute(true); } catch { /* silent */ } setSound(s); return () => s?.leave(); }, []);
  if (sound === null) return null;
  return <div className="wc-screen"><Stage className="wcs"><Welcome company={company} lang={lang} emblem={emblem} sound={sound} ai={aiKept()} onLang={onLang} onDone={async (d) => { await saveCompany(d); keepAi(d.ai); onDone(); }} onLater={onDone} /></Stage></div>;
}
