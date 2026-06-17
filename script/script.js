// ============================================================
//  HYDROFLOW — script.js
//  Sistema de lembretes com agendamento real por intervalo,
//  janela de horário configurável e painel de notificações.
// ============================================================

// ── ESTADO DA APLICAÇÃO ──────────────────────────────────────
const appState = {
    usuario: {
        nome: "",
        peso: 0,
        atividade: "baixo",
        intervaloHoras: 1
    },
    metaDiaria: 2000,
    consumoAtual: 0,
    historicoSemana: { Seg: 0, Ter: 0, Qua: 0, Qui: 0, Sex: 0, Sab: 0, Dom: 0 },
    diaAtual: 0,

    notificacoes: {
        ativas: false,
        intervaloHoras: 1,   // horas entre lembretes
        horaInicio: "07:00", // janela de silêncio: início
        horaFim: "22:00",    // janela de silêncio: fim
        timerId: null,       // ID do setInterval
        proximaHora: null    // Date da próxima notif programada
    }
};

const mapaDias = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sab"];

// Frases motivacionais para as notificações
const frasesMotivacionais = [
    "Seu corpo agradece cada gole! 💙",
    "Hidratação é saúde. Beba água agora!",
    "Mais uma vez — você consegue! 💪",
    "Não esqueça: água é vida! 🌊",
    "Hora de abastecer o corpo, campeão(ã)! 🏆",
    "Um copo de água te espera! ✨",
    "Cuide-se hoje para brilhar amanhã! 💧"
];

// ── 1. CALCULAR META E AVANÇAR ───────────────────────────────
function calcularMetaEAvancar() {
    const nome      = document.getElementById("nome").value.trim();
    const peso      = parseFloat(document.getElementById("peso").value);
    const atividade = document.querySelector('input[name="atividade"]:checked').value;
    const intervalo = parseInt(document.querySelector('input[name="horario"]:checked').value);

    if (!nome || isNaN(peso) || peso <= 0) {
        alert("Por favor, insira o seu nome e peso corretamente.");
        return;
    }

    appState.usuario = { nome, peso, atividade, intervaloHoras: intervalo };

    let metaCalculada = peso * 35;
    if (atividade === "moderado") metaCalculada += 500;
    if (atividade === "alto")     metaCalculada += 1000;

    appState.metaDiaria = metaCalculada;

    // Pré-configurar o intervalo de notificações com o valor escolhido no cadastro
    appState.notificacoes.intervaloHoras = intervalo;

    document.getElementById("resultado-nome").textContent         = nome;
    document.getElementById("meta-calculada-valor").textContent   = metaCalculada;
    document.getElementById("aviso-notificacao").textContent      =
        `Lembretes a cada ${intervalo}h configurados — você pode ajustá-los pelo sino 🔔`;

    document.getElementById("menu-navegacao").classList.add("no-display");
    mudarTelaDoSistema("tela-resultado");
}

// ── 2. INICIAR O APP ─────────────────────────────────────────
function iniciarAplicativo() {
    document.getElementById("meta-valor").textContent =
        appState.metaDiaria;

    document.getElementById("data-atual").textContent =
        new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'short' });

    document.getElementById("input-perfil-nome").value      = appState.usuario.nome;
    document.getElementById("input-perfil-peso").value      = appState.usuario.peso;
    document.getElementById("input-perfil-atividade").value = appState.usuario.atividade;

    document.getElementById("menu-navegacao").classList.remove("no-display");

    appState.consumoAtual = 0;
    atualizarInterfaceAgua();
    atualizarGraficoSemanal();
    mudarTela("tela-home");

    // Pedir permissão de notificações assim que o usuário começa
    pedirPermissaoEIniciarLembretes();
}

// ── 3. ADICIONAR QUANTIDADE PERSONALIZADA ────────────────────
function adicionarAguaCustomizada() {
    const inputCustom = document.getElementById("input-qtd-customizada");
    const quantidade  = parseInt(inputCustom.value);

    if (isNaN(quantidade) || quantidade <= 0) {
        alert("Por favor, digite uma quantidade de ml válida.");
        return;
    }

    adicionarAgua(quantidade);
    inputCustom.value = "";
}

