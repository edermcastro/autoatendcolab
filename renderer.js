const listView = document.getElementById('list-view');
const observationView = document.getElementById('obs-view');

// Novos elementos do layout redesenhado
const queueTableBody = document.getElementById('queue-table-body');
const queueEmpty = document.getElementById('queue-empty');
const queueCount = document.getElementById('queue-count');
const currentCard = document.getElementById('current-card');
const noCurrentCard = document.getElementById('no-current');
const cardTicket = document.getElementById('card-ticket');
const cardStatusBadge = document.getElementById('card-status-badge');
const cardClientName = document.getElementById('card-client-name');
const cardService = document.getElementById('card-service');
const cardType = document.getElementById('card-type');
const nextButton = document.getElementById('next-button');
const recallButton = document.getElementById('recall-button');
const forwardButton = document.getElementById('forward-button');
const logoutButton = document.getElementById('logout-button');
const observationText = document.getElementById('observation-text');
const saveButton = document.getElementById('save-button');
const selectedItemNameSpan = document.getElementById('selected-item-name');
const idAtend = document.getElementById('idAtend');
const counterStart = document.getElementById('counter-start');

// Elementos do Modal de Encaminhamento
const forwardView = document.getElementById('forward-view');
const operatorsList = document.getElementById('operators-list');
const closeForward = document.getElementById('close-forward');
const forwardTicketSpan = document.getElementById('forward-ticket');

let currentData = [];
let selectedItemId = null;
let selectedItemName = '';

// ===========================
// FLAG que trava o ID do atendimento chamado.
// Quando o call-next retorna e define o atendimento atual,
// este flag impede que atualizações da fila sobrescrevam o selectedItemId.
// ===========================
let calledAtendimentoData = null; // Guarda os dados completos do atendimento chamado

window.electronAPI.onLoadData((data) => {
    // Se já estiver em atendimento, ignora atualizações da lista para evitar flickering no botão
    if (localStorage.getItem('atendimentoAtual')) {
        return;
    }
    if (!data) {
        return;
    }
    populateQueueTable(data);
});

async function initializeSocket() {
    if (typeof window.electronAPI === 'undefined' || !window.electronAPI.getPusherConfig) {
        console.error('electronAPI not available or getPusherConfig method missing.');
        return;
    }

    const config = await window.electronAPI.getPusherConfig();
    let host = config.host;

    const tenantId = localStorage.getItem('tenantId');
    const token = localStorage.getItem('authToken');
    const colab = localStorage.getItem('selectedOperator');

    //! checa se ja tem o colabId e o tenantId
    if (tenantId && token) {
        // Conexão Socket.io adaptada do Pusher
        const socket = io(host, {
            auth: { token },
            extraHeaders: { 
                'x-tenant-id': tenantId,
                'x-colab': colab || 'N/A'
            }
        });

        socket.on('connect', () => {
            console.log('Socket.io conectado ao host: ', host);
        });

        // Evento que substitui o bind do Pusher
        socket.on('queueUpdate', (data) => {
            console.log('Notificação de fila recebida:', data);
            // Avisa o processo principal que houve mudança. 
            // O main vai buscar a lista completa e atualizar todas as janelas.
            window.electronAPI.updateQueue();
        });

        socket.on('error', (err) => {
            console.error('Socket.io connection error: ', err);
        });

    } else {
        console.warn('User not authenticated or tenantId not available. WebSocket not connected.');
    }
}

initializeSocket();

//chama o proximo da fila ao abrir a janela de atendimentos
window.electronAPI.selectAtendID((data) => {
    nextButton.disabled = true;
    if (!data) {
        showNoCurrentCard('Ninguém aguardando atendimento');
        return;
    }

    // Trava os dados do atendimento chamado para que atualizações da fila
    // NÃO sobrescrevam quem foi chamado.
    calledAtendimentoData = data;
    selectedItemId = data._id ?? null;
    selectedItemName = data.clientName ?? '';

    // Atualiza a tabela da fila (sem afetar o card atual)
    // populateQueueTable já NÃO mexe no selectedItemId quando calledAtendimentoData está travado
    showListView();

    // Mostra o card do atendimento chamado
    showCurrentCard(data);
});

window.electronAPI.showObservation(() => {
    window.electronAPI.iniciaAtendimento(selectedItemId);
    showObservationView(); // Muda para a tela de observação
});

