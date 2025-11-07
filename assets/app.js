
// ==================== CONFIGURAZIONE GLOBALE ====================
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
pdfjsLib.GlobalWorkerOptions.verbosity = 1;

// ==================== STATO APPLICAZIONE ====================
const state = {
    docData: null,
    docType: 'NONE',
    fileName: '',
    annotations: [],
    activeTool: 'SELECT',
    color: '#EF4444',
    strokeWidth: 3,
    eraserSize: 20,
    pageDimensions: [],
    isDrawing: false,
    currentDrawing: null,
    searchResults: [],
    currentSearchIndex: -1,
    markInstance: null,
    theme: 'dark'
};

// ==================== ELEMENTI DOM ====================
const elements = {
    uploadScreen: document.getElementById('uploadScreen'),
    mainScreen: document.getElementById('mainScreen'),
    loadingScreen: document.getElementById('loadingScreen'),
    fileInput: document.getElementById('fileInput'),
    pastedText: document.getElementById('pastedText'),
    loadTextBtn: document.getElementById('loadTextBtn'),
    dropZone: document.getElementById('dropZone'),
    fileName: document.getElementById('fileName'),
    pagesContainer: document.getElementById('pagesContainer'),
    pages: document.getElementById('pages'),
    newDocBtn: document.getElementById('newDocBtn'),
    searchInput: document.getElementById('searchInput'),
    searchControls: document.getElementById('searchControls'),
    searchCount: document.getElementById('searchCount'),
    prevResult: document.getElementById('prevResult'),
    nextResult: document.getElementById('nextResult'),
    themeToggle: document.getElementById('themeToggle'),
    sunIcon: document.getElementById('sunIcon'),
    moonIcon: document.getElementById('moonIcon'),
    colorPicker: document.getElementById('colorPicker'),
    strokePicker: document.getElementById('strokePicker'),
    eraserSizePicker: document.getElementById('eraserSizePicker'),
    separator2: document.getElementById('separator2'),
    exportBtn: document.getElementById('exportBtn'),
    customColor: document.getElementById('customColor')
};

// ==================== UTILITY FUNCTIONS ====================
function hexToRgba(hex, alpha) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function pointToLineDistance(point, lineStart, lineEnd) {
    const A = point.x - lineStart.x;
    const B = point.y - lineStart.y;
    const C = lineEnd.x - lineStart.x;
    const D = lineEnd.y - lineStart.y;

    const dot = A * C + B * D;
    const len_sq = C * C + D * D;
    let param = -1;

    if (len_sq !== 0) {
        param = dot / len_sq;
    }

    let xx, yy;

    if (param < 0) {
        xx = lineStart.x;
        yy = lineStart.y;
    } else if (param > 1) {
        xx = lineEnd.x;
        yy = lineEnd.y;
    } else {
        xx = lineStart.x + param * C;
        yy = lineStart.y + param * D;
    }

    const dx = point.x - xx;
    const dy = point.y - yy;

    return Math.sqrt(dx * dx + dy * dy);
}

function showLoading() {
    elements.loadingScreen.style.display = 'flex';
}

function hideLoading() {
    elements.loadingScreen.style.display = 'none';
}

function getCursor() {
    switch(state.activeTool) {
        case 'PEN':
        case 'HIGHLIGHTER':
        case 'ARROW':
        case 'LINE':
            return 'crosshair';
        case 'TEXT':
        case 'TEXTBOX':
            return 'text';
        case 'SELECT':
            return 'grab';
        case 'ERASER':
            return 'cell';
        default:
            return 'default';
    }
}

// ==================== GESTIONE TEMA ====================
function initTheme() {
    state.theme = 'dark';
    document.body.classList.add('dark');
    elements.sunIcon.style.display = 'none';
    elements.moonIcon.style.display = 'block';
}

elements.themeToggle.addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    document.body.classList.toggle('dark');
    elements.sunIcon.style.display = state.theme === 'dark' ? 'none' : 'block';
    elements.moonIcon.style.display = state.theme === 'dark' ? 'block' : 'none';
});

