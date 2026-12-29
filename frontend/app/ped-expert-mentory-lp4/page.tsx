import {commercialContact} from '@/lib/mentory/commercial-contact';
import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowUpRight, ArrowRight, Check, BookOpen, Users, Video, Monitor, FileText, Network, GraduationCap, MessageSquare } from 'lucide-react';
import FunnelConsent from '@/components/mentory/FunnelConsent';
import styles from './lp4.module.css';

export const metadata: Metadata = {
  title: 'PED EXPERT MENTORY | Dr. Aristóteles Pires',
  description: 'Mentoria em urgências e emergências pediátricas. Prática, evidência científica e direcionamento com Dr. Aristóteles Pires.',
  robots: { index: false, follow: true }
};

const assets = '/mentory/lp4';
const questions = [
  "Já abriu o protocolo no meio da sala vermelha e não encontrou a resposta de que precisava enquanto a criança piorava?",
  "Já percebeu que a equipe de enfermagem não confiou totalmente na sua conduta?",
  "Já foi para casa com medo de ter errado, porque não teve segurança na condução de um caso grave?",
  "Já teve medo de ser processado por erro médico?",
  "Já viu um colega recusar a escala que você aceitou — e percebeu que a diferença entre vocês não é o tempo de formado, e sim a qualificação?",
  "Já ouviu \"e agora, doutor?\" e teve que responder na hora, sem total segurança e sem tempo para pensar melhor?",
  "Já terminou vários cursos, e-books e travou no mesmo ponto no plantão seguinte?",
  "Já se sentiu perdido na sala vermelha, tendo que decidir rapidamente sobre um paciente grave, com o tempo correndo contra você?"
];

const method = [
  [
    "P",
    "prática:",
    "o objetivo principal é aplicar o conhecimento a problemas práticos, para que o aluno o aplique imediatamente após cada conteúdo."
  ],
  [
    "E",
    "evidência científica:",
    "toda prática e conduta se baseiam nas melhores práticas e evidências."
  ],
  [
    "D",
    "direcionamento:",
    "este é o grande diferencial, a direção ordenada de um conhecimento prático sólido que não se encontra em livro e em artigos, fruto de experiência de anos de atuação na área."
  ]
];

const benefits = [
  "Confiança e segurança para agir em situações críticas",
  "Clareza imediata para tomar as condutas corretas e atualizadas",
  "Segurança para manejar famílias e liderar a sua equipe",
  "Conhecimento para aplicar protocolos atualizados com total domínio",
  "Mais qualificação profissional e ter mais valor no mercado"
];

const pillars = [
  { icon: Video, title: "Mentoria ao vivo com o Dr. Aristóteles Pires:", text: "aulas mais aprofundadas, atualizações sobre temas específicos, convidados especiais, discussão de casos reais e sessões de Q&A. Uma oportunidade ímpar para interagir e compartilhar conhecimento. Se não conseguir participar ao vivo, não se preocupe, as mentorias ficarão gravadas na plataforma." },
  { icon: BookOpen, title: "Trilha de conteúdo:", text: "uma trilha de aprendizado, que aborda todos os temas de urgência e emergência pediátrica, organizada por sistemas, desde conhecimentos básicos da emergência, como cálculo de medicações e drogas, até o domínio da sala vermelha." },
  { icon: Users, title: "Comunidade PED EXPERT:", text: "acesso a um grupo seleto de mentorados. Um ecossistema para discutir casos reais, dúvidas, dificuldades com exames e decisões práticas do plantão. Neste grupo, o Dr. Aristóteles vai ajudar você a tomar as melhores condutas, com a interação de vários colegas mentorados que querem fazer o melhor pelos seus pacientes." },
  { icon: Monitor, title: "PEDIATRON:", text: "a sua ferramenta de IA, desenvolvida especialmente para cálculo de drogas de urgência, folha de PCR, sequência rápida de intubação e as doses dos principais fármacos utilizados na emergência pediátrica, além dos protocolos para as principais condutas do seu plantão." }
];

