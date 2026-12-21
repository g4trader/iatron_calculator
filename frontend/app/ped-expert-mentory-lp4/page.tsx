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
  'Já abriu um protocolo na sala vermelha e teve dificuldade de encontrar a informação de que precisava?',
  'Já percebeu dúvidas da equipe durante a comunicação de uma conduta?',
  'Já voltou para casa revendo mentalmente uma decisão tomada em um caso grave?',
  'Já se preocupou com as implicações de uma decisão clínica?',
  'Já pensou em recusar uma escala por não se sentir preparado para determinadas situações?',
  'Já ouviu “e agora, doutor?” e precisou responder sob pressão?',
  'Já concluiu cursos e leituras, mas encontrou dificuldade de aplicar o conteúdo no plantão seguinte?',
  'Já precisou organizar prioridades de atendimento com o tempo correndo contra você?'
];

const method = [
  ['P', 'Prática', 'Discussão de problemas clínicos, com foco em transformar conhecimento teórico em aprendizado aplicável à realidade do plantão.'],
  ['E', 'Evidência científica', 'Estudo fundamentado nas melhores evidências disponíveis, com atenção aos protocolos e à avaliação individual de cada paciente.'],
  ['D', 'Direcionamento', 'Uma sequência de aprendizagem orientada pela experiência clínica e docente do Dr. Aristóteles, conectando conceitos e decisões.']
];

const benefits = [
  ['Confiança e segurança', 'Preparar-se para reconhecer prioridades e lidar com situações críticas.'],
  ['Clareza nas decisões', 'Aprimorar o raciocínio clínico e fundamentar as condutas em evidências.'],
  ['Liderança e comunicação', 'Desenvolver habilidades para orientar a equipe e conversar com as famílias.'],
  ['Protocolos atualizados', 'Compreender os fundamentos das recomendações e revisar sua aplicação.'],
  ['Qualificação profissional', 'Ampliar o repertório técnico e construir uma trajetória de desenvolvimento contínuo.']
];

const pillars = [
  { icon: Video, title: 'Mentoria ao vivo', text: 'Encontros com o Dr. Aristóteles, aprofundamento de temas, discussões educacionais de casos, perguntas e respostas e convidados especiais. As gravações ficam disponíveis durante o acesso.' },
  { icon: BookOpen, title: 'Trilhas de conteúdo', text: 'Aprendizado organizado por sistemas, dos fundamentos das urgências pediátricas aos temas de maior complexidade da sala vermelha.' },
  { icon: Users, title: 'Comunidade', text: 'Um espaço reservado para compartilhar dúvidas, experiências e discussões educacionais com colegas e o mentor, respeitando a confidencialidade dos pacientes.' },
  { icon: Monitor, title: 'Pediatron', text: 'Tecnologia complementar à formação. A oferta atual inclui doze meses de acesso à Folha PCR. Consulte a equipe sobre os demais recursos e modalidades de acesso.' }
];

const extras = [
  { icon: FileText, title: 'Protocolos práticos', text: 'Materiais de apoio ao final das aulas para consultar e revisar o aprendizado.' },
  { icon: Network, title: 'Mapas mentais', text: 'Sínteses por módulo para organizar os conceitos e consolidar o conteúdo.' },
  { icon: MessageSquare, title: 'Networking médico', text: 'Conexão com mentorados que compartilham o compromisso com a qualificação profissional.' },
  { icon: GraduationCap, title: 'Aulas bônus', text: 'Temas complementares previstos: carreira médica, comunicação, oratória, empreendedorismo, marketing ético e segurança jurídica e financeira.' }
];