// ==================== CARICAMENTO FILE ====================
async function loadFile(fileOrText) {
    showLoading();
    state.annotations = [];
    state.pageDimensions = [];
    
    try {
        if (typeof fileOrText === 'string') {
            state.fileName = 'Testo Incollato';
            state.docType = 'TXT';
            state.pageDimensions = [{ width: 892, height: 1263 }];
            state.docData = {
                totalPages: 1,
                content: `<pre class="whitespace-pre-wrap text-black p-4 font-mono">${fileOrText}</pre>`
            };
            renderDocument();
            return;
        }
        
        const file = fileOrText;
        state.fileName = file.name;
        
        const arrayBuffer = await file.arrayBuffer();
        
        const nameLower = (file.name || '').toLowerCase();
        if ((file.type && file.type.includes('pdf')) || nameLower.endsWith('.pdf')) {
            await loadPDF(arrayBuffer);
        } else if (nameLower.endsWith('.docx')) {
            await loadDOCX(arrayBuffer);
        } else if (nameLower.endsWith('.xlsx')) {
            await loadXLSX(arrayBuffer);
        } else {
            await loadTXT(file);
        }
        
        renderDocument();
    } catch (error) {
        console.error('Errore caricamento:', error);
        alert('Errore nel caricamento del documento. Il file potrebbe essere corrotto.');
        resetToUpload();
    } finally {
        hideLoading();
    }
}

async function loadPDF(arrayBuffer) {
    state.docType = 'PDF';
    const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) }).promise;
    
    const dims = [];
    for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 1.5 });
        dims.push({ width: viewport.width, height: viewport.height });
    }
    
    state.pageDimensions = dims;
    state.docData = { totalPages: pdf.numPages, content: pdf };
}

async function loadDOCX(arrayBuffer) {
    state.docType = 'DOCX';
    state.pageDimensions = [{ width: 892, height: 1263 }];
    const result = await mammoth.convertToHtml({ arrayBuffer });
    state.docData = {
        totalPages: 1,
        content: `<div class="p-8 text-black bg-white">${result.value}</div>`
    };
}

async function loadXLSX(arrayBuffer) {
    state.docType = 'XLSX';
    state.pageDimensions = [{ width: 892, height: 1263 }];
    const workbook = XLSX.read(new Uint8Array(arrayBuffer), { type: 'array' });
    const firstSheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[firstSheetName];
    const html = XLSX.utils.sheet_to_html(worksheet);
    state.docData = {
        totalPages: 1,
        content: `<div class="p-4 overflow-auto"><table class="text-black bg-white border-collapse">${html}</table></div>`
    };
}

async function loadTXT(file) {
    state.docType = 'TXT';
    state.pageDimensions = [{ width: 892, height: 1263 }];
    const text = await file.text();
    state.docData = {
        totalPages: 1,
        content: `<pre class="whitespace-pre-wrap text-black p-4 font-mono">${text}</pre>`
    };
}

// ==================== RENDERING ====================
function renderDocument() {
    elements.uploadScreen.style.display = 'none';
    elements.mainScreen.style.display = 'flex';
    elements.fileName.textContent = state.fileName;
    elements.pages.innerHTML = '';
    
    for (let i = 0; i < state.docData.totalPages; i++) {
        const dims = state.pageDimensions[i] || { width: 892, height: 1263 };

        // Crea un wrapper per pagina + note (per l'esportazione)
        const pageWrapper = document.createElement('div');
        pageWrapper.className = 'page-wrapper relative my-4 mx-auto';
        pageWrapper.style.width = (dims.width + 300) + 'px'; // Pagina + spazio note
        pageWrapper.style.height = dims.height + 'px';
        pageWrapper.dataset.pageIndex = i;

        const pageDiv = document.createElement('div');
        pageDiv.className = 'page-container relative shadow-lg bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700';
        pageDiv.style.width = dims.width + 'px';
        pageDiv.style.height = dims.height + 'px';

        if (state.docType === 'PDF') {
            const canvas = document.createElement('canvas');
            canvas.className = 'pdf-canvas absolute top-0 left-0 bg-white';
            canvas.style.zIndex = '1';

            const textLayer = document.createElement('div');
            textLayer.className = 'text-layer';

            pageDiv.appendChild(canvas);
            pageDiv.appendChild(textLayer);

            renderPDFPage(state.docData.content, i + 1, canvas, textLayer);
        } else {
            const contentDiv = document.createElement('div');
            contentDiv.className = 'html-content bg-white w-full h-full';
            contentDiv.innerHTML = state.docData.content;
            pageDiv.appendChild(contentDiv);
        }

        const annotCanvas = document.createElement('canvas');
        annotCanvas.className = 'annotation-canvas absolute top-0 left-0';
        annotCanvas.width = dims.width;
        annotCanvas.height = dims.height;
        annotCanvas.style.zIndex = '3';
        pageDiv.appendChild(annotCanvas);

        pageWrapper.appendChild(pageDiv);
        elements.pages.appendChild(pageWrapper);
    }
    
    state.markInstance = new Mark(elements.pagesContainer);
    elements.pagesContainer.style.cursor = getCursor();
}