function isForwardedToMe(item) {
    if (!item) return false;
    const colabId = localStorage.getItem('idOperator');
    if (!colabId) return false;
    const itemColabId = (item.collaboratorId && typeof item.collaboratorId === 'object')
        ? item.collaboratorId._id
        : item.collaboratorId;
    return String(itemColabId) === String(colabId);
}

// Função para popular a tabela da fila
function populateQueueTable(proximos) {
    const atendimentoEmAndamentoId = localStorage.getItem('atendimentoAtual');
    const atendimentoEmAndamentoNome = localStorage.getItem('atendimentoAtualNome');

    if (!Array.isArray(proximos)) {
        let datastorage = localStorage.getItem('proximos');
        proximos = JSON.parse(datastorage || '[]');
    }

    queueTableBody.innerHTML = '';

    // Se estiver em atendimento ativo: mostra o cliente atual no topo da lista
    if (atendimentoEmAndamentoId) {
        const trAtual = document.createElement('tr');
        trAtual.style.backgroundColor = 'rgba(40, 167, 69, 0.15)';
        trAtual.innerHTML = `
            <td class="ticket-cell ticket-normal">---</td>
            <td><strong>${(atendimentoEmAndamentoNome || '---').toUpperCase()}</strong></td>
            <td>Em Andamento</td>
            <td><span class="badge badge-atendendo">ATENDENDO</span></td>
        `;
        queueTableBody.appendChild(trAtual);
    }

    const totalCount = (atendimentoEmAndamentoId ? 1 : 0) + (proximos ? proximos.length : 0);

    if (totalCount === 0) {
        queueEmpty.style.display = 'flex';
        document.querySelector('.queue-table').style.display = 'none';
        queueCount.textContent = '0';
    } else {
        queueEmpty.style.display = 'none';
        document.querySelector('.queue-table').style.display = 'table';
        queueCount.textContent = totalCount;

        if (Array.isArray(proximos)) {
            proximos.forEach((item) => {
                const tr = document.createElement('tr');
                const isPreferencial = item.ticketNumber && item.ticketNumber.startsWith('P');
                const isForwarded = isForwardedToMe(item);

                let statusBadgeHtml = '';
                if (isForwarded) {
                    statusBadgeHtml = `<span class="badge badge-encaminhado">ENCAMINHADO</span>`;
                } else if (isPreferencial) {
                    statusBadgeHtml = `<span class="type-preferencial">PREFERENCIAL</span>`;
                } else {
                    statusBadgeHtml = `<span class="type-normal">NORMAL</span>`;
                }

                tr.innerHTML = `
                    <td class="ticket-cell ${isPreferencial ? 'ticket-preferencial' : 'ticket-normal'}">${item.ticketNumber || '---'}</td>
                    <td>${(item.clientName || '---').toUpperCase()}</td>
                    <td>${item.serviceName || 'Atendimento'}</td>
                    <td>${statusBadgeHtml}</td>
                `;
                
                queueTableBody.appendChild(tr);
            });
        }
    }

    if (atendimentoEmAndamentoId) {
        // Em atendimento: mostra card de atendimento no painel direito
        currentCard.style.display = 'flex';
        noCurrentCard.style.display = 'none';
        cardTicket.textContent = '';
        cardStatusBadge.textContent = 'Atendendo';
        cardStatusBadge.className = 'card-badge badge-atendendo';
        cardClientName.textContent = (atendimentoEmAndamentoNome || '').toUpperCase();
        cardService.textContent = '';
        cardType.textContent = '';
        nextButton.disabled = true;
        recallButton.disabled = true;
        forwardButton.disabled = true;
        return;
    }

    // CORREÇÃO DO BUG: Só atualiza selectedItemId se NÃO houver um atendimento já chamado (travado)
    if (!calledAtendimentoData) {
        // Nenhum atendimento foi chamado ainda, pode selecionar o primeiro
        const firstItem = proximos && proximos[0];
        if (firstItem) {
            selectedItemId = firstItem._id;
            selectedItemName = firstItem.clientName;
        } else {
            selectedItemId = null;
            selectedItemName = '';
        }

        const forwardedItem = proximos && proximos.find(item => isForwardedToMe(item));
        const callNextBtn = document.getElementById('call-next-btn');

        // Sem atendimento chamado: configura noCurrentCard
        if (!currentCard.style.display || currentCard.style.display === 'none') {
            noCurrentCard.style.display = 'flex';
            const titleH2 = noCurrentCard.querySelector('h2');
            const descP = noCurrentCard.querySelector('p');

            if (forwardedItem) {
                if (titleH2) titleH2.textContent = 'Cliente Encaminhado';
                if (descP) descP.textContent = `Cliente encaminhado para você: ${(forwardedItem.clientName || '---').toUpperCase()}`;
                if (callNextBtn) callNextBtn.textContent = 'CHAMAR ENCAMINHADO';
            } else {
                if (titleH2) titleH2.textContent = 'Aguardando Chamada';
                if (descP) descP.textContent = 'Clique no botão abaixo para chamar o próximo cliente';
                if (callNextBtn) callNextBtn.textContent = 'CHAMAR PRÓXIMO';
            }
        }
    }
    // Se calledAtendimentoData está definido, NÃO toca no selectedItemId — mantém o que foi chamado.
}