// ── 4. ADICIONAR ÁGUA ────────────────────────────────────────
function adicionarAgua(quantidade) {
    if (appState.consumoAtual >= appState.metaDiaria) return;

    appState.consumoAtual += quantidade;

    if (appState.consumoAtual > appState.metaDiaria) {
        appState.consumoAtual = appState.metaDiaria;
    }

    const diaHoje = mapaDias[new Date().getDay()];
    if (appState.historicoSemana.hasOwnProperty(diaHoje)) {
        appState.historicoSemana[diaHoje] = appState.consumoAtual;
    }

    atualizarInterfaceAgua();
    atualizarGraficoSemanal();
    dispararNotificacaoImediata(quantidade);
    salvarEstado();
}

// ── 5. ATUALIZAR INTERFACE DA GOTA ───────────────────────────
function atualizarInterfaceAgua() {
    const porcentagem = Math.round((appState.consumoAtual / appState.metaDiaria) * 100) || 0;

    document.getElementById("consumo-total").textContent    = appState.consumoAtual;
    document.getElementById("porcentagem-texto").textContent = `${porcentagem}%`;

    let alturaCSS = porcentagem > 0 ? porcentagem * 1.65 : 0;
    document.getElementById("gota-agua").style.height = `${Math.min(alturaCSS, 185)}%`;

    const alcancouLimite = appState.consumoAtual >= appState.metaDiaria;

    document.getElementById("btn-copo-p").disabled             = alcancouLimite;
    document.getElementById("btn-copo-m").disabled             = alcancouLimite;
    document.getElementById("btn-garrafa").disabled            = alcancouLimite;
    document.getElementById("btn-adicionar-customizado").disabled = alcancouLimite;
    document.getElementById("input-qtd-customizada").disabled  = alcancouLimite;

    const msgLimite = document.getElementById("mensagem-limite");
    alcancouLimite
        ? msgLimite.classList.remove("no-display")
        : msgLimite.classList.add("no-display");
}

// ── 6. GRÁFICO SEMANAL ───────────────────────────────────────
function atualizarGraficoSemanal() {
    let totalLiters = 0;

    for (const dia in appState.historicoSemana) {
        const mlBebido = appState.historicoSemana[dia];
        totalLiters += mlBebido;

        const alturaPorcentagem =
            Math.min(Math.round((mlBebido / appState.metaDiaria) * 100), 100) || 0;

        const el = document.getElementById(`barra-${dia.toLowerCase()}`);
        if (el) el.style.height = `${alturaPorcentagem}%`;
    }

    document.getElementById("total-semana").textContent =
        (totalLiters / 1000).toFixed(2);
}

// ── 7. SALVAR PERFIL ─────────────────────────────────────────
function salvarPerfil() {
    const novoNome      = document.getElementById("input-perfil-nome").value.trim();
    const novoPeso      = parseFloat(document.getElementById("input-perfil-peso").value);
    const novaAtividade = document.getElementById("input-perfil-atividade").value;

    if (!novoNome || isNaN(novoPeso) || novoPeso <= 0) {
        alert("Valores inválidos para atualização.");
        return;
    }

    appState.usuario.nome      = novoNome;
    appState.usuario.peso      = novoPeso;
    appState.usuario.atividade = novaAtividade;

    let novaMeta = novoPeso * 35;
    if (novaAtividade === "moderado") novaMeta += 500;
    if (novaAtividade === "alto")     novaMeta += 1000;

    appState.metaDiaria = novaMeta;
    document.getElementById("meta-valor").textContent = novaMeta;

    atualizarInterfaceAgua();
    salvarEstado();
    alert("Perfil atualizado com sucesso!");
    mudarTela("tela-home");
}