async function renderPDFPage(pdf, pageNum, canvas, textLayerDiv) {
    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1.5 });
    
    const context = canvas.getContext('2d');
    canvas.height = viewport.height;
    canvas.width = viewport.width;
    await page.render({ canvasContext: context, viewport: viewport }).promise;
    
    textLayerDiv.style.width = viewport.width + 'px';
    textLayerDiv.style.height = viewport.height + 'px';
    textLayerDiv.style.setProperty('--scale-factor', viewport.scale);
    textLayerDiv.innerHTML = '';
    
    const textContent = await page.getTextContent();
    pdfjsLib.renderTextLayer({
        textContentSource: textContent,
        container: textLayerDiv,
        viewport: viewport
    });
}

function redrawAnnotations() {
    const pageContainers = document.querySelectorAll('.page-container');
    pageContainers.forEach((pageDiv, pageIndex) => {
        const canvas = pageDiv.querySelector('.annotation-canvas');
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        const pageAnnotations = state.annotations.filter(ann => ann.page === pageIndex);
        pageAnnotations.forEach(ann => {
            if (ann.type === 'PEN' || ann.type === 'HIGHLIGHTER') {
                drawPenAnnotation(ctx, ann);
            } else if (ann.type === 'ARROW') {
                drawArrowAnnotation(ctx, ann);
            } else if (ann.type === 'LINE') {
                drawLineAnnotation(ctx, ann);
            }
        });
    });
    
    document.querySelectorAll('.text-annotation').forEach(el => el.remove());
    document.querySelectorAll('.note-connector').forEach(el => el.remove());
    document.querySelectorAll('.textbox-annotation').forEach(el => el.remove());

    // Renderizza note rosse laterali (TEXT)
    state.annotations.filter(ann => ann.type === 'TEXT').forEach(ann => {
        const pageWrapper = document.querySelector(`.page-wrapper[data-page-index="${ann.page}"]`);
        if (pageWrapper) {
            const pageDiv = pageWrapper.querySelector('.page-container');
            const pageWidth = parseInt(pageDiv.style.width);
            const noteX = pageWidth + 40; // 40px di margine

            // Crea linea di connessione (dentro pageDiv per il posizionamento relativo)
            const connector = document.createElement('div');
            connector.className = 'note-connector absolute';
            connector.style.left = ann.position.x + 'px';
            connector.style.top = ann.position.y + 'px';
            connector.style.width = (noteX - ann.position.x) + 'px';
            connector.style.height = '2px';
            connector.style.backgroundColor = '#DC2626';
            connector.style.zIndex = '3';
            pageDiv.appendChild(connector);

            // Crea nota (dentro pageWrapper per uscire dai confini della pagina)
            const textarea = document.createElement('textarea');
            textarea.className = 'text-annotation absolute p-2 rounded-md shadow-lg focus:ring-2 focus:ring-red-500 focus:outline-none resize';
            textarea.style.left = noteX + 'px';
            textarea.style.top = ann.position.y + 'px';
            textarea.style.width = ann.width + 'px';
            textarea.style.height = ann.height + 'px';
            textarea.style.zIndex = '4';
            textarea.style.pointerEvents = 'auto';
            textarea.value = ann.text;
            textarea.dataset.annId = ann.id;
            textarea.placeholder = 'Scrivi una nota...';
            textarea.addEventListener('input', (e) => {
                const annotation = state.annotations.find(a => a.id === ann.id);
                if (annotation) annotation.text = e.target.value;
            });
            // Previeni propagazione eventi dalla textarea
            textarea.addEventListener('mousedown', (e) => e.stopPropagation());
            textarea.addEventListener('touchstart', (e) => e.stopPropagation());
            pageWrapper.appendChild(textarea);
        }
    });

    // Renderizza testo semplice inline (TEXTBOX)
    state.annotations.filter(ann => ann.type === 'TEXTBOX').forEach(ann => {
        const pageWrapper = document.querySelector(`.page-wrapper[data-page-index="${ann.page}"]`);
        if (pageWrapper) {
            const pageDiv = pageWrapper.querySelector('.page-container');

            // Crea textbox inline
            const textarea = document.createElement('textarea');
            textarea.className = 'textbox-annotation absolute rounded focus:outline-none resize';

            // Applica classe dark-mode se necessario
            if (state.theme === 'dark') {
                textarea.classList.add('dark-mode');
            }

            textarea.style.left = ann.position.x + 'px';
            textarea.style.top = ann.position.y + 'px';
            textarea.style.width = ann.width + 'px';
            textarea.style.height = ann.height + 'px';
            textarea.style.zIndex = '4';
            textarea.style.pointerEvents = 'auto';
            textarea.style.cursor = 'move';
            textarea.value = ann.text;
            textarea.dataset.annId = ann.id;
            textarea.placeholder = 'Scrivi testo...';

            textarea.addEventListener('input', (e) => {
                const annotation = state.annotations.find(a => a.id === ann.id);
                if (annotation) annotation.text = e.target.value;
            });

            // Previeni propagazione eventi dalla textarea
            textarea.addEventListener('mousedown', (e) => {
                e.stopPropagation();
                // Permetti drag solo se non siamo in modalità di scrittura
                if (document.activeElement !== textarea) {
                    startDraggingTextbox(e, textarea, ann);
                }
            });
            textarea.addEventListener('touchstart', (e) => e.stopPropagation());

            pageDiv.appendChild(textarea);
        }
    });
}

