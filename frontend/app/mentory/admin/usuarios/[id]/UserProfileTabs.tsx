'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { resolveProfileSection } from '@/lib/mentory/admin-user-navigation';

type Section = { id: string; label: string; content: ReactNode };

export default function UserProfileTabs({ sections, initialTab }: { sections: Section[]; initialTab?: string }) {
  const available = sections.map(section => section.id);
  const fallback = initialTab && available.includes(initialTab) ? initialTab : available[0];
  const [activeTab, setActiveTab] = useState(fallback);
  const sectionKey = available.join(',');
  useEffect(() => {
    const ids = sectionKey.split(',');
    const sync = () => {
      const url=new URL(window.location.href);
      const tab=url.searchParams.get('tab');
      const defaultTab=tab&&ids.includes(tab)?tab:fallback;
      setActiveTab(resolveProfileSection(url.hash, ids, defaultTab));
    };
    sync();
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
    };
  }, [sectionKey, fallback]);
  const selected = available.includes(activeTab) ? activeTab : fallback;
  useEffect(() => {
    const anchor=window.location.hash.slice(1);
    if(anchor && anchor!==selected && resolveProfileSection(anchor,sectionKey.split(','),fallback)===selected) {
      document.getElementById(anchor)?.scrollIntoView({block:'start'});
    }
  },[selected,sectionKey,fallback]);

  return <>
    <nav className="user-profile-tabs" aria-label="Seções do cadastro">
      {sections.map(section => <a key={section.id} href={'#'+section.id}
        aria-current={selected === section.id ? 'page' : undefined}
        onClick={event => {
          if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          setActiveTab(section.id);
          const url = new URL(window.location.href);
          url.searchParams.set('tab', section.id);
          url.hash = section.id;
          window.history.pushState(null, '', url);
        }}>{section.label}</a>)}
    </nav>
    {sections.map(section => <div key={section.id} id={'perfil-'+section.id}
      className="user-profile-section" hidden={selected !== section.id} aria-label={section.label}>
      {section.content}
    </div>)}
  </>;
}
