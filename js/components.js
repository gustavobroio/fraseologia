/* ============================================
   FRASEOLOGIA - LOADER DE COMPONENTES
   ============================================
   Carrega header e footer compartilhados em
   TODAS as páginas (templates E home na raiz).

   Melhorias em relação à versão anterior:
   - Sem setTimeout: a inicialização do menu
     acontece assim que o HTML é injetado
     (innerHTML é síncrono, não precisa esperar).
   - Detecta automaticamente se a página está na
     raiz (index.html) ou em /pages/ e ajusta os
     caminhos e links do header.
   - Fallback visível caso o fetch falhe.
   ============================================ */

// Detecta se a página atual está na raiz do site (index.html)
// ou dentro de /pages/ para montar o prefixo de caminhos correto.
const FRASEOLOGIA_NA_RAIZ = !window.location.pathname.includes('/pages/');
const FRASEOLOGIA_BASE = FRASEOLOGIA_NA_RAIZ ? '' : '../';

function loadComponent(id, file) {
  const elemento = document.getElementById(id);
  if (!elemento) return Promise.resolve();

  return fetch(file)
    .then(response => {
      if (!response.ok) throw new Error('Erro ao carregar ' + file);
      return response.text();
    })
    .then(html => {
      elemento.innerHTML = html;

      // Ajusta caminhos do header quando a página está na RAIZ,
      // porque o header.html é escrito com caminhos relativos a /pages/.
      if (id === 'header-placeholder' && FRASEOLOGIA_NA_RAIZ) {
        ajustarCaminhosParaRaiz(elemento);
      }

      // Inicialização imediata (sem setTimeout):
      // o innerHTML acima já é síncrono, os elementos já existem.
      if (id === 'header-placeholder') {

        // HOME: move a seção de boas-vindas para DENTRO do header,
        // fundindo o título (FRASEOLOGIA) e a explicação numa coisa só.
        // Nas páginas internas nada muda (elas não têm .home-intro).
        const header = elemento.querySelector('.header');
        const intro = document.querySelector('.home-intro');
        if (header && intro && !header.contains(intro)) {
          header.appendChild(intro);
        }

        balancearNavMenu();
        if (typeof destacarMenuAtivo === 'function') destacarMenuAtivo();
        if (typeof loadDarkModePreference === 'function') loadDarkModePreference();
      }
    })
    .catch(error => {
      console.error('Falha ao carregar componente:', error);
      if (id === 'header-placeholder') {
        elemento.innerHTML =
          '<div class="header header-erro">Fraseologia — não foi possível carregar o menu. Atualize a página (F5).</div>';
      }
    });
}

// Reescreve links e imagens do header para funcionarem a partir da raiz:
//   href="pagina.html"          -> href="pages/pagina.html"
//   href="../index.html"        -> href="index.html"
//   src="../assets/..."         -> src="assets/..."
function ajustarCaminhosParaRaiz(header) {
  header.querySelectorAll('a[href]').forEach(a => {
    const href = a.getAttribute('href');
    if (!href || href.startsWith('http') || href.startsWith('#')) return;
    if (href.startsWith('../')) {
      a.setAttribute('href', href.replace('../', ''));
    } else if (href.endsWith('.html')) {
      a.setAttribute('href', 'pages/' + href);
    }
  });

  header.querySelectorAll('img[src^="../assets/"]').forEach(img => {
    img.setAttribute('src', img.getAttribute('src').replace('../', ''));
  });
}

/* ============================================
   BALANCEAMENTO DO MENU DO HEADER
   ============================================
   Distribui os itens do menu para preencher a largura do header:

   - Linhas equilibradas (a última não está muito vazia):
     usa "space-between" — os itens são espalhados de ponta a
     ponta, sem espaço morto acumulado de um lado só.
   - Última linha muito curta (menos da metade dos itens da
     linha mais cheia): usa "center" — centralizar fica melhor
     do que espalhar poucos itens pela largura toda.

   Roda ao carregar o header e a cada redimensionamento da
   janela (com debounce). Sempre recomeça do CSS padrão
   (center), então basta limpar o style inline para reverter. */
function balancearNavMenu() {
  const menu = document.querySelector('.nav-menu');
  if (!menu || menu.children.length < 2) return;

  // Se o menu está oculto (home) não há o que balancear.
  if (getComputedStyle(menu).display === 'none') return;

  // Agrupa os itens por linha física (mesmo top).
  const linhas = [];
  let atual = [];
  let topAnterior = null;
  [...menu.children].forEach(li => {
    const top = Math.round(li.getBoundingClientRect().top);
    if (topAnterior === null || top === topAnterior) {
      atual.push(li);
    } else {
      linhas.push(atual);
      atual = [li];
    }
    topAnterior = top;
  });
  if (atual.length) linhas.push(atual);

  // Uma linha só: centralizado (padrão do CSS) já fica bom.
  if (linhas.length < 2) {
    menu.style.removeProperty('justify-content');
    return;
  }

  const itensUltima = linhas[linhas.length - 1].length;
  const itensMaiorLinha = Math.max(...linhas.slice(0, -1).map(l => l.length));

  if (itensUltima * 2 <= itensMaiorLinha) {
    // Última linha curta demais: centralizar evita buracos estranhos.
    menu.style.removeProperty('justify-content');
  } else {
    menu.style.setProperty('justify-content', 'space-between');
  }
}

// Rebalanceia ao redimensionar (debounce de 150ms).
let balancearNavMenuTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(balancearNavMenuTimer);
  balancearNavMenuTimer = setTimeout(balancearNavMenu, 150);
});

// Rebalanceia depois que as fontes carregam (as larguras mudam).
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(balancearNavMenu);
}

// ============================================
// BOTÃO DE DARK MODE (injetado, fonte única)
// ============================================
// O botão flutuante é criado aqui e não mais copiado no HTML de
// cada página: uma única fonte de verdade, mesma aparência em
// todas as páginas (inclusive se uma nova for criada sem o botão).
// O comportamento (toggleDarkMode) continua no main.js e a
// sincronização do ícone é feita pelo loadDarkModePreference().
function injetarBotaoDarkMode() {
  if (document.getElementById('darkModeToggle')) return;

  const btn = document.createElement('button');
  btn.id = 'darkModeToggle';
  btn.className = 'btn-toggle-dark-fixed';
  btn.type = 'button';
  btn.setAttribute('aria-label', 'Alternar tema claro/escuro');
  btn.textContent = '🌙 Dark Mode';
  btn.addEventListener('click', () => {
    if (typeof toggleDarkMode === 'function') toggleDarkMode();
  });

  document.body.appendChild(btn);

  // Sincroniza o ícone com o tema já aplicado pelo theme.js.
  if (typeof loadDarkModePreference === 'function') loadDarkModePreference();
}

async function carregarComponentes() {
  // O botão de dark mode não depende do fetch: entra imediatamente,
  // mesmo se o header falhar ao carregar.
  injetarBotaoDarkMode();

  // O header é carregado primeiro para que o menu esteja pronto o quanto antes.
  await loadComponent('header-placeholder', FRASEOLOGIA_BASE + 'components/header.html');
  await loadComponent('footer-placeholder', FRASEOLOGIA_BASE + 'components/footer.html');
}

document.addEventListener('DOMContentLoaded', carregarComponentes);