const extras = [
  { icon: FileText, text: "Material específico no final de cada aula, no formato de um protocolo prático para você aplicar imediatamente no plantão" },
  { icon: Network, text: "Mapa mental de cada módulo, para revisão e consolidação de todo o conteúdo" },
  { icon: MessageSquare, text: "Networking diferenciado com os outros mentorados, uma oportunidade única de conhecimento e desenvolvimento profissional" },
  { icon: GraduationCap, text: "Aulas bônus de temas que a faculdade não ensina, como empreendedorismo na carreira médica, comunicação, oratória, marketing ético, segurança jurídica e financeira" }
];

const comparisons = [
  [
    "Um tem medo de manejar uma criança grave.",
    "O outro domina o paciente crítico com total segurança."
  ],
  [
    "Chega na sala vermelha e abre o protocolo no celular e não acha o que precisa.",
    "Chega na sala vermelha e as condutas saem em segundos, na ordem certa e com total segurança."
  ],
  [
    "Sabe a dose, mas aplica com dúvida — e a dúvida aparece no rosto.",
    "Aplica sabendo de onde veio o número, com a fonte nomeada ao lado."
  ],
  [
    "Prescreve e vê a equipe executar devagar, sem confiança na conduta.",
    "Prescreve e a equipe executa no ritmo, porque a decisão está clara."
  ],
  [
    "Termina o plantão pensando no que está escrito no prontuário.",
    "Termina o plantão com a decisão registrada e fundamentada na melhor evidência."
  ],
  [
    "Aceita a escala que aparecer, porque não tem como escolher.",
    "Escolhe a escala pelo que já sustenta — não pelo que sobra."
  ],
  [
    "Ouve \"e agora, doutor?\" e responde no impulso.",
    "Ouve \"e agora, doutor?\" e responde com o que sabe, sem hesitar."
  ],
  [
    "Termina mais um curso e trava no mesmo ponto do plantão seguinte.",
    "Finaliza cada aula com uma conduta já dominada."
  ]
];

const faq = [
  [
    "A mentoria é destinada a qual público?",
    "A formação é direcionada a médicos generalistas, socorristas, pediatras e profissionais de saúde que atuam em emergência e urgência pediátrica."
  ],
  [
    "A mentoria é somente para pediatras?",
    "Não, é para todo profissional que atende emergência pediátrica. O conteúdo foi didaticamente construído desde temas básicos até assuntos mais avançados, exatamente para que a sua evolução seja completa."
  ],
  [
    "As aulas ficam gravadas?",
    "Sim, as aulas e as mentorias ao vivo ficam gravadas e você pode assistir quantas vezes quiser."
  ],
  [
    "Por quanto tempo terei acesso à mentoria?",
    "O acesso é por 6 meses. Este é um período em que a curva de aprendizado é mais eficiente, conforme a validação pedagógica dos anos de experiência docente do Dr. Aristóteles."
  ],
  [
    "Posso renovar por mais tempo?",
    "Após os 6 meses, você poderá renovar o seu acesso."
  ],
  [
    "O método de pagamento é seguro?",
    "Sim, o pagamento é totalmente seguro, feito por plataforma de check-out específica."
  ]
];

function CTA({ children = 'fazer pré-matrícula' }: { children?: string }) {
  return <Link href="/aplicacao" className={styles.cta}>{children}<ArrowUpRight size={20} aria-hidden="true" /></Link>;
}

function Brand({ named = false }: { named?: boolean }) {
  return <span className={named ? styles.brandNamed : styles.brand}>
    <img src={assets + (named ? '/logo-aristoteles.webp' : '/logo.webp')} alt={named ? 'PED EXPERT MENTORY — Dr. Aristóteles Pires' : 'PED EXPERT MENTORY'} width={2048} height={1356} />
  </span>;
}

