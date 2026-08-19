import { NavGrid } from './NavGrid';

interface Point {
    x: number;
    y: number;
}

class PriorityQueue<T> {
    private elements: { item: T; priority: number }[] = [];

    enqueue(item: T, priority: number) {
        this.elements.push({ item, priority });
        let index = this.elements.length - 1;
        while (index > 0) {
            const parentIndex = Math.floor((index - 1) / 2);
            if (this.elements[parentIndex].priority <= this.elements[index].priority) break;
            [this.elements[parentIndex], this.elements[index]] =
                [this.elements[index], this.elements[parentIndex]];
            index = parentIndex;
        }
    }

    dequeue(): T | undefined {
        if (this.elements.length === 0) return undefined;
        const first = this.elements[0].item;
        const last = this.elements.pop()!;
        if (this.elements.length > 0) {
            this.elements[0] = last;
            let index = 0;
            while (true) {
                const left = index * 2 + 1;
                const right = left + 1;
                let smallest = index;
                if (left < this.elements.length &&
                    this.elements[left].priority < this.elements[smallest].priority) {
                    smallest = left;
                }
                if (right < this.elements.length &&
                    this.elements[right].priority < this.elements[smallest].priority) {
                    smallest = right;
                }
                if (smallest === index) break;
                [this.elements[index], this.elements[smallest]] =
                    [this.elements[smallest], this.elements[index]];
                index = smallest;
            }
        }
        return first;
    }

    isEmpty(): boolean {
        return this.elements.length === 0;
    }
}

export class AStarPathfinder {
    static findPath(grid: NavGrid, start: Point, end: Point): Point[] | null {
        const snappedStart = this.snapToWalkable(grid, start.x, start.y);
        const snappedEnd = this.snapToWalkable(grid, end.x, end.y);

        if (!snappedStart || !snappedEnd) return null;

        const openSet = new PriorityQueue<number>();
        const cameFrom = new Map<number, number>();
        const gScore = new Map<number, number>();
        const closedSet = new Set<number>();

        const startIdx = snappedStart.y * grid.width + snappedStart.x;
        const endIdx = snappedEnd.y * grid.width + snappedEnd.x;

        gScore.set(startIdx, 0);
        openSet.enqueue(startIdx, this.heuristic(snappedStart.x, snappedStart.y, snappedEnd.x, snappedEnd.y));

        while (!openSet.isEmpty()) {
            const currentIdx = openSet.dequeue()!;
            if (closedSet.has(currentIdx)) continue;
            closedSet.add(currentIdx);
            
            if (currentIdx === endIdx) {
                return this.reconstructPath(cameFrom, currentIdx, grid.width);
            }

            const currentX = currentIdx % grid.width;
            const currentY = Math.floor(currentIdx / grid.width);

            const neighbors = this.getNeighbors(grid, currentX, currentY);

            for (const neighbor of neighbors) {
                const neighborIdx = neighbor.y * grid.width + neighbor.x;
                
                // Euclidean distance for edge cost
                const tentativeGScore = gScore.get(currentIdx)! + Math.hypot(neighbor.x - currentX, neighbor.y - currentY);

                if (tentativeGScore < (gScore.get(neighborIdx) ?? Infinity)) {
                    if (closedSet.has(neighborIdx)) continue;
                    cameFrom.set(neighborIdx, currentIdx);
                    gScore.set(neighborIdx, tentativeGScore);
                    const fScore = tentativeGScore + this.heuristic(neighbor.x, neighbor.y, snappedEnd.x, snappedEnd.y);
                    openSet.enqueue(neighborIdx, fScore);
                }
            }
        }

        return null; // Path not found
    }

    private static heuristic(x1: number, y1: number, x2: number, y2: number): number {
        return Math.hypot(x2 - x1, y2 - y1);
    }