// Configura o evento do botão de chamar próximo / encaminhado na noCurrentCard
const callNextBtn = document.getElementById('call-next-btn');
if (callNextBtn) {
    callNextBtn.addEventListener('click', () => {
        if (window.electronAPI && window.electronAPI.chamarFila) {
            window.electronAPI.chamarFila();
        }
    });
}

// Mostra o card do atendimento atual (chamado)
function showCurrentCard(data) {
    currentCard.style.display = 'flex';
    noCurrentCard.style.display = 'none';

    cardTicket.textContent = data.ticketNumber || '---';
    
    const statusText = data.status === 'Atendendo' ? 'Atendendo' : 'Chamado';
    cardStatusBadge.textContent = statusText;
    cardStatusBadge.className = `card-badge ${data.status === 'Atendendo' ? 'badge-atendendo' : 'badge-chamado'}`;
    
    cardClientName.textContent = (data.clientName || '---').toUpperCase();
    cardService.textContent = (data.serviceName || 'ATENDIMENTO').toUpperCase();
    
    const isPreferencial = data.ticketNumber && data.ticketNumber.startsWith('P');
    cardType.textContent = isPreferencial ? 'PREFERENCIAL' : 'NORMAL';
    cardType.className = `card-type ${isPreferencial ? 'type-preferencial' : ''}`;

    // Habilita os botões
    setTimeout(() => {
        nextButton.disabled = false;
        recallButton.disabled = false;
        forwardButton.disabled = false;
    }, 500);
}

function showNoCurrentCard(message) {
    currentCard.style.display = 'none';
    noCurrentCard.style.display = 'flex';
    noCurrentCard.querySelector('p').textContent = message || 'Nenhum atendimento chamado';
}


// Verifica o estado ao carregar a janela
document.addEventListener('DOMContentLoaded', () => {
    const atendimentoEmAndamentoId = localStorage.getItem('atendimentoAtual');
    if (atendimentoEmAndamentoId) {
        // Se um atendimento está em andamento, a tela de observação deve ser mostrada
        selectedItemId = atendimentoEmAndamentoId;
        selectedItemName = localStorage.getItem('atendimentoAtualNome');
        selectedItemNameSpan.innerHTML = `<u> ${(selectedItemName || '').toUpperCase()} </u>`;
        showObservationView();
    }
});


//mostra a tela de listagem e permite iniciar o atendimento
function showListView() {
    listView.style.display = 'block';
    forwardView.style.display = 'none';
    observationView.style.display = 'none';
    observationText.value = ''; // Limpa a textarea
}

showListView();


//inicia o atendimento
function showObservationView() {
    if (!selectedItemId) return; // Não muda se nada estiver selecionado
    listView.style.display = 'none';
    observationView.style.display = 'block';
}

// Elementos do Modal de Confirmação do Nome do Cliente
const confirmNameView = document.getElementById('confirm-name-view');
const confirmClientNameInput = document.getElementById('confirm-client-name-input');
const closeConfirmName = document.getElementById('close-confirm-name');
const cancelConfirmNameBtn = document.getElementById('cancel-confirm-name-btn');
const startConfirmNameBtn = document.getElementById('start-confirm-name-btn');

function closeConfirmNameModal() {
    confirmNameView.style.display = 'none';
}

closeConfirmName.addEventListener('click', closeConfirmNameModal);
cancelConfirmNameBtn.addEventListener('click', closeConfirmNameModal);