const comparisons = [
  ['Organizar a avaliação inicial sob pressão.', 'Treinar a organização do raciocínio e das prioridades.'],
  ['Buscar informações entre protocolos dispersos.', 'Aprender a localizar e interpretar referências relevantes.'],
  ['Revisar doses sem compreender seus fundamentos.', 'Estudar os fundamentos e a conferência das informações.'],
  ['Comunicar decisões em cenários de urgência.', 'Exercitar comunicação clara e trabalho em equipe.'],
  ['Rever a conduta após um atendimento complexo.', 'Discutir casos educacionais e fundamentar decisões.'],
  ['Avaliar escalas conforme a própria experiência.', 'Identificar lacunas de aprendizado e objetivos de evolução.'],
  ['Responder a perguntas inesperadas no plantão.', 'Praticar o raciocínio diante de situações clínicas simuladas e discutidas.'],
  ['Estudar conteúdos sem uma sequência definida.', 'Seguir trilhas orientadas, com materiais de revisão.']
];

const faq = [
  ['A mentoria é destinada a qual público?', 'A formação é direcionada a médicos generalistas, socorristas e pediatras que atuam ou desejam atuar em urgências e emergências pediátricas. Outros profissionais de saúde podem consultar a equipe sobre elegibilidade.'],
  ['A mentoria é somente para pediatras?', 'Não. O conteúdo contempla desde fundamentos até temas avançados das urgências pediátricas, respeitando a formação e as atribuições de cada profissional.'],
  ['As aulas e mentorias ficam gravadas?', 'Sim. Durante o período de acesso, você poderá revisitar as aulas e os encontros gravados.'],
  ['Por quanto tempo terei acesso à mentoria?', 'A jornada tem duração de seis meses.'],
  ['Posso renovar por mais tempo?', 'Consulte a equipe sobre as condições e a disponibilidade de renovação ao término dos seis meses.'],
  ['Como funciona a pré-matrícula e o pagamento?', 'A pré-matrícula é uma candidatura sem compromisso financeiro. Após a avaliação do perfil, a equipe apresenta as condições comerciais e orientações de pagamento.'],
  ['Qual acesso ao Pediatron está incluído?', 'A oferta atual contempla doze meses de acesso à Folha PCR. A ferramenta é complementar e não substitui o julgamento clínico.']
];