// ==================== DRAG TEXTBOX ====================
let draggingTextbox = null;
let dragOffset = { x: 0, y: 0 };

function startDraggingTextbox(e, textarea, annotation) {
    draggingTextbox = { textarea, annotation };

    const rect = textarea.getBoundingClientRect();
    const pageDiv = textarea.closest('.page-container');
    const pageRect = pageDiv.getBoundingClientRect();

    dragOffset.x = e.clientX - rect.left;
    dragOffset.y = e.clientY - rect.top;

    document.addEventListener('mousemove', dragTextbox);
    document.addEventListener('mouseup', stopDraggingTextbox);
}

function dragTextbox(e) {
    if (!draggingTextbox) return;

    const { textarea, annotation } = draggingTextbox;
    const pageDiv = textarea.closest('.page-container');
    const pageRect = pageDiv.getBoundingClientRect();

    const newX = e.clientX - pageRect.left - dragOffset.x;
    const newY = e.clientY - pageRect.top - dragOffset.y;

    textarea.style.left = newX + 'px';
    textarea.style.top = newY + 'px';

    annotation.position.x = newX;
    annotation.position.y = newY;
}

function stopDraggingTextbox() {
    draggingTextbox = null;
    document.removeEventListener('mousemove', dragTextbox);
    document.removeEventListener('mouseup', stopDraggingTextbox);
}

function drawPenAnnotation(ctx, annotation) {
    if (annotation.type === 'HIGHLIGHTER') {
        ctx.strokeStyle = hexToRgba(annotation.color, 0.3);
    } else {
        ctx.strokeStyle = annotation.color;
    }

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Per PEN con pressure, disegniamo segmento per segmento
    if (annotation.type === 'PEN' && annotation.points.some(p => p.pressure && p.pressure !== 1.0)) {
        annotation.points.forEach((point, index) => {
            if (index > 0) {
                const prevPoint = annotation.points[index - 1];
                const pressure = point.pressure || 1.0;
                ctx.lineWidth = annotation.strokeWidth * pressure;
                ctx.beginPath();
                ctx.moveTo(prevPoint.x, prevPoint.y);
                ctx.lineTo(point.x, point.y);
                ctx.stroke();
            }
        });
    } else {
        // Disegno standard per HIGHLIGHTER e PEN senza pressure
        ctx.lineWidth = annotation.strokeWidth;
        ctx.beginPath();
        annotation.points.forEach((point, index) => {
            if (index === 0) {
                ctx.moveTo(point.x, point.y);
            } else {
                ctx.lineTo(point.x, point.y);
            }
        });
        ctx.stroke();
    }
}

