import './style.css'
import { NavGrid } from './nav/NavGrid'
import { AStarPathfinder } from './nav/AStarPathfinder'

const mapCanvas = document.getElementById('mapCanvas') as HTMLCanvasElement;
const graphCanvas = document.getElementById('graphCanvas') as HTMLCanvasElement;
const zoneSelect = document.getElementById('zoneSelect') as HTMLSelectElement;
const clearBtn = document.getElementById('clearBtn') as HTMLButtonElement;
const status = document.getElementById('status') as HTMLParagraphElement;

const mapCtx = mapCanvas.getContext('2d')!;
const graphCtx = graphCanvas.getContext('2d')!;

let currentGrid: NavGrid | null = null;
let currentMapImage: HTMLImageElement | null = null;
let currentMaskImage: HTMLImageElement | null = null;

let startPoint: {x: number, y: number} | null = null;
let endPoint: {x: number, y: number} | null = null;
let rawPath: {x: number, y: number}[] | null = null;
let simplifiedPath: {x: number, y: number}[] | null = null;

// Scale to draw map on screen
let displayWidth = 512;
let displayHeight = 512;
let loadRequestId = 0;

function getAssetUrl(fileName: string): string {
    return `${import.meta.env.BASE_URL}assets/${fileName}`;
}

function loadImage(url: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error(`Failed to load ${url}`));
        image.src = url;
    });
}

function setStatus(message: string): void {
    status.textContent = message;
}

async function loadZone(zoneId: string) {
    const requestId = ++loadRequestId;
    startPoint = null;
    endPoint = null;
    rawPath = null;
    simplifiedPath = null;
    currentGrid = null;
    currentMapImage = null;
    currentMaskImage = null;
    mapCtx.clearRect(0, 0, mapCanvas.width, mapCanvas.height);
    graphCtx.clearRect(0, 0, graphCanvas.width, graphCanvas.height);

    setStatus('Loading zone...');
    const mapUrl = getAssetUrl(`${zoneId}_map.png`);
    const maskUrl = getAssetUrl(`${zoneId}_map_mask.png`);

    try {
        const [mapImage, maskImage] = await Promise.all([
            loadImage(mapUrl),
            loadImage(maskUrl),
        ]);
        const grid = await NavGrid.loadFromImage(maskUrl);

        if (requestId !== loadRequestId) return;
        if (!grid) throw new Error('Zone mask contains no walkable area.');
        currentMapImage = mapImage;
        currentMaskImage = maskImage;
        currentGrid = grid;
    } catch (error) {
        if (requestId !== loadRequestId) return;
        currentMapImage = null;
        currentMaskImage = null;
        currentGrid = null;
        setStatus(error instanceof Error ? error.message : 'Unable to load zone.');
        mapCtx.clearRect(0, 0, mapCanvas.width, mapCanvas.height);
        graphCtx.clearRect(0, 0, graphCanvas.width, graphCanvas.height);
        return;
    }

    // Set canvas sizes based on map image, scaled down for display if needed
    displayWidth = currentMapImage.width;
    displayHeight = currentMapImage.height;
    
    // Scale down if too large for typical screen
    const maxDisplay = 600;
    if (displayWidth > maxDisplay || displayHeight > maxDisplay) {
        const scale = Math.min(maxDisplay / displayWidth, maxDisplay / displayHeight);
        displayWidth = Math.floor(displayWidth * scale);
        displayHeight = Math.floor(displayHeight * scale);
    }

    mapCanvas.width = displayWidth;
    mapCanvas.height = displayHeight;
    graphCanvas.width = displayWidth;
    graphCanvas.height = displayHeight;

    drawMap();
    drawGraph();
    setStatus('Choose a start point, then an end point.');
}

function recomputePath() {
    if (!currentGrid || !startPoint || !endPoint) return;
    rawPath = AStarPathfinder.findPath(currentGrid, startPoint, endPoint);
    if (rawPath) {
        simplifiedPath = AStarPathfinder.simplifyPath(currentGrid, rawPath);
    } else {
        simplifiedPath = null;
    }
}

function drawMap() {
    if (!currentMapImage) return;

    mapCtx.clearRect(0, 0, mapCanvas.width, mapCanvas.height);
    mapCtx.drawImage(currentMapImage, 0, 0, displayWidth, displayHeight);

    drawMarkersAndPath(mapCtx, true);
}