// Evento do botão "Iniciar atendimento" (INICIAR) -> Abre o modal de confirmação do nome
nextButton.addEventListener('click', () => {
    const idToStart = calledAtendimentoData ? calledAtendimentoData._id : selectedItemId;
    const nameToStart = calledAtendimentoData ? calledAtendimentoData.clientName : selectedItemName;

    if (idToStart !== null) {
        confirmClientNameInput.value = nameToStart || '';
        confirmNameView.style.display = 'flex';
        confirmClientNameInput.focus();
    } else {
        console.warn("Nenhum item selecionado para 'Iniciar'");
    }
});

// Evento de confirmação do nome no modal
startConfirmNameBtn.addEventListener('click', () => {
    const idToStart = calledAtendimentoData ? calledAtendimentoData._id : selectedItemId;
    const finalClientName = confirmClientNameInput.value.trim();

    if (idToStart !== null) {
        closeConfirmNameModal();

        // Salva o estado de atendimento no localStorage
        localStorage.setItem('atendimentoAtual', idToStart);
        localStorage.setItem('atendimentoAtualNome', finalClientName);

        // Atualiza o span da tela de observação
        selectedItemId = idToStart;
        selectedItemName = finalClientName;
        selectedItemNameSpan.innerHTML = `<u> ${(finalClientName || '').toUpperCase()} </u>`;

        // Notifica o main process com o nome corrigido/confirmado
        window.electronAPI.atendimentoIniciado(idToStart, finalClientName);
        window.electronAPI.iniciaAtendimento({ itemId: idToStart, clientName: finalClientName });

        // Limpa o travamento — atendimento foi iniciado
        calledAtendimentoData = null;

        showObservationView(); // Muda para a tela de observação
    }
});

// Evento do botão RECHAMAR
recallButton.addEventListener('click', () => {
    if (calledAtendimentoData) {
        // Re-chama o mesmo atendimento (pode tocar som, exibir no painel, etc.)
        window.electronAPI.rechamarAtendimento(calledAtendimentoData._id);
        
        // Feedback visual
        recallButton.textContent = 'RECHAMANDO...';
        recallButton.disabled = true;
        setTimeout(() => {
            recallButton.textContent = 'RECHAMAR';
            recallButton.disabled = false;
        }, 2000);
    }
});

// Evento do botão ENCAMINHAR
forwardButton.addEventListener('click', async () => {
    if (calledAtendimentoData) {
        forwardTicketSpan.textContent = calledAtendimentoData.ticketNumber;
        forwardView.style.display = 'flex';
        
        // Carrega operadores
        operatorsList.innerHTML = '<p style="color: #aaa; padding: 20px; text-align: center;">Carregando atendentes...</p>';
        const response = await window.electronAPI.getOperators();
        
        if (response.success && response.operators) {
            operatorsList.innerHTML = '';
            
            response.operators.forEach(op => {
                const item = document.createElement('div');
                item.className = 'operator-item';
                item.textContent = op.name;
                item.onclick = () => {
                    if (confirm(`Encaminhar para ${op.name}?`)) {
                        window.electronAPI.encaminharAtendimento({
                            itemId: calledAtendimentoData._id,
                            collaboratorId: op._id
                        });
                        forwardView.style.display = 'none';
                        
                        // Limpa o atendimento atual pois foi encaminhado
                        localStorage.removeItem('atendimentoAtual');
                        localStorage.removeItem('atendimentoAtualNome');
                        calledAtendimentoData = null;
                        selectedItemId = null;
                        showListView();
                    }
                };
                operatorsList.appendChild(item);
            });
            
            if (response.operators.length === 0) {
                operatorsList.innerHTML = '<p style="color: #aaa; padding: 20px; text-align: center;">Nenhum outro atendente disponível.</p>';
            }
        } else {
            operatorsList.innerHTML = `<p style="color: #e74c3c; padding: 20px; text-align: center;">${response.message || 'Erro ao carregar atendentes.'}</p>`;
        }
    }
});

closeForward.addEventListener('click', () => {
    forwardView.style.display = 'none';
});

logoutButton.addEventListener('click', () => {
    window.electronAPI.logoutApp();
});

//
// // Evento do botão "Salvar"
saveButton.addEventListener('click', () => {
    const observation = observationText.value;
    if (selectedItemId !== null) {
        // Limpa o estado de atendimento
        localStorage.removeItem('atendimentoAtual');
        localStorage.removeItem('atendimentoAtualNome');
        window.electronAPI.atendimentoFinalizado();

        // Limpa o travamento
        calledAtendimentoData = null;

        window.electronAPI.saveObservation({ itemId: selectedItemId, observation: observation });
        window.location.reload();
    }
});
