document.addEventListener('DOMContentLoaded', () => {
    const btnDaily = document.getElementById('btn-daily');
    const btnMonthly = document.getElementById('btn-monthly');
    const tableBody = document.getElementById('score-table-body');
    const totalCount = document.getElementById('total-count');

    let currentPeriod = 'today';

    const formatDateTime = (dateStr) => {
        if (!dateStr) return '-';
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return '-';
        return d.toLocaleString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        });
    };

    const loadScore = async (period) => {
        currentPeriod = period;
        tableBody.innerHTML = '<tr><td colspan="4" class="empty-state">Carregando dados...</td></tr>';
        
        try {
            const data = await window.electronAPI.getScoreData(period);
            tableBody.innerHTML = '';

            if (Array.isArray(data) && data.length > 0) {
                totalCount.innerText = data.length;
                data.forEach(item => {
                    const row = document.createElement('tr');
                    row.innerHTML = `
                        <td><span class="ticket-badge">${item.ticketNumber || '-'}</span></td>
                        <td>${item.clientName || 'Cliente'}</td>
                        <td>${formatDateTime(item.startTime)}</td>
                        <td>${formatDateTime(item.endTime)}</td>
                    `;
                    tableBody.appendChild(row);
                });
            } else {
                totalCount.innerText = '0';
                tableBody.innerHTML = '<tr><td colspan="4" class="empty-state">Nenhum atendimento finalizado no período.</td></tr>';
            }
        } catch (err) {
            console.error('Erro ao carregar score:', err);
            tableBody.innerHTML = '<tr><td colspan="4" class="empty-state" style="color: #e74c3c;">Erro ao carregar atendimentos.</td></tr>';
        }
    };

    btnDaily.addEventListener('click', () => {
        if (currentPeriod === 'today') return;
        btnDaily.classList.add('active');
        btnMonthly.classList.remove('active');
        loadScore('today');
    });

    btnMonthly.addEventListener('click', () => {
        if (currentPeriod === 'monthly') return;
        btnMonthly.classList.add('active');
        btnDaily.classList.remove('active');
        loadScore('monthly');
    });

    // Carrega dados iniciais com filtro padrão (diário)
    loadScore('today');
});