function drawArrowAnnotation(ctx, annotation) {
    if (!annotation.start || !annotation.end) return;

    ctx.strokeStyle = annotation.color;
    ctx.fillStyle = annotation.color;
    ctx.lineWidth = annotation.strokeWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const start = annotation.start;
    const end = annotation.end;

    // Disegna la linea
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();

    // Calcola l'angolo della freccia
    const angle = Math.atan2(end.y - start.y, end.x - start.x);
    const headLength = 15 + annotation.strokeWidth;

    // Disegna la punta della freccia
    ctx.beginPath();
    ctx.moveTo(end.x, end.y);
    ctx.lineTo(
        end.x - headLength * Math.cos(angle - Math.PI / 6),
        end.y - headLength * Math.sin(angle - Math.PI / 6)
    );
    ctx.lineTo(
        end.x - headLength * Math.cos(angle + Math.PI / 6),
        end.y - headLength * Math.sin(angle + Math.PI / 6)
    );
    ctx.closePath();
    ctx.fill();
}

function drawLineAnnotation(ctx, annotation) {
    if (!annotation.start || !annotation.end) return;

    ctx.strokeStyle = annotation.color;
    ctx.lineWidth = annotation.strokeWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(annotation.start.x, annotation.start.y);
    ctx.lineTo(annotation.end.x, annotation.end.y);
    ctx.stroke();
}

// ==================== GESTIONE STRUMENTI ====================
document.querySelectorAll('.tool-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        state.activeTool = btn.dataset.tool;
        
        document.querySelectorAll('.tool-btn').forEach(b => {
            b.classList.remove('bg-blue-600', 'text-white');
            b.classList.add('text-gray-600', 'dark:text-gray-300');
        });
        btn.classList.add('bg-blue-600', 'text-white');
        btn.classList.remove('text-gray-600', 'dark:text-gray-300');
        
        const isDrawingTool = state.activeTool === 'PEN' || state.activeTool === 'HIGHLIGHTER' || state.activeTool === 'ARROW' || state.activeTool === 'LINE';
        const isEraserTool = state.activeTool === 'ERASER';
        elements.colorPicker.style.display = isDrawingTool ? 'flex' : 'none';
        elements.strokePicker.style.display = isDrawingTool ? 'flex' : 'none';
        elements.eraserSizePicker.style.display = isEraserTool ? 'flex' : 'none';
        elements.separator2.style.display = (isDrawingTool || isEraserTool) ? 'block' : 'none';
        
        elements.pagesContainer.style.cursor = getCursor();
    });
});

document.querySelectorAll('.color-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        state.color = btn.dataset.color;
        updateColorUI();
    });
});

elements.customColor.addEventListener('input', (e) => {
    state.color = e.target.value;
    updateColorUI();
});

function updateColorUI() {
    document.querySelectorAll('.color-btn').forEach(btn => {
        if (btn.dataset.color.toUpperCase() === state.color.toUpperCase()) {
            btn.classList.add('border-blue-500');
        } else {
            btn.classList.remove('border-blue-500');
        }
    });
    elements.customColor.parentElement.style.backgroundColor = state.color;
}

document.querySelectorAll('.stroke-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        state.strokeWidth = parseInt(btn.dataset.stroke);
        updateStrokeUI();
    });
});

document.querySelectorAll('.eraser-size-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        state.eraserSize = parseInt(btn.dataset.eraserSize);
        updateEraserUI();
    });
});

function updateEraserUI() {
    document.querySelectorAll('.eraser-size-btn').forEach(btn => {
        if (parseInt(btn.dataset.eraserSize) === state.eraserSize) {
            btn.classList.add('bg-blue-600', 'text-white');
            btn.classList.remove('text-gray-700', 'dark:text-gray-300');
        } else {
            btn.classList.remove('bg-blue-600', 'text-white');
            btn.classList.add('text-gray-700', 'dark:text-gray-300');
        }
    });
}

function updateStrokeUI() {
    document.querySelectorAll('.stroke-btn').forEach(btn => {
        if (parseInt(btn.dataset.stroke) === state.strokeWidth) {
            btn.classList.add('bg-blue-600', 'text-white');
            btn.classList.remove('text-gray-700', 'dark:text-gray-300');
        } else {
            btn.classList.remove('bg-blue-600', 'text-white');
            btn.classList.add('text-gray-700', 'dark:text-gray-300');
        }
    });
}

// ==================== DISEGNO ====================
function getPointInPage(e, pageDiv) {
    const rect = pageDiv.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;

    // Supporto Apple Pencil pressure (solo per PEN)
    let pressure = 1.0;
    if (state.activeTool === 'PEN') {
        if (e.touches && e.touches[0].force !== undefined) {
            pressure = Math.max(0.1, e.touches[0].force); // Evita 0
        } else if (e.pressure !== undefined && e.pressure > 0) {
            pressure = e.pressure;
        }
    }

    return {
        x: clientX - rect.left,
        y: clientY - rect.top,
        pressure: pressure
    };
}