function drawGraph() {
    if (!currentGrid || !currentMaskImage) return;

    graphCtx.clearRect(0, 0, graphCanvas.width, graphCanvas.height);
    
    // Draw background very dark
    graphCtx.fillStyle = '#0f172a';
    graphCtx.fillRect(0, 0, graphCanvas.width, graphCanvas.height);

    const cellW = displayWidth / currentGrid.width;
    const cellH = displayHeight / currentGrid.height;

    graphCtx.fillStyle = '#334155'; // Wall
    graphCtx.fillRect(0, 0, graphCanvas.width, graphCanvas.height);
    
    graphCtx.fillStyle = '#10b981'; // Walkable green
    for (let y = 0; y < currentGrid.height; y++) {
        for (let x = 0; x < currentGrid.width; x++) {
            if (currentGrid.walkable[y * currentGrid.width + x]) {
                graphCtx.fillRect(x * cellW, y * cellH, cellW + 0.5, cellH + 0.5); // +0.5 to prevent bleeding
            }
        }
    }

    drawMarkersAndPath(graphCtx, false);
}

function drawMarkersAndPath(ctx: CanvasRenderingContext2D, isMap: boolean) {
    if (!currentGrid) return;
    const scaleX = displayWidth / currentGrid.width;
    const scaleY = displayHeight / currentGrid.height;

    // Draw raw path (faint)
    if (rawPath && rawPath.length > 0) {
        ctx.beginPath();
        ctx.strokeStyle = isMap ? 'rgba(255, 255, 255, 0.4)' : 'rgba(255, 255, 255, 0.2)';
        ctx.lineWidth = 2;
        ctx.moveTo(rawPath[0].x * scaleX + scaleX/2, rawPath[0].y * scaleY + scaleY/2);
        for (let i = 1; i < rawPath.length; i++) {
            ctx.lineTo(rawPath[i].x * scaleX + scaleX/2, rawPath[i].y * scaleY + scaleY/2);
        }
        ctx.stroke();
    }

    // Draw simplified path (bright)
    if (simplifiedPath && simplifiedPath.length > 0) {
        ctx.beginPath();
        ctx.strokeStyle = '#3b82f6'; // Blue
        ctx.lineWidth = 4;
        ctx.moveTo(simplifiedPath[0].x * scaleX + scaleX/2, simplifiedPath[0].y * scaleY + scaleY/2);
        for (let i = 1; i < simplifiedPath.length; i++) {
            ctx.lineTo(simplifiedPath[i].x * scaleX + scaleX/2, simplifiedPath[i].y * scaleY + scaleY/2);
        }
        ctx.stroke();
        
        // Waypoints
        ctx.fillStyle = '#f59e0b'; // Amber
        for (const pt of simplifiedPath) {
            ctx.beginPath();
            ctx.arc(pt.x * scaleX + scaleX/2, pt.y * scaleY + scaleY/2, 4, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // Start marker
    if (startPoint) {
        ctx.fillStyle = '#ef4444'; // Red
        ctx.beginPath();
        ctx.arc(startPoint.x * scaleX + scaleX/2, startPoint.y * scaleY + scaleY/2, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
    }

    // End marker
    if (endPoint) {
        ctx.fillStyle = '#10b981'; // Green
        ctx.beginPath();
        ctx.arc(endPoint.x * scaleX + scaleX/2, endPoint.y * scaleY + scaleY/2, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
    }
}

function handleCanvasClick(canvas: HTMLCanvasElement, e: MouseEvent) {
    if (!currentGrid) return;
    
    const rect = canvas.getBoundingClientRect();
    
    // Scale from CSS pixels to Canvas internal pixels
    const scaleX = mapCanvas.width / rect.width;
    const scaleY = mapCanvas.height / rect.height;
    
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    const gridX = Math.max(0, Math.min(currentGrid.width - 1,
        Math.floor(x / (displayWidth / currentGrid.width))));
    const gridY = Math.max(0, Math.min(currentGrid.height - 1,
        Math.floor(y / (displayHeight / currentGrid.height))));

    if (!startPoint || (startPoint && endPoint)) {
        startPoint = { x: gridX, y: gridY };
        endPoint = null;
        rawPath = null;
        simplifiedPath = null;
    } else {
        endPoint = { x: gridX, y: gridY };
        recomputePath();
    }

    drawMap();
    drawGraph();
}

mapCanvas.addEventListener('click', (e) => {
    handleCanvasClick(mapCanvas, e);
});
graphCanvas.addEventListener('click', (e) => {
    // Forward clicks from graph to map for convenience
    handleCanvasClick(graphCanvas, e);
});

zoneSelect.addEventListener('change', (e) => {
    void loadZone((e.target as HTMLSelectElement).value);
});

clearBtn.addEventListener('click', () => {
    startPoint = null;
    endPoint = null;
    rawPath = null;
    simplifiedPath = null;
    drawMap();
    drawGraph();
});

// Init
void loadZone(zoneSelect.value);
