// Sobre a proposta: diagnóstico, direção criativa, referências, comparação e próximos passos
import React from 'react'
import { Selo } from './ui.jsx'

export default function Proposta({ ir }) {
  const Link = ({ r, children }) => <button className="link" style={{ background: 'none', border: 0, padding: 0, color: 'var(--marca)', fontWeight: 600, cursor: 'pointer' }} onClick={() => ir(r)}>{children}</button>
  return (
    <div className="prosa">
      <div className="cab"><div><div className="eyebrow">Protótipo de UI/UX · dezembro de 2026</div><h1>Sobre a proposta</h1></div></div>
      <p>Esta é uma prévia navegável, isolada do app. Ela usa <strong>dados fictícios</strong>, não lê nem grava no banco, não usa o seu login e não altera nenhuma regra financeira. Tudo o que você “salva” aqui some ao recarregar a página.</p>

      <h2>O que funciona e o que é só visual</h2>
      <div className="comparativo">
        <div><h4><Selo tom="pos">Funciona na prévia</Selo></h4><ul>
          <li>Navegação, menu recolhível (tecla <b>[</b>), barra inferior no celular</li>
          <li>Busca <b>Ctrl+K</b> e atalho <b>N</b> para lançar</li>
          <li>Novo lançamento: leitura da linha, categorias, parcelas e fatura calculada</li>
          <li>Editar, remover com “Desfazer”, seleção em lote</li>
          <li>Filtros, busca e agrupamento por dia em Lançamentos</li>
          <li>Tema claro/escuro, densidade, reduzir movimento, esqueletos</li>
        </ul></div>
        <div><h4><Selo tom="aviso">Só visual (demonstração)</Selo></h4><ul>
          <li>Todos os números, contas, cartões e clientes são inventados</li>
          <li>Salvar altera só a memória desta aba</li>
          <li>Importar fatura, exportar e editar cartões estão desativados</li>
          <li>Insights, relatórios por categoria e histórico são exemplos</li>
        </ul></div>
      </div>

      <h2>1. Diagnóstico visual do app atual</h2>
      <h3>O que já é forte</h3>
      <ul>
        <li>Identidade própria: monograma, dourado, serif Cormorant e tema escuro.</li>
        <li>Densidade de informação alta e regras financeiras corretas (fatura, competência, terceiros).</li>
        <li>Novidades recentes já seguem o rumo certo: Ctrl+K, revisão rápida, calendário, stories.</li>
      </ul>
      <h3>O que limita</h3>
      <ul>
        <li><strong>Dois apps visuais em um:</strong> as telas de perfumes (classes <i>card/kpi</i>) e as de Finanças (<i>fc-*</i>) têm cartões, tabelas e botões diferentes.</li>
        <li><strong>Serif em excesso:</strong> números grandes em Cormorant ficam elegantes, mas pesam na leitura de valores e não alinham em colunas.</li>
        <li><strong>Hierarquia plana:</strong> muitos cartões com o mesmo peso; falta um “herói” por tela.</li>
        <li><strong>Lançar exige formulário longo:</strong> 10+ campos visíveis ao mesmo tempo.</li>
        <li><strong>Navegação larga:</strong> 13 itens no menu e 9 abas em Finanças, sem agrupamento claro entre Pessoal e Negócio.</li>
        <li><strong>Feedback inconsistente:</strong> alguns salvamentos avisam, outros não; poucos estados vazios e de carregamento.</li>
      </ul>

      <h2>2. Direção criativa: “Atelier”</h2>
      <p>A ideia é tratar o PYSK como um ateliê de perfumaria que virou software financeiro: <strong>grafite quente, latão e marfim</strong>, com precisão de instrumento.</p>
      <ul>
        <li><strong>Cor:</strong> fundo grafite quente (não preto puro), latão <i>#D4AF72</i> como única cor de ação, sálvia para entradas e argila para alertas. Cada cor tem uma função.</li>
        <li><strong>Tipografia:</strong> Inter com números tabulares para tudo que é dado; Cormorant só para títulos de tela e o número herói. A marca continua presente, a leitura fica mais rápida.</li>
        <li><strong>Profundidade:</strong> cartões com borda fina e sombra quase invisível; o destaque vem de espaço e contraste, não de efeitos.</li>
        <li><strong>Movimento:</strong> 140–380 ms, curva suave, sempre com função: indicar de onde algo veio, confirmar uma ação ou mostrar mudança de valor.</li>
        <li><strong>Marca preservada:</strong> o monograma usado é o mesmo arquivo do app (<i>icons/mono-dourado.svg</i>), sem alteração.</li>
      </ul>

      <h2>3. Referências</h2>
      <p>A pesquisa na web não está liberada nesta conta, então estas referências vêm do meu conhecimento desses produtos até meados de 2026, sem conferência ao vivo das versões atuais.</p>
      <ul>
        <li><strong>Linear:</strong> menu lateral recolhível, Ctrl+K como centro do app, atalhos de uma tecla, barra flutuante de ações em lote.</li>
        <li><strong>Raycast:</strong> o “composer” de lançamento: digitar primeiro, o sistema completa.</li>
        <li><strong>Stripe e Mercury:</strong> tabelas financeiras limpas, números tabulares, um número herói por tela, gráficos discretos.</li>
        <li><strong>Ramp:</strong> revisão de transações em fila e regras automáticas por estabelecimento.</li>
        <li><strong>Revolut e Apple Wallet:</strong> cartões como objetos visuais e barra inferior com ação central no celular.</li>
        <li><strong>Vercel e Framer:</strong> transições entre páginas e microinterações curtas (View Transitions).</li>
        <li><strong>Notion:</strong> configurações em seções simples, com explicação curta em cada opção.</li>
      </ul>

      <h2>4. Telas da prévia</h2>
      <ul>
        <li><Link r="visao">Visão geral</Link>: patrimônio líquido como herói, próximos 14 dias, gastos por categoria, recentes, insight.</li>
        <li><Link r="lancamentos">Lançamentos</Link>: agrupados por dia com total diário, filtros em chips, seleção em lote.</li>
        <li>Novo lançamento (botão Lançar ou tecla N) e edição (clique em qualquer lançamento).</li>
        <li><Link r="contas">Contas e cartões</Link>: saldos com tendência, cartões visuais e ciclo da fatura.</li>
        <li><Link r="categorias">Categorias</Link>, <Link r="relatorios">Relatórios</Link>, <Link r="historico">Histórico</Link>, <Link r="negocio">Negócio</Link> e <Link r="config">Configurações</Link>.</li>
      </ul>
      <p>Arquivos criados, todos novos e isolados na pasta <i>prototipo/</i>: <i>index.html, main.jsx, telas.jsx, lancar.jsx, ui.jsx, dados.js, proposta.jsx, estilo.css</i>. No projeto existente mudou só <i>vite.config.js</i>, que ganhou a segunda entrada.</p>

      <h2>5. Atual × proposta</h2>
      <div className="comparativo">
        <div><h4>Hoje</h4><ul><li>13 itens no menu + 9 abas em Finanças</li><li>Formulário de lançamento com todos os campos</li><li>Valores em serif</li><li>Dois estilos de tela</li><li>Transição igual em tudo</li></ul></div>
        <div><h4>Proposta</h4><ul><li>2 grupos (Finanças e Maison) + Ctrl+K</li><li>Valor primeiro, linha inteligente, campos em toques</li><li>Valores em Inter tabular; serif só no herói</li><li>Um sistema visual para tudo</li><li>Transição por contexto: página, painel, folha</li></ul></div>
      </div>

      <h2>6. Tecnologias</h2>
      <p>React 18 e Vite, os mesmos do app. Gráficos em SVG desenhados à mão, transições com View Transitions API (Chrome, Edge e Safari recentes) e CSS. <strong>Nenhuma biblioteca nova</strong> foi adicionada.</p>

      <h2>7. Como abrir no seu computador</h2>
      <p>No terminal do VS Code, na pasta do projeto: <i>npm run dev</i>. Depois abra o endereço que aparecer, seguido de <i>/prototipo/</i>, por exemplo <i>http://localhost:5173/prototipo/</i>.</p>

      <h2>8. Depende da sua autorização</h2>
      <ul>
        <li>Levar o novo visual para o app real, tela por tela.</li>
        <li>Reorganizar o menu em Finanças e Maison, juntando abas.</li>
        <li>Trocar números em serif por Inter tabular no app.</li>
        <li>Tornar o tema escuro o padrão.</li>
        <li>Notificações no celular (pede permissão do navegador).</li>
        <li>Seleção em lote e categorização em massa (grava vários lançamentos de uma vez).</li>
      </ul>

      <h2>9. Recomendações para a versão definitiva</h2>
      <ol>
        <li>Primeiro unificar o sistema visual (cores, tipografia, cartão, tabela, botão) em um único arquivo de estilos, sem mudar telas.</li>
        <li>Depois trocar a navegação e o composer de lançamento, que são os ganhos mais sentidos no dia a dia.</li>
        <li>Em seguida, tela por tela, começando por Visão geral e Lançamentos, com teste no celular a cada etapa.</li>
        <li>Manter todas as regras e cálculos atuais intocados: a mudança é de apresentação.</li>
      </ol>
    </div>
  )
}