function findPageDiv(e) {
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const target = document.elementFromPoint(clientX, clientY);
    return target ? target.closest('.page-container') : null;
}

elements.pagesContainer.addEventListener('mousedown', handleDrawStart);
elements.pagesContainer.addEventListener('touchstart', handleDrawStart);

function handleDrawStart(e) {
    if (state.activeTool !== 'PEN' && state.activeTool !== 'HIGHLIGHTER' && state.activeTool !== 'TEXT' && 
        state.activeTool !== 'TEXTBOX' && state.activeTool !== 'ARROW' && state.activeTool !== 'LINE' && 
        state.activeTool !== 'ERASER') return;

    const pageDiv = findPageDiv(e);
    if (!pageDiv) return;

    if (state.activeTool === 'ERASER') {
        const pageWrapper = pageDiv.closest('.page-wrapper');
        const pageIndex = pageWrapper ? parseInt(pageWrapper.dataset.pageIndex) : 0;
        const point = getPointInPage(e, pageDiv);
        
        // Avvia la modalità cancellazione
        state.isDrawing = true;
        state.currentDrawing = {
            type: 'ERASER',
            page: pageIndex,
            lastPoint: point
        };
        return;
    }

    if (e.target.tagName === 'TEXTAREA') return;

    e.preventDefault();

    const pageWrapper = pageDiv.closest('.page-wrapper');
    const pageIndex = pageWrapper ? parseInt(pageWrapper.dataset.pageIndex) : 0;
    const point = getPointInPage(e, pageDiv);

    if (state.activeTool === 'TEXT') {
        state.annotations.push({
            id: Date.now().toString(),
            type: 'TEXT',
            position: point,
            text: '',
            page: pageIndex,
            width: 150,
            height: 100
        });
        redrawAnnotations();
        state.activeTool = 'SELECT';
        document.querySelector('[data-tool="SELECT"]').click();
        return;
    }

    if (state.activeTool === 'TEXTBOX') {
        state.annotations.push({
            id: Date.now().toString(),
            type: 'TEXTBOX',
            position: point,
            text: '',
            page: pageIndex,
            width: 200,
            height: 40
        });
        redrawAnnotations();
        state.activeTool = 'SELECT';
        document.querySelector('[data-tool="SELECT"]').click();
        return;
    }

    // Per ARROW e LINE, salviamo solo il punto di inizio
    if (state.activeTool === 'ARROW' || state.activeTool === 'LINE') {
        state.isDrawing = true;
        state.currentDrawing = {
            id: Date.now().toString(),
            type: state.activeTool,
            start: point,
            end: point,
            color: state.color,
            strokeWidth: state.strokeWidth,
            page: pageIndex
        };
        return;
    }

    // Per PEN e HIGHLIGHTER, usiamo l'array di punti
    state.isDrawing = true;
    state.currentDrawing = {
        id: Date.now().toString(),
        type: state.activeTool,
        points: [point],
        color: state.color,
        strokeWidth: state.activeTool === 'HIGHLIGHTER' ? state.strokeWidth * 4 : state.strokeWidth,
        page: pageIndex
    };
}

document.addEventListener('mousemove', handleDrawMove);
document.addEventListener('touchmove', handleDrawMove);