// ── 8. NOTIFICAÇÃO IMEDIATA (quando bebe água) ───────────────
function dispararNotificacaoImediata(mlAdicionado) {
    if (Notification.permission !== "granted") return;

    if (appState.consumoAtual >= appState.metaDiaria) {
        new Notification("HydroFlow 🎉", {
            body: `Incrível, ${appState.usuario.nome}! Você atingiu 100% da sua meta de hidratação hoje!`,
            icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><text y='28' font-size='28'>💧</text></svg>"
        });
    } else {
        const pct = Math.round((appState.consumoAtual / appState.metaDiaria) * 100);
        const faltam = appState.metaDiaria - appState.consumoAtual;
        new Notification("HydroFlow 💧", {
            body: `+${mlAdicionado}ml adicionados! Você está ${pct}% da meta. Faltam ${faltam}ml.`,
            icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><text y='28' font-size='28'>💧</text></svg>"
        });
    }
}

// ── 9. SISTEMA DE LEMBRETES AGENDADOS ────────────────────────

// Verifica se agora está dentro da janela de horário permitida
function dentroDaJanela() {
    const agora   = new Date();
    const hAgora  = agora.getHours() * 60 + agora.getMinutes();

    const [hIni, mIni] = appState.notificacoes.horaInicio.split(":").map(Number);
    const [hFim, mFim] = appState.notificacoes.horaFim.split(":").map(Number);

    const inicio = hIni * 60 + mIni;
    const fim    = hFim * 60 + mFim;

    return hAgora >= inicio && hAgora <= fim;
}

// Calcula a data/hora da próxima notificação
function calcularProximaNotif() {
    const agora    = new Date();
    const intervMs = appState.notificacoes.intervaloHoras * 60 * 60 * 1000;
    return new Date(agora.getTime() + intervMs);
}

