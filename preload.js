const { app, contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    //carrega todos os atendimentos na fila
    onLoadData: (callback) => ipcRenderer.on('load-data', (_event, data) => callback(data)),

    //carrega todos os atendimentoa via pusher
    getPusherConfig: () => ipcRenderer.invoke('get-pusher-config'),
    sendPusherEvent: (callback) => ipcRenderer.on('pusher-event-received', (_event, data) => callback(data)),

    //seleciona o atendimento atual
    selectAtendID: (callback) => ipcRenderer.on('select-atend-id', (_event, data) => callback(data)),
    chamarFila: () => ipcRenderer.send('chamar-fila'),

    //inicia o atendimento atual
    iniciaAtendimento: (data) => ipcRenderer.send('iniciar-atendimento', data),

    //rechama o atendimento atual
    rechamarAtendimento: (itemId) => ipcRenderer.send('rechamar-atendimento', itemId),

    //encaminha o atendimento atual
    getOperators: () => ipcRenderer.invoke('get-operators'),
    encaminharAtendimento: (data) => ipcRenderer.send('encaminhar-atendimento', data),

    //notifica sobre o status do atendimento
    atendimentoIniciado: (itemId, clientName) => ipcRenderer.send('atendimento-iniciado', itemId, clientName),
    atendimentoFinalizado: () => ipcRenderer.send('atendimento-finalizado'),

    //notifica o main process sobre atualização na fila vinda do socket
    updateQueue: (data) => ipcRenderer.send('update-queue', data),

    showObservation: (callback) => ipcRenderer.on('show-observation', (_event) => callback() ),
    //salva a observação do atendimento
    saveObservation: (data) => ipcRenderer.send('save-observation', data),

    //sai do colaborador atual
    logoutApp: () => ipcRenderer.send('logout'),
    
            
    //sistema de atualizações
    updVersion: (callback) => ipcRenderer.on('update_version',(_event,arg) => callback(arg)),
    updMessage: (callback) => ipcRenderer.on('update_message', (_event,data) => callback(data)),
    updPercent: (callback) => ipcRenderer.on('update_percent',  (_event,data) => callback(data)),
    atualVersion: (callback) => ipcRenderer.on('atual_version',  (_event,data) => callback(data)),
    updNVersion: (callback) => ipcRenderer.on('update_new_version',  (_event,data) => callback(data)),

});