function handleDrawMove(e) {
    if (!state.isDrawing || !state.currentDrawing) return;
    e.preventDefault();

    const pageWrapper = document.querySelector(`.page-wrapper[data-page-index="${state.currentDrawing.page}"]`);
    if (!pageWrapper) return;

    const pageDiv = pageWrapper.querySelector('.page-container');
    const point = getPointInPage(e, pageDiv);

    if (state.currentDrawing.type === 'ERASER') {
        const eraseRadius = state.eraserSize;
        const currentPoint = point;
        const lastPoint = state.currentDrawing.lastPoint;

        // Calcola l'area tra l'ultimo punto e il punto corrente per una cancellazione fluida
        const dx = currentPoint.x - lastPoint.x;
        const dy = currentPoint.y - lastPoint.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const steps = Math.max(1, Math.floor(distance / 5)); // Un punto ogni 5 pixel
        
        const interpolatedPoints = [];
        for (let i = 0; i <= steps; i++) {
            interpolatedPoints.push({
                x: lastPoint.x + (dx * i) / steps,
                y: lastPoint.y + (dy * i) / steps
            });
        }

        state.annotations = state.annotations.map(ann => {
            if (ann.page !== state.currentDrawing.page) return ann;

            if (ann.type === 'PEN' || ann.type === 'HIGHLIGHTER') {
                // Filtra i punti che intersecano con la gomma
                const newPoints = ann.points.filter(p => {
                    return !interpolatedPoints.some(erasePoint => {
                        const pdx = p.x - erasePoint.x;
                        const pdy = p.y - erasePoint.y;
                        return Math.sqrt(pdx * pdx + pdy * pdy) <= eraseRadius;
                    });
                });

                // Se tutti i punti sono stati cancellati, rimuovi l'annotazione
                if (newPoints.length === 0) return null;
                
                // Se alcuni punti sono stati cancellati, dividi in più annotazioni se necessario
                if (newPoints.length < ann.points.length) {
                    const segments = [];
                    let currentSegment = [newPoints[0]];
                    
                    for (let i = 1; i < newPoints.length; i++) {
                        const p1 = newPoints[i - 1];
                        const p2 = newPoints[i];
                        const gap = Math.sqrt(
                            Math.pow(p2.x - p1.x, 2) + 
                            Math.pow(p2.y - p1.y, 2)
                        );
                        
                        if (gap > eraseRadius * 2) {
                            if (currentSegment.length > 1) {
                                segments.push([...currentSegment]);
                            }
                            currentSegment = [];
                        }
                        currentSegment.push(p2);
                    }
                    
                    if (currentSegment.length > 1) {
                        segments.push(currentSegment);
                    }
                    
                    if (segments.length === 0) return null;
                    
                    // Crea nuove annotazioni per ogni segmento
                    const firstSegment = segments.shift();
                    ann.points = firstSegment;
                    
                    segments.forEach(segment => {
                        state.annotations.push({
                            id: Date.now() + Math.random().toString(),
                            type: ann.type,
                            points: segment,
                            color: ann.color,
                            strokeWidth: ann.strokeWidth,
                            page: ann.page
                        });
                    });
                }
                return ann;
            } else if (ann.type === 'ARROW' || ann.type === 'LINE') {
                // Per frecce e linee, controlla l'intersezione con il percorso della gomma
                const intersects = interpolatedPoints.some(erasePoint => {
                    // Controlla se il punto di cancellazione è vicino alla linea
                    const distance = pointToLineDistance(
                        erasePoint,
                        ann.start,
                        ann.end
                    );
                    return distance <= eraseRadius;
                });
                return intersects ? null : ann;
            }
            return ann;
        }).filter(Boolean); // Rimuovi le annotazioni nulle

        // Aggiorna l'ultimo punto
        state.currentDrawing.lastPoint = currentPoint;

        // Ridisegna tutte le annotazioni
        redrawAnnotations();
        return;
    }

    // Per ARROW e LINE, aggiorniamo solo il punto finale
    if (state.currentDrawing.type === 'ARROW' || state.currentDrawing.type === 'LINE') {
        state.currentDrawing.end = point;
    } else {
        // Per PEN e HIGHLIGHTER, aggiungiamo punti all'array
        state.currentDrawing.points.push(point);
    }

    const canvas = pageDiv.querySelector('.annotation-canvas');
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Ridisegna tutte le annotazioni esistenti
    state.annotations.filter(ann => ann.page === state.currentDrawing.page).forEach(ann => {
        if (ann.type === 'PEN' || ann.type === 'HIGHLIGHTER') {
            drawPenAnnotation(ctx, ann);
        } else if (ann.type === 'ARROW') {
            drawArrowAnnotation(ctx, ann);
        } else if (ann.type === 'LINE') {
            drawLineAnnotation(ctx, ann);
        }
    });

    // Disegna l'annotazione corrente
    if (state.currentDrawing.type === 'PEN' || state.currentDrawing.type === 'HIGHLIGHTER') {
        drawPenAnnotation(ctx, state.currentDrawing);
    } else if (state.currentDrawing.type === 'ARROW') {
        drawArrowAnnotation(ctx, state.currentDrawing);
    } else if (state.currentDrawing.type === 'LINE') {
        drawLineAnnotation(ctx, state.currentDrawing);
    }
}

document.addEventListener('mouseup', handleDrawEnd);
document.addEventListener('touchend', handleDrawEnd);

function handleDrawEnd() {
    if (!state.isDrawing || !state.currentDrawing) return;
    
    state.annotations.push(state.currentDrawing);
    state.isDrawing = false;
    state.currentDrawing = null;
}

