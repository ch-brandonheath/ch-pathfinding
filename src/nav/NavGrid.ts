export class NavGrid {
    width: number = 0;
    height: number = 0;
    walkable: boolean[] = [];
    private rawLuminance: Uint8Array = new Uint8Array(0);
    private maxBrightness: number = 0;

    static async loadFromImage(imageUrl: string, thresholdPercent: number = 0.8): Promise<NavGrid | null> {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = "Anonymous";
            img.onload = () => {
                const canvas = document.createElement("canvas");
                canvas.width = img.width;
                canvas.height = img.height;
                const ctx = canvas.getContext("2d");
                if (!ctx) {
                    reject("Could not get 2d context");
                    return;
                }
                ctx.drawImage(img, 0, 0);
                const imageData = ctx.getImageData(0, 0, img.width, img.height);
                const data = imageData.data;
                
                const grid = new NavGrid();
                grid.width = img.width;
                grid.height = img.height;
                grid.rawLuminance = new Uint8Array(img.width * img.height);
                
                let maxBrightness = 0;
                for (let y = 0; y < img.height; y++) {
                    for (let x = 0; x < img.width; x++) {
                        const idx = (y * img.width + x) * 4;
                        const r = data[idx];
                        grid.rawLuminance[y * img.width + x] = r;
                        if (r > maxBrightness) {
                            maxBrightness = r;
                        }
                    }
                }
                
                grid.maxBrightness = maxBrightness;

                if (maxBrightness < 10) { // Degenerate mask, likely solid color
                    resolve(null);
                    return;
                }
                
                grid.applyThreshold(thresholdPercent);
                resolve(grid);
            };
            img.onerror = () => reject(new Error("Failed to load mask image"));
            img.src = imageUrl;
        });
    }

    applyThreshold(thresholdPercent: number) {
        const threshold = thresholdPercent * this.maxBrightness;
        this.walkable = new Array(this.width * this.height).fill(false);
        
        for (let i = 0; i < this.rawLuminance.length; i++) {
            if (this.rawLuminance[i] > threshold) {
                this.walkable[i] = true;
            }
        }
        this.keepLargestComponent();
    }

    private keepLargestComponent() {
        const visited = new Uint8Array(this.width * this.height);
        let largest: number[] = [];
        
        const getNeighbors = (idx: number) => {
            const x = idx % this.width;
            const y = Math.floor(idx / this.width);
            const neighbors = [];
            if (x > 0) neighbors.push(idx - 1);
            if (x < this.width - 1) neighbors.push(idx + 1);
            if (y > 0) neighbors.push(idx - this.width);
            if (y < this.height - 1) neighbors.push(idx + this.width);
            return neighbors;
        };

        for (let i = 0; i < this.walkable.length; i++) {
            if (this.walkable[i] && !visited[i]) {
                const comp: number[] = [];
                const queue: number[] = [i];
                visited[i] = 1;
                
                let head = 0;
                while (head < queue.length) {
                    const curr = queue[head++];
                    comp.push(curr);
                    for (const n of getNeighbors(curr)) {
                        if (this.walkable[n] && !visited[n]) {
                            visited[n] = 1;
                            queue.push(n);
                        }
                    }
                }
                if (comp.length > largest.length) largest = comp;
            }
        }

        if (largest.length === 0) return;
        this.walkable.fill(false);
        for (const idx of largest) {
            this.walkable[idx] = true;
        }
    }

    isWalkable(x: number, y: number): boolean {
        if (x < 0 || x >= this.width || y < 0 || y >= this.height) return false;
        return this.walkable[y * this.width + x];
    }
}
