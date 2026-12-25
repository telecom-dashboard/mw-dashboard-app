import { MarkerType } from "@xyflow/react";
import { parseLinkEndpoints } from "./ProtectionVisualViews";

export function splitTokens(raw) {
  if (!raw) return [];
  return String(raw)
    .replace(/\s*(?:<->|<=>|->|=>|to)\s*/gi, "-")
    .split(/[-–—_/,]+/)
    .map((t) => t.trim().toUpperCase())
    .filter(Boolean);
}

export function parsePopEndpoints(popToPopStr) {
  return new Set(splitTokens(popToPopStr));
}

/**
 * Orders a route's hops into a continuous node chain [n0, n1, ..., nk],
 * orienting the first hop toward popToPop's starting POP when possible.
 */
export function buildOrderedRouteChain(hops, popToPop) {
  const popOrder = splitTokens(popToPop);
  const startPop = popOrder[0] || "";
  const chain = [];

  for (const rec of hops) {
    const { siteA, siteB } = parseLinkEndpoints(rec);
    const a = (siteA || "").trim().toUpperCase();
    const b = (siteB || "").trim().toUpperCase();
    if (!a || !b || a === b) continue;

    if (chain.length === 0) {
      if (startPop && b === startPop && a !== startPop) {
        chain.push(b, a);
      } else {
        chain.push(a, b);
      }
    } else {
      const last = chain[chain.length - 1];
      if (a === last) {
        chain.push(b);
      } else if (b === last) {
        chain.push(a);
      } else if (chain.length === 2 && a === chain[0]) {
        chain.reverse();
        chain.push(b);
      } else if (chain.length === 2 && b === chain[0]) {
        chain.reverse();
        chain.push(a);
      } else {
        if (!chain.includes(a)) chain.push(a);
        if (!chain.includes(b)) chain.push(b);
      }
    }
  }
  return chain;
}

export function getEdgeStyle(status, routeCount, isDark = false) {
  const s = (status || "").trim().toLowerCase();
  const isShared = routeCount > 1;
  const strokeWidth = isShared ? 3.2 : 2.2;

  if (s === "working" || !s) {
    return isDark
      ? {
          stroke: isShared ? "#38bdf8" : "#34d399",
          strokeWidth,
          animated: false,
          labelBg: isShared ? "#0c4a6e" : "#064e3b",
          labelColor: isShared ? "#e0f2fe" : "#d1fae5",
          borderColor: isShared ? "#38bdf8" : "#34d399",
        }
      : {
          stroke: isShared ? "#0284c7" : "#10b981",
          strokeWidth,
          animated: false,
          labelBg: isShared ? "#e0f2fe" : "#ecfdf5",
          labelColor: isShared ? "#075985" : "#065f46",
          borderColor: isShared ? "#7dd3fc" : "#a7f3d0",
        };
  }
  if (s.includes("partial")) {
    return isDark
      ? {
          stroke: "#fbbf24",
          strokeWidth: strokeWidth + 0.5,
          strokeDasharray: "6 4",
          animated: true,
          labelBg: "#451a03",
          labelColor: "#fef3c7",
          borderColor: "#f59e0b",
        }
      : {
          stroke: "#d97706",
          strokeWidth: strokeWidth + 0.5,
          strokeDasharray: "6 4",
          animated: true,
          labelBg: "#fef3c7",
          labelColor: "#92400e",
          borderColor: "#fcd34d",
        };
  }
  return isDark
    ? {
        stroke: "#fb7185",
        strokeWidth: strokeWidth + 0.5,
        strokeDasharray: "6 4",
        animated: true,
        labelBg: "#4c0519",
        labelColor: "#ffe4e6",
        borderColor: "#fb7185",
      }
    : {
        stroke: "#e11d48",
        strokeWidth: strokeWidth + 0.5,
        strokeDasharray: "6 4",
        animated: true,
        labelBg: "#ffe4e6",
        labelColor: "#9f1239",
        borderColor: "#fda4af",
      };
}

