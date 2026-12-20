/* ============================================
   FRASEOLOGIA - CONFIRMAÇÃO OBRIGATÓRIA DE DATA
   ============================================
   Componente compartilhado pelas páginas:
   - Tentativa de contato
   - Agendamento
   - Pendente usuário
   - Pendente fornecedor

   Como usar na página:
   1) Incluir após o main.js:
        <script src="../js/confirmacao-data.js"></script>
   2) Configurar (no script da página):
        configurarConfirmacaoData({
          campo: 'idDoCampoDeData',
          restringirPassado: true,     // impede datas anteriores a hoje
          limparLogAoInvalidar: true   // limpa o log se a data mudar após confirmada
        });
   3) No gerarLog da página, DEPOIS das validações existentes:
        confirmarDataAntesDe(() => {
          // ... corpo original da geração ...
        });

   Regras implementadas:
   - A fraseologia não é gerada nem copiada antes da confirmação
     explícita da data (checkbox + botão "Confirmar data"). O bloqueio
     é na lógica (gerarLog, copiarLog e o atalho Ctrl+C), não só visual.
   - Alterar a data depois de confirmada invalida a confirmação;
     alterar qualquer outro campo não invalida.
   - O dia da semana é calculado com data local (sem conversão UTC).
   - O Copiar Log da página é embrulhado automaticamente pela
     configuração; o gerarLog é embrulhado pela própria página (as
     validações dela precisam rodar antes da confirmação).
   ============================================ */