// ==================== RICERCA ====================
let searchTimeout;
elements.searchInput.addEventListener('input', (e) => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => performSearch(e.target.value), 300);
});

function performSearch(query) {
    if (!state.markInstance) return;
    
    state.markInstance.unmark({
        done: () => {
            if (query.trim().length < 2) {
                state.searchResults = [];
                state.currentSearchIndex = -1;
                elements.searchControls.style.display = 'none';
                return;
            }
            
            state.markInstance.mark(query, {
                separateWordSearch: false,
                done: () => {
                    state.searchResults = Array.from(elements.pagesContainer.querySelectorAll('mark'));
                    state.currentSearchIndex = state.searchResults.length > 0 ? 0 : -1;
                    updateSearchUI();
                }
            });
        }
    });
}

function updateSearchUI() {
    if (state.searchResults.length > 0) {
        elements.searchControls.style.display = 'flex';
        elements.searchCount.textContent = `${state.currentSearchIndex + 1}/${state.searchResults.length}`;
        
        state.searchResults.forEach((el, idx) => {
            el.classList.toggle('current-result', idx === state.currentSearchIndex);
        });
        
        state.searchResults[state.currentSearchIndex].scrollIntoView({
            behavior: 'smooth',
            block: 'center'
        });
    } else {
        elements.searchControls.style.display = 'none';
    }
}

elements.nextResult.addEventListener('click', () => {
    if (state.currentSearchIndex < state.searchResults.length - 1) {
        state.currentSearchIndex++;
        updateSearchUI();
    }
});

elements.prevResult.addEventListener('click', () => {
    if (state.currentSearchIndex > 0) {
        state.currentSearchIndex--;
        updateSearchUI();
    }
});

// ==================== ESPORTAZIONE ====================
elements.exportBtn.addEventListener('click', async () => {
    elements.exportBtn.disabled = true;
    elements.exportBtn.innerHTML = 'Esportazione...';
    
    try {
        const { jsPDF } = jspdf;
        const pdf = new jsPDF('p', 'pt');

        const pageWrappers = document.querySelectorAll('.page-wrapper');

        for (let i = 0; i < pageWrappers.length; i++) {
            const wrapperEl = pageWrappers[i];
            const canvas = await html2canvas(wrapperEl, { scale: 2, logging: false });
            const imgData = canvas.toDataURL('image/png');

            const imgProps = pdf.getImageProperties(imgData);
            const pdfWidth = pdf.internal.pageSize.getWidth();
            const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;

            if (i > 0) pdf.addPage();
            pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
        }

        pdf.save('documento-annotato.pdf');
    } catch (error) {
        console.error('Errore esportazione:', error);
        alert('Errore durante l\'esportazione.');
    } finally {
        elements.exportBtn.disabled = false;
        elements.exportBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';
    }
});

// ==================== UPLOAD ====================
elements.fileInput.addEventListener('change', (e) => {
    if (e.target.files && e.target.files[0]) { loadFile(e.target.files[0]); }
});

// Fallback per alcuni browser/mobile che emettono 'input' invece di 'change'
 elements.fileInput.addEventListener('input', (e) => {
    if (e.target.files && e.target.files[0]) {
        loadFile(e.target.files[0]);
    }
});

elements.loadTextBtn.addEventListener('click', () => {
    const text = elements.pastedText.value.trim();
    if (text) {
        loadFile(text);
    }
});

elements.pastedText.addEventListener('input', (e) => {
    elements.loadTextBtn.disabled = !e.target.value.trim();
});

elements.dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    elements.dropZone.classList.add('border-blue-500');
});

elements.dropZone.addEventListener('dragleave', () => {
    elements.dropZone.classList.remove('border-blue-500');
});

elements.dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    elements.dropZone.classList.remove('border-blue-500');
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        loadFile(e.dataTransfer.files[0]);
    }
});

elements.newDocBtn.addEventListener('click', resetToUpload);

function resetToUpload() {
    state.docData = null;
    state.annotations = [];
    state.activeTool = 'SELECT';
    elements.uploadScreen.style.display = 'flex';
    elements.mainScreen.style.display = 'none';
    elements.pastedText.value = '';
    elements.fileInput.value = '';
    elements.searchInput.value = '';
}

// ==================== INIZIALIZZAZIONE ====================
initTheme();
updateColorUI();
updateStrokeUI();
document.querySelector('[data-tool="SELECT"]').click();