// Formata a hora para exibição (HH:MM)
function formatarHora(date) {
    return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

// Dispara o lembrete agendado
function dispararLembrete() {
    if (!appState.notificacoes.ativas) return;
    if (Notification.permission !== "granted")  return;
    if (appState.consumoAtual >= appState.metaDiaria) return; // meta já atingida

    if (!dentroDaJanela()) {
        atualizarProximaNotifUI();
        return; // fora da janela, pula mas mantém o timer
    }

    const falta   = appState.metaDiaria - appState.consumoAtual;
    const pct     = Math.round((appState.consumoAtual / appState.metaDiaria) * 100);
    const frase   = frasesMotivacionais[Math.floor(Math.random() * frasesMotivacionais.length)];
    const nome    = appState.usuario.nome || "você";

    new Notification(`Hora de beber água, ${nome}! 💧`, {
        body: `Você está em ${pct}% (${appState.consumoAtual}ml). Ainda faltam ${falta}ml. ${frase}`,
        icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><text y='28' font-size='28'>💧</text></svg>",
        badge: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><text y='28' font-size='28'>💧</text></svg>"
    });

    // Atualiza a próxima hora na UI
    appState.notificacoes.proximaHora = calcularProximaNotif();
    atualizarProximaNotifUI();
}

// Inicia o agendamento de lembretes (setInterval)
function iniciarAgendamento() {
    pararAgendamento(); // limpa qualquer timer anterior

    const intervMs = appState.notificacoes.intervaloHoras * 60 * 60 * 1000;

    appState.notificacoes.timerId     = setInterval(dispararLembrete, intervMs);
    appState.notificacoes.proximaHora = calcularProximaNotif();

    atualizarProximaNotifUI();
}

// Para o agendamento
function pararAgendamento() {
    if (appState.notificacoes.timerId !== null) {
        clearInterval(appState.notificacoes.timerId);
        appState.notificacoes.timerId     = null;
        appState.notificacoes.proximaHora = null;
    }
}

// Pede permissão ao SO e, se concedida, inicia lembretes com o intervalo do cadastro
async function pedirPermissaoEIniciarLembretes() {
    if (!("Notification" in window)) return;

    let permissao = Notification.permission;

    if (permissao === "default") {
        permissao = await Notification.requestPermission();
    }

    if (permissao === "granted") {
        // Ativa automaticamente com o intervalo escolhido no cadastro
        appState.notificacoes.ativas = true;
        iniciarAgendamento();
        atualizarUINotificacoes();
    }
}

// ── 10. PAINEL DE NOTIFICAÇÕES ───────────────────────────────

function abrirPainelNotif() {
    // Sincroniza os controles do painel com o estado atual
    const toggle = document.getElementById("toggle-notif");
    toggle.checked = appState.notificacoes.ativas;

    // Sincroniza intervalo
    const radios = document.querySelectorAll('input[name="notif-intervalo"]');
    radios.forEach(r => {
        r.checked = parseInt(r.value) === appState.notificacoes.intervaloHoras;
    });

    // Sincroniza horários
    document.getElementById("notif-inicio").value = appState.notificacoes.horaInicio;
    document.getElementById("notif-fim").value     = appState.notificacoes.horaFim;

    // Mostra/oculta seção de configurações
    const config = document.getElementById("notif-config");
    appState.notificacoes.ativas
        ? config.classList.remove("no-display")
        : config.classList.add("no-display");

    atualizarProximaNotifUI();

    document.getElementById("overlay-notif").classList.add("aberto");
    document.getElementById("painel-notif").classList.add("aberto");
}

function fecharPainelNotif() {
    document.getElementById("overlay-notif").classList.remove("aberto");
    document.getElementById("painel-notif").classList.remove("aberto");
}

// Toggle ativar / desativar lembretes
async function alternarNotificacoes() {
    const toggle = document.getElementById("toggle-notif");

    if (toggle.checked) {
        // Ativar: pede permissão se necessário
        if (!("Notification" in window)) {
            alert("Seu navegador não suporta notificações.");
            toggle.checked = false;
            return;
        }

        let permissao = Notification.permission;

        if (permissao === "default") {
            permissao = await Notification.requestPermission();
        }

        if (permissao !== "granted") {
            alert("Permissão de notificação negada. Habilite nas configurações do navegador.");
            toggle.checked = false;
            return;
        }

        appState.notificacoes.ativas = true;
        iniciarAgendamento();
        document.getElementById("notif-config").classList.remove("no-display");

    } else {
        // Desativar
        appState.notificacoes.ativas = false;
        pararAgendamento();
        document.getElementById("notif-config").classList.add("no-display");
    }

    atualizarUINotificacoes();
}

// Salva as configurações do painel
function salvarConfigNotif() {
    const intervalo = parseInt(
        document.querySelector('input[name="notif-intervalo"]:checked').value
    );
    const inicio = document.getElementById("notif-inicio").value;
    const fim    = document.getElementById("notif-fim").value;

    if (inicio >= fim) {
        alert("O horário de início deve ser antes do horário de término.");
        return;
    }

    appState.notificacoes.intervaloHoras = intervalo;
    appState.notificacoes.horaInicio     = inicio;
    appState.notificacoes.horaFim        = fim;

    if (appState.notificacoes.ativas) {
        iniciarAgendamento(); // reinicia com novo intervalo
    }

    atualizarUINotificacoes();
    salvarEstado();
    fecharPainelNotif();

    // Toast de confirmação
    mostrarToast(`✅ Lembretes a cada ${intervalo}h entre ${inicio} e ${fim}`);
}

// Atualiza todos os elementos visuais do sino e painel
function atualizarUINotificacoes() {
    const ativo  = appState.notificacoes.ativas;
    const btnSino = document.getElementById("btn-notif");
    const badge   = document.getElementById("notif-badge");
    const dot     = document.getElementById("notif-status-dot");
    const card    = document.getElementById("notif-status-card");
    const titulo  = document.getElementById("notif-status-titulo");
    const desc    = document.getElementById("notif-status-desc");

    if (ativo) {
        btnSino.classList.add("ativo");
        badge.classList.add("visivel");
        dot.classList.add("ativo");
        card.classList.add("ativo");
        titulo.textContent = "Lembretes ativos";
        desc.textContent   = `A cada ${appState.notificacoes.intervaloHoras}h · ${appState.notificacoes.horaInicio}–${appState.notificacoes.horaFim}`;
    } else {
        btnSino.classList.remove("ativo");
        badge.classList.remove("visivel");
        dot.classList.remove("ativo");
        card.classList.remove("ativo");
        titulo.textContent = "Notificações desativadas";
        desc.textContent   = "Ative para receber lembretes de hidratação";
    }
}

// Mostra a próxima hora agendada no painel
function atualizarProximaNotifUI() {
    const el = document.getElementById("proxima-notif-hora");
    if (!el) return;

    if (appState.notificacoes.proximaHora && appState.notificacoes.ativas) {
        el.textContent = formatarHora(appState.notificacoes.proximaHora);
    } else {
        el.textContent = "—";
    }
}

// Notificação de teste imediato
function testarNotificacao() {
    if (Notification.permission !== "granted") {
        alert("Permissão de notificação não concedida.");
        return;
    }

    const nome  = appState.usuario.nome || "você";
    const frase = frasesMotivacionais[Math.floor(Math.random() * frasesMotivacionais.length)];
    const pct   = Math.round((appState.consumoAtual / appState.metaDiaria) * 100);

    new Notification(`Hora de beber água, ${nome}! 💧`, {
        body: `Você está em ${pct}% da meta hoje. ${frase}`,
        icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><text y='28' font-size='28'>💧</text></svg>"
    });

    mostrarToast("Notificação de teste enviada! 🔔");
}

// ── 11. TOAST DE FEEDBACK ────────────────────────────────────
function mostrarToast(msg) {
    // Remove toast anterior se existir
    const anterior = document.getElementById("hf-toast");
    if (anterior) anterior.remove();

    const toast = document.createElement("div");
    toast.id = "hf-toast";
    toast.textContent = msg;
    Object.assign(toast.style, {
        position: "absolute",
        bottom: "90px",
        left: "50%",
        transform: "translateX(-50%)",
        background: "#001e3c",
        color: "#fff",
        padding: "10px 18px",
        borderRadius: "30px",
        fontSize: "0.82rem",
        fontWeight: "600",
        whiteSpace: "nowrap",
        zIndex: "999",
        opacity: "0",
        transition: "opacity 0.3s ease"
    });

    document.querySelector(".app.container").appendChild(toast);
    requestAnimationFrame(() => { toast.style.opacity = "1"; });

    setTimeout(() => {
        toast.style.opacity = "0";
        setTimeout(() => toast.remove(), 400);
    }, 2800);
}

// ── 12. NAVEGAÇÃO ────────────────────────────────────────────
function mudarTela(idTelaDestino) {
    document.querySelectorAll(".nav-item").forEach(btn => btn.classList.remove("ativo"));

    if (idTelaDestino === 'tela-evolucao') document.getElementById("nav-btn-evolucao").classList.add("ativo");
    if (idTelaDestino === 'tela-home')     document.getElementById("nav-btn-home").classList.add("ativo");
    if (idTelaDestino === 'tela-perfil')   document.getElementById("nav-btn-perfil").classList.add("ativo");

    mudarTelaDoSistema(idTelaDestino);
}

function mudarTelaDoSistema(idTela) {
    document.querySelectorAll(".tela").forEach(t => t.classList.remove("ativa"));
    document.getElementById(idTela).classList.add("ativa");
}
function salvarEstado() {
    const estadoParaSalvar = {
        usuario: appState.usuario,
        metaDiaria: appState.metaDiaria,
        consumoAtual: appState.consumoAtual,
        historicoSemana: appState.historicoSemana,
        notificacoes: {
            ativas: appState.notificacoes.ativas,
            intervaloHoras: appState.notificacoes.intervaloHoras,
            horaInicio: appState.notificacoes.horaInicio,
            horaFim: appState.notificacoes.horaFim
        }
    };
    localStorage.setItem("hydroflow", JSON.stringify(estadoParaSalvar));
}

function carregarEstado() {
    const dadosSalvos = localStorage.getItem("hydroflow");
    if (!dadosSalvos) return false;

    const dados = JSON.parse(dadosSalvos);
    Object.assign(appState, dados);

    // Verifica se mudou o dia e zera o consumo
    const diaAgora = new Date().getDay();
    if (appState.diaAtual !== diaAgora) {
        appState.consumoAtual = 0;
        appState.diaAtual = diaAgora;
    }

    return true;
}
// ── INIT ─────────────────────────────────────────────────────
window.addEventListener("DOMContentLoaded", () => {
    atualizarUINotificacoes();

    if (carregarEstado()) {
        iniciarAplicativo();
    }
});