function CTA({ children = 'Fazer pré-matrícula' }: { children?: string }) {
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
          <a href="#mentor">O mentor</a><a href="#metodo">O método</a><a href="#ecossistema">O ecossistema</a><a href="#faq">FAQ</a>
        </nav>
        <Link href="/minha-pediatron" className={styles.student}>Área do aluno <ArrowUpRight size={15} aria-hidden="true" /></Link>
      </div>
    </header>

    <section id="conteudo" className={styles.hero} aria-labelledby="hero-title">
      <div className={styles.container + ' ' + styles.heroGrid}>
        <div className={styles.heroCopy}>
          <p className={styles.kicker}>Mentoria em urgências e emergências pediátricas</p>
          <h1 id="hero-title">Domine as urgências e emergências pediátricas com <em>segurança, confiança e agilidade.</em></h1>
          <p className={styles.heroLead}>Quando a criança grave chega, cada decisão importa.</p>
          <p className={styles.slogan}>Conduta certa, plantão seguro.</p>
          <p className={styles.heroText}>Faça parte de uma jornada de seis meses de qualificação, prática e evidência científica sob a direção do Dr. Aristóteles Pires.</p>
          <CTA />
          <p className={styles.note}>Candidatura sem compromisso financeiro.</p>
        </div>
        <figure className={styles.heroPortrait}>
          <img src={assets + '/retrato-2.webp'} alt="Retrato do Dr. Aristóteles Pires, mentor e fundador" width={473} height={649} fetchPriority="high" />
          <figcaption><span>CEO E MENTOR</span><strong>Dr. Aristóteles Pires</strong><p>Doutor em Pediatria · Intensivista pediátrico</p></figcaption>
        </figure>
      </div>
      <div className={styles.container + ' ' + styles.trust}>
        <div><strong>Desde 1999</strong><span>Atuação em pediatria</span></div>
        <div><strong>6 meses</strong><span>Jornada de aprendizado</span></div>
        <div><strong>Ao vivo + gravado</strong><span>Mentoria e revisão</span></div>
      </div>
    </section>

    <section className={styles.light + ' ' + styles.section} aria-labelledby="desafios">
      <div className={styles.container}>
        <div className={styles.introSplit}>
          <div><p className={styles.kicker}>A realidade do plantão</p><h2 id="desafios">Você já passou por uma destas situações?</h2></div>
          <p>Quem atende crianças graves conhece a responsabilidade de decidir sob pressão. Reconhecer os desafios da prática é o primeiro passo para direcionar o aprendizado.</p>
        </div>
        <ul className={styles.questionGrid}>{questions.map(q => <li key={q}><span aria-hidden="true">?</span><p>{q}</p></li>)}</ul>
        <div className={styles.callout}><div><h3>Conhecimento precisa de prática, evidência e direcionamento.</h3><p>A proposta da mentoria é aproximar o estudo das situações que você encontra no plantão.</p></div><CTA>Quero me preparar melhor</CTA></div>
      </div>
    </section>

    <section id="mentor" className={styles.section + ' ' + styles.mentor} aria-labelledby="mentor-title">
      <div className={styles.container + ' ' + styles.mentorGrid}>
        <figure className={styles.mentorPortrait}><img src={assets + '/retrato-1.webp'} alt="Dr. Aristóteles Pires em retrato institucional" width={469} height={646} loading="lazy" /><figcaption>Experiência clínica, pesquisa e ensino.</figcaption></figure>
        <div>
          <p className={styles.kicker}>Conheça seu mentor</p><h2 id="mentor-title">Dr. Aristóteles Pires</h2>
          <p className={styles.lead}>Doutor em Pediatria pela UFCSPA e intensivista pediátrico titulado pela AMIB.</p>
          <p>Atua na pediatria desde 1999, com experiência em urgências e emergências pediátricas. Integra o corpo clínico do Hospital Moinhos de Vento, onde atua em assistência, pesquisa e ensino.</p>
          <ul className={styles.credentialList}>
            <li><Check aria-hidden="true" size={18}/>Preceptor da residência médica em Pediatria</li>
            <li><Check aria-hidden="true" size={18}/>Professor convidado da pós-graduação em Terapia Intensiva da Faculdade de Ciências da Saúde Moinhos de Vento</li>
            <li><Check aria-hidden="true" size={18}/>Criador do programa PED EXPERT MENTORY</li>
          </ul>
          <CTA />
        </div>
      </div>
    </section>

    <section id="metodo" className={styles.section + ' ' + styles.light} aria-labelledby="metodo-title">
      <div className={styles.container}>
        <div className={styles.introSplit}>
          <div><p className={styles.kicker}>A metodologia</p><h2 id="metodo-title">O método PED.</h2></div>
          <p>Uma metodologia que reúne a experiência teórico-prática do mentor, a ciência e uma trilha estruturada para a qualificação médica.</p>
        </div>
        <div className={styles.methodGrid}>{method.map(([letter,title,description])=><article className={styles.methodCard} key={letter}><span className={styles.methodLetter} aria-hidden="true">{letter}</span><h3>{title}</h3><p>{description}</p></article>)}</div>
      </div>
    </section>

    <section className={styles.section + ' ' + styles.outcome} aria-labelledby="evolucao">
      <div className={styles.container + ' ' + styles.outcomeGrid}>
        <div><p className={styles.kicker}>Desenvolvimento profissional</p><h2 id="evolucao">Da teoria ao preparo para o plantão.</h2><p className={styles.lead}>Uma jornada de aprendizagem para fortalecer competências essenciais à sua atuação em urgências pediátricas.</p><CTA>Quero evoluir na prática</CTA></div>
        <ul className={styles.benefitList}>{benefits.map(([t,d])=><li key={t}><span><Check size={18} aria-hidden="true"/></span><div><h3>{t}</h3><p>{d}</p></div></li>)}</ul>
      </div>
    </section>

    <section id="ecossistema" className={styles.section + ' ' + styles.light} aria-labelledby="eco-title">
      <div className={styles.container}>
        <div className={styles.introSplit}><div><p className={styles.kicker}>O ecossistema</p><h2 id="eco-title">Quatro pilares. Uma jornada integrada.</h2></div><p>Uma plataforma projetada para conectar qualificação, aprendizado contínuo, comunidade e tecnologia.</p></div>
        <div className={styles.pillarGrid}>{pillars.map(({icon:Icon,title,text})=><article key={title}><Icon size={28} strokeWidth={1.6} aria-hidden="true"/><h3>{title}</h3><p>{text}</p></article>)}</div>
        <div className={styles.ecoAction}><p>Ciência, prática e tecnologia ao longo de seis meses de formação complementar.</p><CTA>Quero entrar na mentoria</CTA></div>
      </div>
    </section>

    <section className={styles.section + ' ' + styles.extras} aria-labelledby="extras-title">
      <div className={styles.container}>
        <div className={styles.introSplit}><div><p className={styles.kicker}>Além das aulas</p><h2 id="extras-title">Exclusividades da mentoria.</h2></div><p>Conteúdos e conexões para ampliar a experiência de aprendizado e a formação profissional.</p></div>
        <div className={styles.extraGrid}>{extras.map(({icon:Icon,title,text})=><article key={title}><Icon size={25} strokeWidth={1.6} aria-hidden="true"/><h3>{title}</h3><p>{text}</p></article>)}</div>
        <CTA>Quero me inscrever na mentoria</CTA>
      </div>
    </section>

    <section className={styles.section + ' ' + styles.light} aria-labelledby="comparison">
      <div className={styles.container}>
        <div className={styles.introSplit}><div><p className={styles.kicker}>A diferença está no treinamento</p><h2 id="comparison">O mesmo plantão.<br/>Duas formas de se preparar.</h2></div><p>Não se trata de comparar a competência de profissionais. Trata-se de reconhecer desafios e escolher uma aprendizagem mais direcionada.</p></div>
        <div className={styles.compare} role="table" aria-label="Desafios e competências trabalhadas na mentoria">
          <div role="row" className={styles.compareHead}><div role="columnheader">Desafios do plantão</div><div role="columnheader">Com o método PED</div></div>
          {comparisons.map(([a,b])=><div role="row" className={styles.compareRow} key={a}><div role="cell"><ArrowRight size={17} aria-hidden="true"/><span>{a}</span></div><div role="cell"><Check size={17} aria-hidden="true"/><span>{b}</span></div></div>)}
        </div>
        <div className={styles.callout}><div><h3>Prática, evidência e direcionamento.</h3><p>O próximo plantão é mais uma oportunidade de colocar o aprendizado em prática.</p></div><CTA>Quero entrar na mentoria</CTA></div>
      </div>
    </section>

    <section id="faq" className={styles.section + ' ' + styles.faq} aria-labelledby="faq-title">
      <div className={styles.container + ' ' + styles.faqGrid}>
        <div><p className={styles.kicker}>Perguntas frequentes</p><h2 id="faq-title">Tudo o que você precisa saber.</h2><p>Conheça as condições de acesso e o processo de candidatura.</p><CTA /></div>
        <div>{faq.map(([q,a])=><details key={q}><summary>{q}<span aria-hidden="true">+</span></summary><p>{a}</p></details>)}</div>
      </div>
    </section>

    <section className={styles.closing} aria-labelledby="closing-title">
      <div className={styles.container + ' ' + styles.closingGrid}>
        <div><Brand named /><h2 id="closing-title">Seu próximo plantão merece seu melhor preparo.</h2><p>Comece sua candidatura à mentoria com o Dr. Aristóteles Pires.</p><CTA /><p className={styles.note}>Candidatura sem compromisso financeiro.</p></div>
        <img src={assets + '/retrato-3.webp'} alt="Dr. Aristóteles Pires" width={472} height={645} loading="lazy" />
      </div>
    </section>
    <FunnelConsent step="premium_view" />
    <footer className={styles.footer}><div className={styles.container}><p>© PED EXPERT MENTORY · Formação complementar. Conteúdos e ferramentas de apoio não substituem a avaliação individual do paciente, o julgamento clínico ou os protocolos institucionais.</p><div><Link href="/mentory/privacidade">Privacidade</Link><Link href="/minha-pediatron">Área do aluno</Link></div></div></footer>
  </main>;
}