(function () {
  let campoData = null;          // input de data monitorado
  let valorConfirmado = null;    // valor 'yyyy-mm-dd' confirmado explicitamente
  let acaoPendente = null;       // callback executado após a confirmação
  let restringirPassado = false; // impede datas anteriores a hoje
  let limparLogAoInvalidar = false; // limpa o log gerado quando a data muda
  let modalAberto = false;

  const DIAS_SEMANA = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira',
    'Quinta-feira', 'Sexta-feira', 'Sábado'];

  // ---------- helpers de data (sempre locais, sem UTC) ----------

  function hojeISO() {
    const hoje = new Date();
    const mes = String(hoje.getMonth() + 1).padStart(2, '0');
    const dia = String(hoje.getDate()).padStart(2, '0');
    return `${hoje.getFullYear()}-${mes}-${dia}`;
  }

  function formatarDataISO(iso) {
    // Usa o helper compartilhado do main.js quando disponível
    // (mesma formatação local, sem UTC); mantém fallback próprio.
    if (typeof window.formatarDataBR === 'function') return window.formatarDataBR(iso);
    const [ano, mes, dia] = iso.split('-');
    return `${dia}/${mes}/${ano}`;
  }

  function diaDaSemana(iso) {
    // Construção com componentes locais: evita o deslocamento de um
    // dia causado por conversões implícitas para/de UTC.
    const [ano, mes, dia] = iso.split('-').map(Number);
    const data = new Date(ano, mes - 1, dia);
    return DIAS_SEMANA[data.getDay()];
  }

  function valorAtual() {
    return campoData ? (campoData.value || '').trim() : '';
  }

  // Há uma data preenchida que ainda não foi confirmada?
  function precisaConfirmar() {
    const valor = valorAtual();
    return !!valor && valor !== valorConfirmado;
  }

  // ---------- modal de confirmação ----------

  function criarModal() {
    if (document.getElementById('confirmacaoDataOverlay')) return;

    const overlay = document.createElement('div');
    overlay.id = 'confirmacaoDataOverlay';
    overlay.className = 'confirmacao-overlay';
    overlay.hidden = true;
    overlay.innerHTML = `
      <div class="confirmacao-box" role="dialog" aria-modal="true" aria-labelledby="confirmacaoDataTitulo">
        <h3 id="confirmacaoDataTitulo">Confira a data antes de continuar</h3>
        <div class="confirmacao-destaque">
          <p><span>Data selecionada:</span> <strong id="confirmacaoDataValor"></strong></p>
          <p><span>Dia da semana:</span> <strong id="confirmacaoDataSemana"></strong></p>
        </div>
        <p class="confirmacao-orientacao">Confira se esta é realmente a data combinada com o colaborador. Essa informação será utilizada no acompanhamento do chamado.</p>
        <label class="confirmacao-check">
          <input type="checkbox" id="confirmacaoDataCheckbox">
          <span>Conferi a data e o dia da semana com o agendamento realizado.</span>
        </label>
        <div class="confirmacao-botoes">
          <button type="button" class="btn btn-secondary" id="confirmacaoDataCorrigir">Corrigir data</button>
          <button type="button" class="btn btn-primary" id="confirmacaoDataConfirmar" disabled>Confirmar data</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);

    const checkbox = overlay.querySelector('#confirmacaoDataCheckbox');
    const botaoConfirmar = overlay.querySelector('#confirmacaoDataConfirmar');

    // O botão de confirmar só é liberado com a caixa marcada.
    checkbox.addEventListener('change', () => {
      botaoConfirmar.disabled = !checkbox.checked;
    });
    botaoConfirmar.addEventListener('click', confirmarData);
    overlay.querySelector('#confirmacaoDataCorrigir').addEventListener('click', corrigirData);

    // Clicar fora do box (ou Esc) volta ao preenchimento — nada é gerado.
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) corrigirData();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modalAberto) corrigirData();
    });
  }

  function abrirModal(acao) {
    criarModal();
    acaoPendente = typeof acao === 'function' ? acao : null;

    const valor = valorAtual();
    document.getElementById('confirmacaoDataValor').textContent = formatarDataISO(valor);
    document.getElementById('confirmacaoDataSemana').textContent = diaDaSemana(valor);

    const checkbox = document.getElementById('confirmacaoDataCheckbox');
    checkbox.checked = false;
    document.getElementById('confirmacaoDataConfirmar').disabled = true;

    document.getElementById('confirmacaoDataOverlay').hidden = false;
    modalAberto = true;
    checkbox.focus();
  }

  function fecharModal() {
    const overlay = document.getElementById('confirmacaoDataOverlay');
    if (overlay) overlay.hidden = true;
    modalAberto = false;
  }

  function confirmarData() {
    valorConfirmado = valorAtual();
    fecharModal();
    const acao = acaoPendente;
    acaoPendente = null;
    if (typeof acao === 'function') acao();
  }

  function corrigirData() {
    fecharModal();
    acaoPendente = null;
    if (campoData) {
      campoData.focus();
      campoData.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  // ---------- invalidação ao trocar a data (4.2) ----------

  function aoMudarData() {
    if (valorConfirmado === null) return; // nunca houve confirmação
    const valor = valorAtual();
    if (valor === valorConfirmado) return;

    // A data saiu do valor confirmado: a confirmação anterior é
    // invalidada automaticamente.
    valorConfirmado = null;

    // Se a página gera o log apenas no "Gerar Log", o texto antigo
    // fica defasado — limpar evita copiar um log com a data errada.
    if (limparLogAoInvalidar) {
      const log = document.getElementById('Log');
      if (log) log.innerHTML = 'Clique em "Gerar Log" para começar';
    }
    if (valor) {
      mostrarToast('Data alterada. Confirme a nova data antes de gerar ou copiar o log.', 'info');
    }
  }

  // ---------- API pública ----------

  window.configurarConfirmacaoData = function (opcoes) {
    opcoes = opcoes || {};
    campoData = document.getElementById(opcoes.campo);
    if (!campoData) return;

    restringirPassado = !!opcoes.restringirPassado;
    limparLogAoInvalidar = !!opcoes.limparLogAoInvalidar;

    // Campos de agendamento/previsão futura não aceitam datas passadas.
    if (restringirPassado) campoData.min = hojeISO();

    // Só o campo de data invalida a confirmação (4.3): alterações em
    // outros campos não exigem nova conferência.
    campoData.addEventListener('input', aoMudarData);
    campoData.addEventListener('change', aoMudarData);

    // A cópia também fica bloqueada até a confirmação (4.1). O
    // copiarLog atual da página (o do main.js ou o override da página)
    // é preservado e executado após a confirmação.
    const copiarLogOriginal = window.copiarLog;
    window.copiarLog = function () {
      const log = document.getElementById('Log');
      const texto = log ? (log.innerText || '') : '';
      const temLog = texto.trim() && !texto.includes('Clique em');
      if (!temLog || !precisaConfirmar()) {
        copiarLogOriginal();
        return;
      }
      window.confirmarDataAntesDe(copiarLogOriginal);
    };
  };

  // Portão usado pelo gerarLog de cada página, após as validações dela.
  window.confirmarDataAntesDe = function (acao) {
    if (!campoData) { acao(); return; }

    const valor = valorAtual();
    if (!valor) { acao(); return; } // sem data preenchida, nada a confirmar

    if (restringirPassado && valor < hojeISO()) {
      mostrarToast('A data não pode ser anterior a hoje!', 'warning');
      campoData.focus();
      return;
    }

    if (valor === valorConfirmado) { acao(); return; } // já confirmada

    abrirModal(acao);
  };

  // ---------- Ctrl+C (regra global do main.js) ----------
  // O atalho global copia o log direto quando nada está selecionado.
  // Enquanto a data não estiver confirmada, a cópia também é barrada.
  document.addEventListener('keydown', (e) => {
    if (!campoData) return;
    if (!(e.ctrlKey || e.metaKey)) return;
    if (e.key !== 'c' && e.key !== 'C') return;

    // Decidindo no modal: nenhum Ctrl+C enquanto a data não for conferida.
    if (modalAberto) { e.preventDefault(); return; }

    // Confirmada (ou sem data preenchida): segue o fluxo normal.
    if (!precisaConfirmar()) return;

    // Texto selecionado (página ou campo): cópia normal do navegador.
    const selecao = window.getSelection ? String(window.getSelection()) : '';
    if (selecao.length > 0) return;
    const ativo = document.activeElement;
    if (ativo && (ativo.tagName === 'INPUT' || ativo.tagName === 'TEXTAREA')) {
      const inicio = ativo.selectionStart;
      const fim = ativo.selectionEnd;
      if (inicio !== null && fim !== null && fim > inicio) return;
    }

    // Sem log gerado, nada a proteger: deixa o aviso padrão agir.
    const log = document.getElementById('Log');
    const texto = log ? (log.innerText || '') : '';
    if (!texto.trim() || texto.includes('Clique em')) return;

    // Bloqueia a cópia e pede a confirmação da data.
    e.preventDefault();
    e.stopImmediatePropagation();
    window.confirmarDataAntesDe(() => window.copiarLog());
  });
})();