export function buildProtectionTopologyGraph(
  records,
  highlightQuery = "",
  compactLabels = true,
  isDark = false
) {
  const qUpper = (highlightQuery || "").trim().toUpperCase();
  const qLower = qUpper.toLowerCase();

  // 1. Group records by route (SVLAN + POP to POP Paths)
  const routesByKey = new Map();
  for (const rec of records) {
    const rKey =
      rec.route_key || `${rec.svlan || ""}::${rec.pop_to_pop_paths || ""}`;
    if (!routesByKey.has(rKey)) {
      routesByKey.set(rKey, {
        routeKey: rKey,
        svlan: (rec.svlan || "").trim(),
        popToPop: (rec.pop_to_pop_paths || "").trim(),
        popTokens: parsePopEndpoints(rec.pop_to_pop_paths),
        hops: [],
      });
    }
    routesByKey.get(rKey).hops.push(rec);
  }

  // 2. Build merged nodes, edges, and adjacency list
  const nodeMap = new Map();
  const edgeMap = new Map();
  const adj = new Map();

  const ensureNode = (siteId) => {
    const key = siteId.trim().toUpperCase();
    if (!nodeMap.has(key)) {
      nodeMap.set(key, {
        id: key,
        label: siteId.trim().toUpperCase(),
        isPop: false,
        hasIssue: false,
        routesMap: new Map(),
        links: [],
      });
      adj.set(key, new Set());
    }
    return nodeMap.get(key);
  };

  const orderedChains = [];

  for (const route of routesByKey.values()) {
    const chain = buildOrderedRouteChain(route.hops, route.popToPop);
    orderedChains.push({ route, chain });

    const hopTotal = route.hops.length;
    route.hops.forEach((rec, idx) => {
      const { siteA, siteB, linkId } = parseLinkEndpoints(rec);
      const aLabel = siteA || `NodeA-${rec.id}`;
      const bLabel = siteB || `NodeB-${rec.id}`;
      if (!aLabel || !bLabel || aLabel.toUpperCase() === bLabel.toUpperCase()) {
        return;
      }

      const nodeA = ensureNode(aLabel);
      const nodeB = ensureNode(bLabel);

      if (
        route.popTokens.has(nodeA.id) ||
        (route.popTokens.size === 0 && idx === 0)
      ) {
        nodeA.isPop = true;
      }
      if (
        route.popTokens.has(nodeB.id) ||
        (route.popTokens.size === 0 && idx === hopTotal - 1)
      ) {
        nodeB.isPop = true;
      }

      const routeInfo = {
        routeKey: route.routeKey,
        svlan: route.svlan,
        popToPop: route.popToPop,
      };
      nodeA.routesMap.set(route.routeKey, routeInfo);
      nodeB.routesMap.set(route.routeKey, routeInfo);

      const isIssue = Boolean(rec.is_mw_issue);
      if (isIssue) {
        nodeA.hasIssue = true;
        nodeB.hasIssue = true;
      }

      adj.get(nodeA.id).add(nodeB.id);
      adj.get(nodeB.id).add(nodeA.id);

      const pairKey = [nodeA.id, nodeB.id].sort().join("::");
      if (!edgeMap.has(pairKey)) {
        edgeMap.set(pairKey, {
          id: `edge-${pairKey}`,
          source: nodeA.id,
          target: nodeB.id,
          linkId,
          uniqueLinkId: rec.unique_link_id || "",
          vendor: rec.mw_vendor || "",
          config: rec.config || "",
          planCapacity: rec.plan_capacity || "",
          reportCapacity: rec.report_capacity || "",
          mwLinkStatus: rec.mw_link_status || "Working",
          owner: rec.owner || "",
          rca: rec.rca || "",
          mwRemark: rec.mw_remark || "",
          ipMwRemark: rec.ip_mw_remark || "",
          isIssue,
          routesMap: new Map(),
          records: [],
        });
      }

      const edgeEntry = edgeMap.get(pairKey);
      edgeEntry.routesMap.set(route.routeKey, routeInfo);
      edgeEntry.records.push(rec);
      if (isIssue) {
        edgeEntry.isIssue = true;
        edgeEntry.mwLinkStatus = rec.mw_link_status || edgeEntry.mwLinkStatus;
      }
      if (!edgeEntry.rca && rec.rca) edgeEntry.rca = rec.rca;
      if (!edgeEntry.mwRemark && rec.mw_remark) {
        edgeEntry.mwRemark = rec.mw_remark;
      }

      nodeA.links.push(linkId);
      nodeB.links.push(linkId);
    });
  }

  // 3. Smart Anchor-Centered Auto-Layout
  let anchorId = null;
  if (qUpper) {
    if (nodeMap.has(qUpper)) {
      anchorId = qUpper;
    } else {
      let bestScore = -1;
      for (const node of nodeMap.values()) {
        if (node.id.includes(qUpper)) {
          const score =
            node.routesMap.size * 10 + (adj.get(node.id)?.size || 0);
          if (score > bestScore) {
            bestScore = score;
            anchorId = node.id;
          }
        }
      }
    }
  }

  const nodeCol = new Map();
  const nodeLaneHint = new Map();

  if (anchorId) {
    nodeCol.set(anchorId, 0);
    nodeLaneHint.set(anchorId, 0);

    orderedChains.forEach(({ chain }, routeIdx) => {
      const anchorPos = chain.indexOf(anchorId);
      if (anchorPos === -1) return;

      chain.forEach((nid, idx) => {
        const relCol = idx - anchorPos;
        if (!nodeCol.has(nid)) {
          nodeCol.set(nid, relCol);
        } else if (nid !== anchorId) {
          const existing = nodeCol.get(nid);
          if (Math.sign(existing) === Math.sign(relCol)) {
            nodeCol.set(
              nid,
              Math.abs(relCol) > Math.abs(existing) ? relCol : existing
            );
          }
        }
        if (!nodeLaneHint.has(nid)) {
          nodeLaneHint.set(nid, routeIdx);
        }
      });
    });

    const queue = Array.from(nodeCol.keys());
    let head = 0;
    while (head < queue.length) {
      const curr = queue[head++];
      const currCol = nodeCol.get(curr);
      const stepDir = currCol < 0 ? -1 : 1;
      for (const nb of adj.get(curr) || []) {
        if (!nodeCol.has(nb)) {
          nodeCol.set(nb, currCol + stepDir);
          nodeLaneHint.set(nb, nodeLaneHint.get(curr) ?? 0);
          queue.push(nb);
        }
      }
    }
  }

  // Fallback for unplaced nodes
  const remainingNodes = Array.from(nodeMap.keys()).filter(
    (id) => !nodeCol.has(id)
  );
  if (remainingNodes.length > 0) {
    orderedChains.forEach(({ chain }, routeIdx) => {
      let anchorCol = null;
      let anchorIdx = -1;
      for (let i = 0; i < chain.length; i += 1) {
        if (nodeCol.has(chain[i])) {
          anchorCol = nodeCol.get(chain[i]);
          anchorIdx = i;
          break;
        }
      }
      if (anchorCol !== null) {
        chain.forEach((nid, i) => {
          if (!nodeCol.has(nid)) {
            nodeCol.set(nid, anchorCol + (i - anchorIdx));
            nodeLaneHint.set(nid, routeIdx);
          }
        });
      } else {
        chain.forEach((nid, i) => {
          if (!nodeCol.has(nid)) {
            nodeCol.set(nid, i);
            nodeLaneHint.set(nid, routeIdx);
          }
        });
      }
    });

    for (const id of nodeMap.keys()) {
      if (!nodeCol.has(id)) {
        nodeCol.set(id, 0);
        nodeLaneHint.set(id, 999);
      }
    }
  }

  // 4. Separate connected components cleanly
  const visited = new Set();
  const components = [];
  for (const id of nodeMap.keys()) {
    if (visited.has(id)) continue;
    const comp = [];
    const stack = [id];
    visited.add(id);
    while (stack.length > 0) {
      const curr = stack.pop();
      comp.push(curr);
      for (const nb of adj.get(curr) || []) {
        if (!visited.has(nb)) {
          visited.add(nb);
          stack.push(nb);
        }
      }
    }
    components.push(comp);
  }

  components.sort((a, b) => {
    const aHasAnchor = anchorId && a.includes(anchorId) ? 1 : 0;
    const bHasAnchor = anchorId && b.includes(anchorId) ? 1 : 0;
    if (aHasAnchor !== bHasAnchor) return bHasAnchor - aHasAnchor;
    return b.length - a.length;
  });

  const X_GAP = compactLabels ? 245 : 315;
  const Y_GAP = 128;
  const COMP_GAP = 160;

  const nodePos = new Map();
  let currentYOffset = 0;

  for (const comp of components) {
    const colsMap = new Map();
    for (const nid of comp) {
      const col = nodeCol.get(nid) ?? 0;
      if (!colsMap.has(col)) colsMap.set(col, []);
      colsMap.get(col).push(nid);
    }

    const sortedCols = Array.from(colsMap.keys()).sort((a, b) => a - b);
    const minCol = sortedCols[0] ?? 0;

    const colRowY = new Map();
    let maxRowsInComp = 1;

    for (const col of sortedCols) {
      const colNodes = colsMap.get(col);
      maxRowsInComp = Math.max(maxRowsInComp, colNodes.length);
      colNodes.sort((aId, bId) => {
        const aNode = nodeMap.get(aId);
        const bNode = nodeMap.get(bId);
        const avgY = (nid) => {
          let sum = 0;
          let cnt = 0;
          for (const nb of adj.get(nid) || []) {
            if (colRowY.has(nb)) {
              sum += colRowY.get(nb);
              cnt += 1;
            }
          }
          return cnt > 0 ? sum / cnt : null;
        };
        const ay = avgY(aId);
        const by = avgY(bId);
        if (ay !== null && by !== null && Math.abs(ay - by) > 1) {
          return ay - by;
        }
        const laneDiff =
          (nodeLaneHint.get(aId) ?? 0) - (nodeLaneHint.get(bId) ?? 0);
        if (laneDiff !== 0) return laneDiff;
        return (
          bNode.routesMap.size - aNode.routesMap.size ||
          aNode.label.localeCompare(bNode.label)
        );
      });

      const compCenterY = currentYOffset + ((maxRowsInComp - 1) * Y_GAP) / 2;
      const colHeight = (colNodes.length - 1) * Y_GAP;
      const startY = compCenterY - colHeight / 2;

      colNodes.forEach((nid, rowIdx) => {
        const y = startY + rowIdx * Y_GAP;
        colRowY.set(nid, y);
        nodePos.set(nid, {
          x: (col - minCol) * X_GAP,
          y,
        });
      });
    }

    let minCompY = Infinity;
    let maxCompY = -Infinity;
    for (const nid of comp) {
      const p = nodePos.get(nid);
      if (p.y < minCompY) minCompY = p.y;
      if (p.y > maxCompY) maxCompY = p.y;
    }
    const shiftY = currentYOffset - minCompY;
    for (const nid of comp) {
      const p = nodePos.get(nid);
      p.y += shiftY;
    }
    currentYOffset += maxCompY - minCompY + COMP_GAP;
  }

  // 5. Build ReactFlow nodes
  const rfNodes = [];
  for (const node of nodeMap.values()) {
    const routes = Array.from(node.routesMap.values());
    const uniqueLinks = Array.from(new Set(node.links));
    const isHighlighted =
      Boolean(qLower) && node.label.toLowerCase().includes(qLower);
    const pos = nodePos.get(node.id) || { x: 0, y: 0 };

    rfNodes.push({
      id: node.id,
      type: "protectionNode",
      draggable: true,
      position: pos,
      data: {
        label: node.label,
        isPop: node.isPop,
        hasIssue: node.hasIssue,
        isHighlighted,
        routes,
        links: uniqueLinks,
        linkCount: uniqueLinks.length,
      },
    });
  }

  // 6. Build ReactFlow edges oriented strictly Left -> Right
  const rfEdges = [];
  for (const edge of edgeMap.values()) {
    const routes = Array.from(edge.routesMap.values());
    const styleMeta = getEdgeStyle(edge.mwLinkStatus, routes.length, isDark);
    const isHighlighted =
      Boolean(qLower) &&
      (edge.linkId.toLowerCase().includes(qLower) ||
        edge.uniqueLinkId.toLowerCase().includes(qLower));
    const highlightStroke = isDark ? "#a78bfa" : "#7c3aed";
    const highlightLabelBg = isDark ? "#3b0764" : "#ede9fe";
    const highlightLabelColor = isDark ? "#f3e8ff" : "#5b21b6";

    const srcPos = nodePos.get(edge.source) || { x: 0, y: 0 };
    const tgtPos = nodePos.get(edge.target) || { x: 0, y: 0 };
    const shouldSwap = srcPos.x > tgtPos.x;
    const finalSource = shouldSwap ? edge.target : edge.source;
    const finalTarget = shouldSwap ? edge.source : edge.target;

    const capText = edge.reportCapacity || edge.planCapacity || "";
    let labelText = "";
    if (compactLabels) {
      const parts = [];
      if (capText) parts.push(`${capText}M`);
      if (routes.length > 1) parts.push(`×${routes.length}`);
      if (edge.isIssue) parts.push(edge.mwLinkStatus || "Issue");
      labelText = parts.join(" • ");
    } else {
      const routeTag = routes.length > 1 ? ` • ×${routes.length} routes` : "";
      labelText = `${edge.linkId}${capText ? ` (${capText})` : ""}${routeTag}`;
    }

    rfEdges.push({
      id: edge.id,
      source: finalSource,
      target: finalTarget,
      type: "smoothstep",
      animated: styleMeta.animated || isHighlighted,
      label: labelText || undefined,
      labelStyle: {
        fill: isHighlighted ? highlightLabelColor : styleMeta.labelColor,
        fontSize: 10,
        fontWeight: 700,
      },
      labelBgStyle: {
        fill: isHighlighted ? highlightLabelBg : styleMeta.labelBg,
        stroke: isHighlighted ? highlightStroke : styleMeta.borderColor,
        strokeWidth: 1,
      },
      labelBgPadding: [5, 2.5],
      labelBgBorderRadius: 6,
      style: {
        stroke: isHighlighted ? highlightStroke : styleMeta.stroke,
        strokeWidth: isHighlighted ? 4 : styleMeta.strokeWidth,
        strokeDasharray: styleMeta.strokeDasharray,
      },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: isHighlighted ? highlightStroke : styleMeta.stroke,
        width: 14,
        height: 14,
      },
      data: {
        ...edge,
        routes,
      },
    });
  }

  return {
    nodes: rfNodes,
    edges: rfEdges,
    routeCount: routesByKey.size,
  };
}