    private static getNeighbors(grid: NavGrid, x: number, y: number): Point[] {
        const neighbors: Point[] = [];
        const dirs = [
            { dx: 0, dy: -1 }, { dx: 1, dy: 0 }, { dx: 0, dy: 1 }, { dx: -1, dy: 0 }, // Orthogonal
            { dx: 1, dy: -1 }, { dx: 1, dy: 1 }, { dx: -1, dy: 1 }, { dx: -1, dy: -1 }  // Diagonal
        ];

        for (const dir of dirs) {
            const nx = x + dir.dx;
            const ny = y + dir.dy;
            
            if (grid.isWalkable(nx, ny)) {
                // Corner cutting prevention for diagonal moves
                if (Math.abs(dir.dx) === 1 && Math.abs(dir.dy) === 1) {
                    if (!grid.isWalkable(x + dir.dx, y) || !grid.isWalkable(x, y + dir.dy)) {
                        continue; // Cannot cut corner
                    }
                }
                neighbors.push({ x: nx, y: ny });
            }
        }
        return neighbors;
    }

    private static reconstructPath(cameFrom: Map<number, number>, currentIdx: number, width: number): Point[] {
        const path: Point[] = [];
        let curr = currentIdx;
        
        while (cameFrom.has(curr)) {
            path.push({ x: curr % width, y: Math.floor(curr / width) });
            curr = cameFrom.get(curr)!;
        }
        path.push({ x: curr % width, y: Math.floor(curr / width) });
        return path.reverse();
    }

    public static simplifyPath(grid: NavGrid, path: Point[]): Point[] {
        if (path.length <= 2) return path;

        const simplified: Point[] = [path[0]];
        let currentPointIndex = 0;

        while (currentPointIndex < path.length - 1) {
            let furthestVisible = currentPointIndex + 1;
            
            for (let i = currentPointIndex + 2; i < path.length; i++) {
                if (this.hasLineOfSight(grid, path[currentPointIndex], path[i])) {
                    furthestVisible = i;
                } else {
                    break;
                }
            }

            simplified.push(path[furthestVisible]);
            currentPointIndex = furthestVisible;
        }

        return simplified;
    }

    private static hasLineOfSight(grid: NavGrid, p1: Point, p2: Point): boolean {
        let x0 = p1.x, y0 = p1.y;
        const x1 = p2.x, y1 = p2.y;
        const dx = Math.abs(x1 - x0);
        const dy = Math.abs(y1 - y0);
        const sx = (x0 < x1) ? 1 : -1;
        const sy = (y0 < y1) ? 1 : -1;
        let err = dx - dy;

        while (true) {
            if (!grid.isWalkable(x0, y0)) return false;
            if (x0 === x1 && y0 === y1) break;
            const e2 = 2 * err;
            if (e2 > -dy) {
                err -= dy;
                x0 += sx;
            }
            if (e2 < dx) {
                err += dx;
                y0 += sy;
            }
        }
        return true;
    }

    private static snapToWalkable(grid: NavGrid, startX: number, startY: number, maxRadius: number = 15): Point | null {
        startX = Math.floor(startX);
        startY = Math.floor(startY);
        
        if (grid.isWalkable(startX, startY)) return { x: startX, y: startY };

        // BFS for nearest walkable cell
        const queue: Point[] = [{ x: startX, y: startY }];
        const visited = new Set<string>();
        visited.add(`${startX},${startY}`);

        while (queue.length > 0) {
            const current = queue.shift()!;
            
            if (Math.hypot(current.x - startX, current.y - startY) > maxRadius) continue;

            if (grid.isWalkable(current.x, current.y)) {
                return current;
            }

            const dirs = [{ dx: 0, dy: -1 }, { dx: 1, dy: 0 }, { dx: 0, dy: 1 }, { dx: -1, dy: 0 }];
            for (const dir of dirs) {
                const nx = current.x + dir.dx;
                const ny = current.y + dir.dy;
                if (nx >= 0 && nx < grid.width && ny >= 0 && ny < grid.height) {
                    const key = `${nx},${ny}`;
                    if (!visited.has(key)) {
                        visited.add(key);
                        queue.push({ x: nx, y: ny });
                    }
                }
            }
        }
        return null;
    }
}
