import type { ArchEdge, ArchNode } from "../types";

export interface PositionedNode extends ArchNode {
  /** Computed safe X coordinate in percentage [16..84] */
  x: number;
  /** Computed safe Y coordinate in percentage [14..72] */
  y: number;
  layer: number;
}

/**
 * Deterministic topological layered auto-layout for 9:16 vertical diagrams.
 *
 * Prevents horizontal crowding & clipped edge labels (e.g. 3 nodes crammed side-by-side
 * at y=42%) by automatically arranging DAGs top-to-bottom across clean horizontal rows
 * whenever edges define a clear flow.
 */
export function layoutArchitectureNodes(
  nodes: ArchNode[],
  edges: ArchEdge[],
  hasMetricFooter: boolean
): PositionedNode[] {
  if (nodes.length === 0) return [];

  const nodeIds = new Set(nodes.map((n) => n.id));
  const inDegree = new Map<string, number>();
  const outgoing = new Map<string, string[]>();

  for (const n of nodes) {
    inDegree.set(n.id, 0);
    outgoing.set(n.id, []);
  }

  for (const e of edges) {
    if (!nodeIds.has(e.from) || !nodeIds.has(e.to) || e.from === e.to) continue;
    outgoing.get(e.from)!.push(e.to);
    inDegree.set(e.to, (inDegree.get(e.to) ?? 0) + 1);
  }

  // Assign topological layer (longest path from root) with cycle protection
  const layerMap = new Map<string, number>();
  const queue: string[] = [];

  for (const n of nodes) {
    if ((inDegree.get(n.id) ?? 0) === 0) {
      layerMap.set(n.id, 0);
      queue.push(n.id);
    }
  }

  // If graph is purely cyclic (no zero-indegree root), seed with first node
  if (queue.length === 0) {
    layerMap.set(nodes[0].id, 0);
    queue.push(nodes[0].id);
  }

  let guard = 0;
  while (queue.length > 0 && guard < nodes.length * nodes.length + 10) {
    guard++;
    const curr = queue.shift()!;
    const currLayer = layerMap.get(curr) ?? 0;
    for (const next of outgoing.get(curr) || []) {
      const candidateLayer = currLayer + 1;
      const existing = layerMap.get(next);
      if (existing === undefined || (candidateLayer > existing && candidateLayer < nodes.length)) {
        layerMap.set(next, candidateLayer);
        queue.push(next);
      }
    }
  }

  // Assign any disconnected nodes to layer 0
  for (const n of nodes) {
    if (!layerMap.has(n.id)) layerMap.set(n.id, 0);
  }

  // Group nodes by layer, preserving original order within each layer
  const maxLayer = Math.max(...Array.from(layerMap.values()));
  const layers: ArchNode[][] = Array.from({ length: maxLayer + 1 }, () => []);
  for (const n of nodes) {
    layers[layerMap.get(n.id) ?? 0].push(n);
  }

  // Compute clean vertical Y bands (in % of 880px plate height)
  // Leave bottom ~18% clear when a metric footer is present
  const topY = layers.length >= 4 ? 13 : 16;
  const bottomY = hasMetricFooter ? 70 : 79;

  const result: PositionedNode[] = [];
  layers.forEach((row, layerIdx) => {
    const y =
      layers.length === 1
        ? 44
        : topY + ((bottomY - topY) * layerIdx) / (layers.length - 1);

    const count = row.length;
    row.forEach((node, idx) => {
      let x = 50;
      if (count === 2) {
        x = idx === 0 ? 28 : 72;
      } else if (count === 3) {
        x = idx === 0 ? 20 : idx === 1 ? 50 : 80;
      } else if (count >= 4) {
        x = 16 + (68 * idx) / (count - 1);
      }

      result.push({
        ...node,
        x: Number(x.toFixed(1)),
        y: Number(y.toFixed(1)),
        layer: layerIdx,
      });
    });
  });

  return result;
}