export default function LP4() {
  return <main className={styles.page}>
    <a className={styles.skip} href="#conteudo">Ir para o conteúdo</a>
    <header className={styles.header}>
      <div className={styles.container + ' ' + styles.nav}>
        <a href="#conteudo" aria-label="Início da mentoria"><Brand /></a>
        <nav aria-label="Navegação principal" className={styles.navLinks}>
          <a href="#mentor">Dr. Aristóteles Pires</a><a href="#metodo">O método</a><a href="#ecossistema">O ecossistema</a><a href="#faq">FAQ</a>
        </nav>
        <Link href="/minha-pediatron" className={styles.student}>Área do aluno <ArrowUpRight size={15} aria-hidden="true" /></Link>
      </div>
    </header>

    <section id="conteudo" className={styles.hero} aria-labelledby="hero-title">
      <div className={styles.container + ' ' + styles.heroGrid}>
        <div className={styles.heroCopy}>
          <p className={styles.kicker}>{"Mentoria PED EXPERT"}</p>
          <h1 id="hero-title">Domine as urgências e emergências pediátricas com <em>segurança, confiança e agilidade.</em></h1>
          <p className={styles.heroLead}>{"Quando a criança grave chega, não há espaço para erro."}</p>
          <p className={styles.slogan}>{"Conduta certa, plantão seguro."}</p>
          <p className={styles.heroText}>{"Faça parte do grupo seleto de médicos que dominam o plantão pediátrico"}</p>
          <CTA />
        </div>
        <figure className={styles.heroPortrait}>
          <img src={assets + '/cinematic-retrato-2.webp'} alt="Dr. Aristóteles Pires" width={473} height={649} fetchPriority="high" />
          <figcaption><strong>Dr. Aristóteles Pires</strong></figcaption>
        </figure>
      </div>
    </section>
    <div className={styles.methodRail} aria-label="Prática, evidência científica e direcionamento">
      <div className={styles.railTrack} aria-hidden="true">{Array.from({length:4},(_,i)=><span key={i}>Prática <i>✦</i> Evidência científica <i>✦</i> Direcionamento <i>✦</i></span>)}</div>
    </div>

    <section className={styles.section + ' ' + styles.challenges} aria-labelledby="desafios">
      <div className={styles.container}>
        <div className={styles.challengeIntro}>
          <h2 id="desafios">{"Responda com sinceridade: você que atende criança grave certamente já passou pelo menos por uma destas situações:"}</h2>
        </div>
        <ul className={styles.questionGrid}>{questions.map(q => <li key={q}><span aria-hidden="true">✦</span><p>{q}</p></li>)}</ul>
        <div className={styles.callout}><div><h3>{"Poucas perguntas e um diagnóstico só: o problema não é o conhecimento."}</h3><p>{"Falta treinamento na conduta correta, com prática, evidência e direcionamento."}</p></div><CTA>Não quero mais passar por isso</CTA></div>
      </div>
    </section>

    <section id="mentor" className={styles.section + ' ' + styles.mentor} aria-labelledby="mentor-title">
      <div className={styles.container + ' ' + styles.mentorGrid}>
        <figure className={styles.mentorPortrait}><img src={assets + '/cinematic-retrato-1.webp'} alt="Dr. Aristóteles Pires" width={469} height={646} loading="lazy" /></figure>
        <div>
          <h2 id="mentor-title">Dr. Aristóteles Pires</h2>
          <p className={styles.lead}>{"Dr. Aristóteles Pires é doutor em pediatria (UFCSPA) e intensivista pediátrico titulado pela AMIB. Trabalha na pediatria desde 1999 e tem ampla experiência em urgências e emergências pediátricas. É médico do corpo clínico do Hospital Moinhos de Vento (HMV), onde atua em assistência, pesquisa e ensino, como preceptor da residência médica em pediatria e professor convidado da Pós-Graduação em Terapia Intensiva da Faculdade de Ciências da Saúde Moinhos de Vento (FACSMH). Criador do programa de educação e qualificação médica PED EXPERT MENTORY"}</p>
          <CTA />
        </div>
      </div>
    </section>

    <section id="metodo" className={styles.section + ' ' + styles.methodSection} aria-labelledby="metodo-title">
      <div className={styles.container}>
        <div className={styles.introSplit}>
          <h2 id="metodo-title">O método PED é baseado em 3 pilares:</h2>
          <p>{"A PED EXPERT MENTORY reúne toda a bagagem teórico-prática e a experiência do Dr. Aristóteles, aliada às melhores práticas baseadas em evidências, com uma metodologia validada por anos de atuação na orientação e treinamento de médicos."}</p>
        </div>
        <div className={styles.methodGrid}>{method.map(([letter,title,description])=><article className={styles.methodCard} key={letter}><span className={styles.methodLetter} aria-hidden="true">{letter}</span><h3>{title}</h3><p>{description}</p></article>)}</div>
      </div>
    </section>

    <section className={styles.section + ' ' + styles.outcome} aria-labelledby="evolucao">
      <div className={styles.container + ' ' + styles.outcomeGrid}>
        <div><h2 id="evolucao">{"Com PED EXPERT MENTORY você estará totalmente preparado para enfrentar os desafios do plantão."}</h2><p className={styles.lead}>{"Todo o conteúdo está organizado em trilhas de conhecimento dentro da metodologia PED para você ter:"}</p></div>
        <ul className={styles.benefitList}>{benefits.map(t=><li key={t}><span><Check size={18} aria-hidden="true"/></span><div><h3>{t}</h3></div></li>)}</ul>
      </div>
    </section>

    <section id="ecossistema" className={styles.section + ' ' + styles.ecosystem} aria-labelledby="eco-title">
      <div className={styles.container}>
        <div className={styles.introSplit}><h2 id="eco-title">{"Acesso exclusivo à PED EXPERT MENTORY."}</h2><p>{"Um ecossistema projetado para a sua qualificação profissional, conexão e desenvolvimento médico."}</p></div>
        <p style={{marginBottom:24}}>Na plataforma você terá acesso a:</p>
        <div className={styles.pillarGrid}>{pillars.map(({icon:Icon,title,text})=><article key={title}><Icon size={28} strokeWidth={1.6} aria-hidden="true"/><h3>{title}</h3><p>{text}</p></article>)}</div>
        <div className={styles.ecoAction}><p>{"Tudo foi pensado para você ter todo o preparo teórico e prático para dominar o plantão pediátrico como um Ped Expert."}</p><CTA>quero entrar no PED EXPERT MENTORY</CTA></div>
      </div>
    </section>

    <section className={styles.section + ' ' + styles.extras} aria-labelledby="extras-title">
      <div className={styles.container}>
        <div className={styles.introSplit}><h2 id="extras-title">{"Exclusividades da Mentoria:"}</h2></div>
        <div className={styles.extraGrid}>{extras.map(({icon:Icon,text})=><article key={text}><Icon size={25} strokeWidth={1.6} aria-hidden="true"/><p>{text}</p></article>)}</div>
        <CTA>Quero me inscrever na mentoria</CTA>
      </div>
    </section>

    <section className={styles.section + ' ' + styles.light} aria-labelledby="comparison">
      <div className={styles.container}>
        <div className={styles.introSplit}><h2 id="comparison">O mesmo plantão.<br/>Dois médicos diferentes:</h2></div>
        <div className={styles.compare} role="table" aria-label="O mesmo plantão. Dois médicos diferentes">
          <div role="row" className={styles.compareHead}><div role="columnheader">Médicos sem a mentoria</div><div role="columnheader">Médico com PED EXPERT</div></div>
          {comparisons.map(([a,b])=><div role="row" className={styles.compareRow} key={a}><div role="cell"><ArrowRight size={17} aria-hidden="true"/><span>{a}</span></div><div role="cell"><Check size={17} aria-hidden="true"/><span>{b}</span></div></div>)}
        </div>
        <div className={styles.callout}><div><h3>{"A diferença entre estes dois médicos não é talento."}</h3><p>{"Não é tempo de formado. Não é inteligência."}</p><p>{"É a conduta certa. Treinada."}</p><p>{"É isso que o Método PED entrega:"} {"prática, evidência e direcionamento."}</p><p>{"A pergunta não é se você vai precisar."}</p><p>{"É se, na próxima vez, você já vai ter treinado."}</p></div><CTA>Quero entrar na PED EXPERT MENTORY</CTA></div>
      </div>
    </section>

    <section id="faq" className={styles.section + ' ' + styles.faq} aria-labelledby="faq-title">
      <div className={styles.container + ' ' + styles.faqGrid}>
        <div><h2 id="faq-title">FAQ</h2></div>
        <div>{faq.map(([q,a])=><details key={q}><summary>{q}<span aria-hidden="true">+</span></summary><p>{a}</p></details>)}</div>
      </div>
    </section>

    <section className={styles.closing} aria-label="Fazer pré-matrícula">
      <div className={styles.container + ' ' + styles.closingGrid}>
        <div className={styles.closingCopy}><CTA /></div>
        <img src={assets + '/cinematic-retrato-3.webp'} alt="Dr. Aristóteles Pires" width={472} height={645} loading="lazy" />
      </div>
    </section>
    <section id="suporte" className={styles.supportSection} aria-labelledby="suporte-title">
      <div className={styles.container}>
        <div className={styles.supportCard}>
          <div>
            <h2 id="suporte-title">Ainda tem dúvida ?</h2>
            <p>Se você ficou com qualquer dúvida referente à inscrição na Ped Expert Mentory, fale com a minha equipe pelo WhatsApp.</p>
          </div>
          <a className={styles.whatsapp} href={commercialContact('a inscrição na Ped Expert Mentory')} target="_blank" rel="noopener noreferrer">
            <svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
              <path d="M12.04 2C6.55 2 2.08 6.47 2.08 11.96c0 1.76.46 3.48 1.34 5L2 22l5.2-1.36a9.96 9.96 0 0 0 4.84 1.24h.01c5.49 0 9.96-4.47 9.96-9.96A9.95 9.95 0 0 0 12.04 2Zm0 18.19a8.19 8.19 0 0 1-4.18-1.15l-.3-.18-3.08.81.82-3-.2-.31a8.18 8.18 0 0 1-1.25-4.4c0-4.52 3.68-8.2 8.2-8.2s8.2 3.68 8.2 8.2-3.68 8.23-8.21 8.23Zm4.51-6.15c-.25-.13-1.48-.73-1.7-.81-.23-.08-.4-.13-.57.13-.16.25-.65.81-.8.98-.14.17-.29.19-.54.06-.25-.12-1.06-.39-2.02-1.25-.74-.66-1.25-1.49-1.39-1.74-.15-.25-.02-.39.1-.51.11-.11.25-.29.38-.44.12-.14.16-.25.25-.41.08-.17.04-.32-.02-.44-.06-.13-.57-1.37-.78-1.88-.2-.49-.41-.42-.57-.43h-.48c-.17 0-.44.06-.67.31-.23.25-.88.86-.88 2.11s.9 2.45 1.03 2.62c.12.17 1.77 2.7 4.28 3.79.6.26 1.07.41 1.43.53.6.19 1.15.16 1.58.1.48-.08 1.48-.61 1.69-1.2.21-.59.21-1.1.15-1.2-.06-.11-.23-.17-.48-.3Z"/>
            </svg>
            Falar com o Suporte
          </a>
        </div>
      </div>
    </section>
    <FunnelConsent step="premium_view" />
    <footer className={styles.footer}><div className={styles.container}><p>© PED EXPERT MENTORY · Formação complementar. Conteúdos e ferramentas de apoio não substituem a avaliação individual do paciente, o julgamento clínico ou os protocolos institucionais.</p><div><Link href="/mentory/privacidade">Privacidade</Link><Link href="/minha-pediatron">Área do aluno</Link></div></div></footer>
  </main>;
}
