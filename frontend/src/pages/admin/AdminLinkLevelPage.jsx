import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Controls, ReactFlow } from "@xyflow/react";
import { useShallow } from "zustand/react/shallow";
import "@xyflow/react/dist/style.css";

import {
  clearPingTraceHistory,
  fetchLinkLevelFlow,
  fetchPingTraceHistory,
  getLinkLevelView,
  linkLevelQueryKeys,
  pingNodeIp,
  pingPathNodes,
} from "../../api/linkLevelApi";
import { buildLinkLevelFlow } from "../../utils/buildLinkLevelFlow";
import { useLinkLevelStore } from "../../stores/useLinkLevelStore";
import {
  fetchTrackerDatabaseStatus,
  lookupSiteIssues,
} from "../../api/siteIssueCheckApi";
import { useAuth } from "../../context/AuthContext";

import LinkLevelNode from "../../components/flow/LinkLevelNode";
import LinkLevelEdge from "../../components/flow/LinkLevelEdge";
import LinkLevelContextMenu from "../../components/flow/LinkLevelContextMenu";
import LinkLevelTopBar from "../../components/flow/LinkLevelTopBar";
import LinkLevelLegend from "../../components/flow/LinkLevelLegend";
import PingResultModal from "../../components/flow/PingResultModal";
import TracePathResultCard from "../../components/flow/TracePathResultCard";
import PingTraceHistoryDrawer from "../../components/flow/PingTraceHistoryDrawer";
import LinkLevelIpInfoModal from "../../components/flow/LinkLevelIpInfoModal";
import LinkLevelViewModal from "../../components/flow/LinkLevelViewModal";
import SiteIduPickerModal from "../../components/flow/SiteIduPickerModal";
import SiteIssueResultsPanel from "../../components/siteIssue/SiteIssueResultsPanel";

const nodeTypes = {
  linkLevelNode: LinkLevelNode,
};

const edgeTypes = {
  linkLevelEdge: LinkLevelEdge,
};

const linkLevelFlowDerivedCache = new WeakMap();

function getCachedBuiltFlow(rows) {
  if (!Array.isArray(rows)) {
    return buildLinkLevelFlow([]);
  }
  const cachedFlow = linkLevelFlowDerivedCache.get(rows);
  if (cachedFlow) return cachedFlow;
  const nextFlow = buildLinkLevelFlow(rows);
  linkLevelFlowDerivedCache.set(rows, nextFlow);
  return nextFlow;
}

function CenterLoadingOverlay({ show, text = "Processing..." }) {
  if (!show) return null;

  return (
    <div className="absolute inset-0 z-[70] flex items-center justify-center bg-white/40 dark:bg-slate-950/50">
      <div className="flex flex-col items-center gap-3 rounded-xl border border-sky-100 bg-white px-5 py-4 shadow-lg dark:border-slate-700 dark:bg-slate-900">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-sky-200 border-t-sky-600 dark:border-slate-700 dark:border-t-sky-400" />
        <div className="text-sm font-medium text-slate-700 dark:text-slate-200">{text}</div>
      </div>
    </div>
  );
}

function buildHighlightedPath(selectedNodeId, nodesById) {
  const highlightedNodeIds = new Set();
  const highlightedEdgeIds = new Set();

  if (!selectedNodeId || !nodesById.has(selectedNodeId)) {
    return { highlightedNodeIds, highlightedEdgeIds };
  }

  let currentId = selectedNodeId;
  let guard = 0;

  while (currentId && nodesById.has(currentId) && guard < 500) {
    const currentNode = nodesById.get(currentId);
    highlightedNodeIds.add(currentId);

    const parentNodeId = currentNode?.data?.parentNodeId;
    if (!parentNodeId) break;

    highlightedNodeIds.add(parentNodeId);
    highlightedEdgeIds.add(`edge-${parentNodeId}-${currentId}`);

    currentId = parentNodeId;
    guard += 1;
  }

  return { highlightedNodeIds, highlightedEdgeIds };
}

function buildOrderedPathNodes(targetNodeId, nodesById) {
  const reversed = [];
  let currentId = targetNodeId;
  let guard = 0;

  while (currentId && nodesById.has(currentId) && guard < 100) {
    const node = nodesById.get(currentId);
    reversed.push(node);
    const parentNodeId = node?.data?.parentNodeId;
    if (!parentNodeId) break;
    currentId = parentNodeId;
    guard += 1;
  }

  return reversed.reverse();
}

function extractHostFromUrl(url) {
  if (!url) return "";
  try {
    return new URL(url).hostname || "";
  } catch {
    return "";
  }
}

function resolveLoginUrl(raw) {
  const loginUrl = String(raw?.loginUrl || raw?.login_url || "").trim();
  if (!loginUrl) return "";
  if (/^https?:\/\//i.test(loginUrl)) return loginUrl;

  const protocolValue = String(
    raw?.webProtocol || raw?.web_protocol || raw?.protocol || ""
  )
    .trim()
    .toLowerCase();
  const protocolPrefix = protocolValue === "http" ? "http://" : "https://";

  if (loginUrl.startsWith("//")) return `${protocolPrefix}${loginUrl.slice(2)}`;
  return `${protocolPrefix}${loginUrl}`;
}

function resolveLoginUrlForIp(raw, ipValue) {
  const ip = String(ipValue || "").trim();
  if (!ip) return "";

  const protocolValue = String(
    raw?.webProtocol || raw?.web_protocol || raw?.protocol || ""
  )
    .trim()
    .toLowerCase();
  const protocolPrefix = protocolValue === "https" ? "https://" : "http://";
  return `${protocolPrefix}${ip}`;
}

function getPingIpFromNode(raw) {
  return (
    raw?.pingIp ||
    raw?.ping_ip ||
    raw?.managementIp ||
    raw?.management_ip ||
    raw?.siteNameS1Ip ||
    raw?.site_name_s1_ip ||
    raw?.siteNameS2Ip ||
    raw?.site_name_s2_ip ||
    extractHostFromUrl(raw?.loginUrl || raw?.login_url) ||
    ""
  );
}

export default function AdminLinkLevelPage() {
  const { user } = useAuth();
  const isAdmin =
    typeof user?.role === "string" && user.role.trim().toLowerCase() === "admin";
  const basePath = isAdmin ? "/admin" : "/client";

  const [searchParams, setSearchParams] = useSearchParams();
  const handledUrlSiteRef = useRef("");
  const flowRef = useRef(null);
  const didRestoreRef = useRef(false);
  const suppressViewportPersistRef = useRef(false);
  const restoreTimerRef = useRef(null);
  const snapshotTimerRef = useRef(null);
  const queryClient = useQueryClient();

  const {
    searchInput,
    selectedNodeId,
    focusedNodeId,
    storedViewport,
    menu,
    viewData,
    setSearchInput,
    focusNode,
    setViewport,
    openMenu,
    closeMenu,
    setViewData,
    clearViewData,
  } = useLinkLevelStore(
    useShallow((state) => ({
      searchInput: state.searchInput,
      selectedNodeId: state.selectedNodeId,
      focusedNodeId: state.focusedNodeId,
      storedViewport: state.viewport,
      menu: state.menu,
      viewData: state.viewData,
      setSearchInput: state.setSearchInput,
      focusNode: state.focusNode,
      setViewport: state.setViewport,
      openMenu: state.openMenu,
      closeMenu: state.closeMenu,
      setViewData: state.setViewData,
      clearViewData: state.clearViewData,
    }))
  );

  const restoredViewportRef = useRef(storedViewport || null);

  const [flowReady, setFlowReady] = useState(false);
  const [searching, setSearching] = useState(false);
  const [pingModalOpen, setPingModalOpen] = useState(false);
  const [pingLoading, setPingLoading] = useState(false);
  const [pingResult, setPingResult] = useState(null);
  const [pingError, setPingError] = useState("");
  const [pingIp, setPingIp] = useState("");
  const [pingSiteId, setPingSiteId] = useState("");
  const [findError, setFindError] = useState("");
  const [ipInfoModalOpen, setIpInfoModalOpen] = useState(false);
  const [ipInfoLoading, setIpInfoLoading] = useState(false);
  const [ipInfoError, setIpInfoError] = useState("");
  const [ipInfoData, setIpInfoData] = useState(null);
  const [iduPickerState, setIduPickerState] = useState({
    open: false,
    siteId: "",
    idus: [],
    breakTargetSiteId: "",
  });
  const [activeTab, setActiveTab] = useState("topology");
  const [issueSiteId, setIssueSiteId] = useState("");
  const [viewMode, setViewMode] = useState("tx");
  const [autoTraceOnSearch, setAutoTraceOnSearch] = useState(true);
  const [showLegendCard, setShowLegendCard] = useState(false);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);
  const [traceLoading, setTraceLoading] = useState(false);
  const [traceError, setTraceError] = useState("");
  const [traceSummary, setTraceSummary] = useState(null);
  const [traceTargetNodeId, setTraceTargetNodeId] = useState(null);
  const [traceTargetLabel, setTraceTargetLabel] = useState("");
  const [traceStateByNodeId, setTraceStateByNodeId] = useState({});

  const { data: rows = [], isLoading: loading } = useQuery({
    queryKey: linkLevelQueryKeys.flow,
    queryFn: fetchLinkLevelFlow,
  });

  const {
    data: trackerDbStatus,
    isFetching: trackerDbStatusFetching,
    refetch: refetchTrackerDbStatus,
  } = useQuery({
    queryKey: ["site-issue-check", "status"],
    queryFn: () => fetchTrackerDatabaseStatus(),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const {
    data: pingHistoryData,
    isFetching: pingHistoryFetching,
    refetch: refetchPingHistory,
  } = useQuery({
    queryKey: linkLevelQueryKeys.pingHistory,
    queryFn: () => fetchPingTraceHistory({ limit: 50 }),
    staleTime: 15 * 1000,
    retry: false,
  });

  const {
    data: siteIssueResult,
    isFetching: siteIssueLoading,
    error: siteIssueQueryError,
  } = useQuery({
    queryKey: ["site-issue-check", "lookup", issueSiteId],
    queryFn: () => lookupSiteIssues(issueSiteId),
    enabled: Boolean(issueSiteId && issueSiteId.trim().length >= 2),
    staleTime: 60 * 1000,
    retry: false,
  });

  const siteIssueErrorText = useMemo(() => {
    if (!siteIssueQueryError) return "";
    const detail = siteIssueQueryError?.response?.data?.detail;
    return typeof detail === "string"
      ? detail
      : siteIssueQueryError?.message || "Failed to look up Site ID.";
  }, [siteIssueQueryError]);

  const totalIssueCount = useMemo(() => {
    const s = siteIssueResult?.summary;
    if (!s) return 0;
    return (
      Number(s.issue_tracker_active || 0) +
      Number(s.rsl_tracker_active || 0) +
      Number(s.high_utilization_active || 0) +
      Number(s.weekly_utilization_over_70 || 0) +
      Number(s.protection_tracker_active || 0)
    );
  }, [siteIssueResult]);

  const hasStoredViewport = useMemo(() => {
    return Boolean(
      storedViewport &&
        Number.isFinite(storedViewport.x) &&
        Number.isFinite(storedViewport.y) &&
        Number.isFinite(storedViewport.zoom)
    );
  }, [storedViewport]);

  const initialViewport = useMemo(() => {
    return hasStoredViewport ? storedViewport : undefined;
  }, [hasStoredViewport, storedViewport]);

  useEffect(() => {
    restoredViewportRef.current = storedViewport || null;
  }, [storedViewport]);

  const captureViewportState = useCallback(() => {
    const viewport = flowRef.current?.getViewport?.();
    if (
      viewport &&
      Number.isFinite(viewport.x) &&
      Number.isFinite(viewport.y) &&
      Number.isFinite(viewport.zoom)
    ) {
      restoredViewportRef.current = viewport;
      setViewport(viewport);
    }
  }, [setViewport]);

  const scheduleViewportSnapshot = useCallback(
    (delay = 0) => {
      if (snapshotTimerRef.current) {
        window.clearTimeout(snapshotTimerRef.current);
      }
      snapshotTimerRef.current = window.setTimeout(() => {
        captureViewportState();
        suppressViewportPersistRef.current = false;
        snapshotTimerRef.current = null;
      }, delay);
    },
    [captureViewportState]
  );

  useEffect(() => {
    return () => {
      if (restoreTimerRef.current) window.clearTimeout(restoreTimerRef.current);
      if (snapshotTimerRef.current) window.clearTimeout(snapshotTimerRef.current);
      const viewport = flowRef.current?.getViewport?.() || restoredViewportRef.current;
      restoredViewportRef.current = viewport;
      if (
        viewport &&
        Number.isFinite(viewport.x) &&
        Number.isFinite(viewport.y) &&
        Number.isFinite(viewport.zoom)
      ) {
        setViewport(viewport);
      }
    };
  }, [setViewport]);

  const flow = useMemo(() => getCachedBuiltFlow(rows), [rows]);

  const nodesById = useMemo(
    () => new Map(flow.nodes.map((node) => [node.id, node])),
    [flow.nodes]
  );

  const { highlightedNodeIds, highlightedEdgeIds } = useMemo(
    () => buildHighlightedPath(selectedNodeId, nodesById),
    [selectedNodeId, nodesById]
  );

  const searchableNodes = useMemo(() => {
    return flow.nodes.map((node) => {
      const iduIps = Array.isArray(node.data?.siteIdus)
        ? node.data.siteIdus.map((idu) => String(idu?.ip || "").trim().toLowerCase()).filter(Boolean)
        : [];
      const ips = [
        ...new Set(
          [
            node.data?.managementIp,
            node.data?.pingIp,
            node.data?.siteNameS1Ip,
            node.data?.siteNameS2Ip,
            ...iduIps,
          ]
            .map((v) => String(v || "").trim().toLowerCase())
            .filter(Boolean)
        ),
      ];
      return {
        node,
        siteId: String(node.data?.siteId || node.data?.label || "").trim().toLowerCase(),
        popSite: String(node.data?.popSite || "").trim().toLowerCase(),
        linkId: String(node.data?.linkId || "").trim().toLowerCase(),
        ips,
      };
    });
  }, [flow.nodes]);

  const searchableEdges = useMemo(() => {
    return flow.edges.map((edge) => ({
      edge,
      linkId: String(edge.data?.linkId || "").trim().toLowerCase(),
      focusNodeId:
        (edge.target && nodesById.has(edge.target) && edge.target) ||
        (edge.source && nodesById.has(edge.source) && edge.source) ||
        null,
    }));
  }, [flow.edges, nodesById]);

  const handlePing = useCallback(
    async (nodeDataOrNode) => {
      const raw = nodeDataOrNode?.data ? nodeDataOrNode.data : nodeDataOrNode;

      if (
        raw?.isPop &&
        Number(raw?.uniqueIduIpCount || 0) > 1 &&
        Array.isArray(raw?.siteIdus)
      ) {
        setIduPickerState({
          open: true,
          siteId: raw?.siteId || raw?.label || "",
          idus: raw.siteIdus,
          breakTargetSiteId: "",
        });
        return;
      }

      const ip = getPingIpFromNode(raw);
      const relatedSiteId =
        raw?.relatedSite ||
        raw?.relatedSiteId ||
        raw?.siteId ||
        raw?.label ||
        raw?.site_name_s1 ||
        raw?.site_name_s2 ||
        raw?.sitea_id ||
        raw?.siteb_id ||
        "";

      setPingModalOpen(true);
      setPingIp(ip);
      setPingSiteId(relatedSiteId);
      setPingResult(null);
      setPingError("");

      if (!ip) {
        setPingLoading(false);
        setPingError("This node does not have a ping IP.");
        return;
      }

      setPingLoading(true);
      try {
        const result = await pingNodeIp(ip, relatedSiteId);
        setPingResult(result);
        queryClient.invalidateQueries({ queryKey: linkLevelQueryKeys.pingHistory });
      } catch (error) {
        setPingError(
          error?.response?.data?.detail ||
            error?.response?.data?.message ||
            error?.message ||
            "Ping request failed."
        );
      } finally {
        setPingLoading(false);
      }
    },
    [queryClient]
  );

  const handleClearTrace = useCallback(() => {
    setTraceLoading(false);
    setTraceError("");
    setTraceSummary(null);
    setTraceTargetNodeId(null);
    setTraceTargetLabel("");
    setTraceStateByNodeId({});
  }, []);

  const handleTracePath = useCallback(
    async (nodeDataOrNode, { forceRefresh = false } = {}) => {
      let targetNode = null;
      if (nodeDataOrNode?.id && nodesById.has(nodeDataOrNode.id)) {
        targetNode = nodesById.get(nodeDataOrNode.id);
      } else if (nodeDataOrNode) {
        const raw = nodeDataOrNode?.data ? nodeDataOrNode.data : nodeDataOrNode;
        targetNode = flow.nodes.find(
          (n) =>
            (raw?.linkId && n.data?.linkId === raw.linkId) ||
            (raw?.siteId && n.data?.siteId === raw.siteId)
        );
      }
      if (!targetNode) return;

      const tracedSiteId = String(
        targetNode.data?.siteId || targetNode.data?.label || ""
      )
        .trim()
        .toUpperCase();
      if (tracedSiteId.length >= 2) setIssueSiteId(tracedSiteId);

      focusNode(targetNode.id);
      const orderedNodes = buildOrderedPathNodes(targetNode.id, nodesById);
      if (!orderedNodes.length) return;

      const checkingMap = {};
      orderedNodes.forEach((n) => {
        checkingMap[n.id] = { status: "checking" };
      });

      setTraceTargetNodeId(targetNode.id);
      setTraceTargetLabel(targetNode.data?.label || targetNode.data?.siteId || "");
      setTraceLoading(true);
      setTraceError("");
      setTraceSummary(null);
      setTraceStateByNodeId(checkingMap);

      let payloadNodes = [];
      if (targetNode.data?.isPop) {
        const popIdus = Array.isArray(targetNode.data?.siteIdus)
          ? targetNode.data.siteIdus
          : [];
        const groupedByIp = new Map();
        popIdus.forEach((idu) => {
          const cleanIp = String(idu?.ip || "").trim();
          if (!cleanIp) return;
          if (!groupedByIp.has(cleanIp)) {
            groupedByIp.set(cleanIp, { ip: cleanIp, peers: [] });
          }
          const peer = String(idu?.peerSite || "").trim();
          if (peer && !groupedByIp.get(cleanIp).peers.includes(peer)) {
            groupedByIp.get(cleanIp).peers.push(peer);
          }
        });

        const popSiteLabel =
          targetNode.data?.siteId || targetNode.data?.label || targetNode.id;
        if (groupedByIp.size > 0) {
          payloadNodes = Array.from(groupedByIp.values()).map((entry) => ({
            node_id: `${targetNode.id}::${entry.ip}`,
            site_id:
              entry.peers.length > 0
                ? `${popSiteLabel} → ${entry.peers.join(", ")}`
                : popSiteLabel,
            ip: entry.ip,
            is_pop: true,
          }));
        } else {
          payloadNodes = [
            {
              node_id: targetNode.id,
              site_id: popSiteLabel,
              ip: getPingIpFromNode(targetNode.data) || null,
              is_pop: true,
            },
          ];
        }
      } else {
        payloadNodes = orderedNodes.map((n, idx) => {
          let resolvedIp = getPingIpFromNode(n.data) || null;
          if (n.data?.isPop && idx + 1 < orderedNodes.length) {
            const nextSiteId = String(
              orderedNodes[idx + 1]?.data?.siteId ||
                orderedNodes[idx + 1]?.data?.label ||
                ""
            )
              .trim()
              .toUpperCase();
            const popIdus = Array.isArray(n.data?.siteIdus) ? n.data.siteIdus : [];
            const facingFirstHop = popIdus.find(
              (idu) =>
                idu.direction === "downlink" &&
                String(idu.peerSite || "").trim().toUpperCase() === nextSiteId &&
                String(idu.ip || "").trim()
            );
            if (facingFirstHop?.ip) resolvedIp = facingFirstHop.ip;
          }
          return {
            node_id: n.id,
            site_id: n.data?.siteId || n.data?.label || n.id,
            ip: resolvedIp,
            is_pop: Boolean(n.data?.isPop),
          };
        });
      }

      try {
        const res = await pingPathNodes(payloadNodes, { forceRefresh });
        const nextState = {};
        if (targetNode.data?.isPop) {
          const results = res?.results || [];
          const pingable = results.filter((h) => h.status_code !== "no_ip");
          if (pingable.length === 0) {
            nextState[targetNode.id] = {
              status: "no_ip",
              avgMs: null,
              statusLabel: "No IP",
            };
          } else {
            const anyDown = pingable.some((h) => !h.reachable);
            const anyPartial = pingable.some((h) => h.status_code === "partial_loss");
            const reachableMs = pingable
              .map((h) => h.avg_ms)
              .filter((v) => v != null);
            const bestMs = reachableMs.length ? Math.min(...reachableMs) : null;
            nextState[targetNode.id] = {
              status: anyDown
                ? "down"
                : anyPartial
                  ? "partial_loss"
                  : "reachable",
              avgMs: bestMs,
              statusLabel: anyDown
                ? `${pingable.filter((h) => !h.reachable).length}/${pingable.length} IDU Unreachable`
                : `All ${pingable.length} IDU Reachable`,
            };
          }
        } else {
          for (const hop of res?.results || []) {
            let status = "down";
            if (hop.status_code === "no_ip") status = "no_ip";
            else if (hop.is_break_point) status = "break_point";
            else if (hop.reachable) {
              status =
                hop.status_code === "partial_loss" ? "partial_loss" : "reachable";
            }
            nextState[hop.node_id] = {
              status,
              avgMs: hop.avg_ms,
              statusLabel: hop.status_label,
            };
          }
        }
        setTraceStateByNodeId(nextState);
        setTraceSummary(res);
        queryClient.invalidateQueries({ queryKey: linkLevelQueryKeys.pingHistory });
      } catch (err) {
        setTraceError(
          err?.response?.data?.detail || err?.message || "Failed to trace path."
        );
        setTraceStateByNodeId({});
      } finally {
        setTraceLoading(false);
      }
    },
    [flow.nodes, nodesById, focusNode, queryClient]
  );

  const activeBreakDownlinkInfo = useMemo(() => {
    if (traceSummary?.summary_status !== "break_detected") return null;
    const lastUp = traceSummary?.last_reachable;
    const firstDown = traceSummary?.first_unreachable;
    if (!lastUp?.node_id) return null;

    const lastUpNode = nodesById.get(lastUp.node_id);
    const idus = Array.isArray(lastUpNode?.data?.siteIdus)
      ? lastUpNode.data.siteIdus
      : [];
    const targetPeer = String(firstDown?.site_id || "").trim().toUpperCase();

    const exactDownlink = idus.find(
      (idu) =>
        idu.direction === "downlink" &&
        String(idu.peerSite || "").trim().toUpperCase() === targetPeer &&
        String(idu.ip || "").trim()
    );
    const chosen =
      exactDownlink ||
      idus.find((idu) => idu.direction === "downlink" && String(idu.ip || "").trim()) ||
      null;

    if (chosen) {
      const chosenIsAlu =
        String(chosen.vendorKey || "").trim().toUpperCase() === "ALU" ||
        String(chosen.vendor || "").trim().toUpperCase().includes("ALU");
      return {
        siteId: lastUp.site_id,
        peerSite: firstDown?.site_id || "",
        ip: chosen.ip,
        port: chosen.port || "",
        vendor: chosen.vendor || "",
        isAlu: chosenIsAlu,
        loginUrl:
          chosen.loginUrl ||
          resolveLoginUrlForIp({ protocol: chosen.protocol }, chosen.ip),
        isDownlinkMatch: Boolean(exactDownlink),
      };
    }

    const fallbackIp = String(lastUp.ip || "").trim();
    if (!fallbackIp) return null;
    const fallbackIsAlu =
      String(lastUpNode?.data?.vendorKey || "").trim().toUpperCase() === "ALU" ||
      String(lastUpNode?.data?.vendor || "").trim().toUpperCase().includes("ALU");

    return {
      siteId: lastUp.site_id,
      peerSite: firstDown?.site_id || "",
      ip: fallbackIp,
      port: "",
      vendor: lastUpNode?.data?.vendor || "",
      isAlu: fallbackIsAlu,
      loginUrl: resolveLoginUrlForIp(lastUpNode?.data, fallbackIp),
      isDownlinkMatch: false,
    };
  }, [traceSummary, nodesById]);

  const openDirectLogin = useCallback((url) => {
    if (!url) return;
    window.open(url, "_blank", "noopener,noreferrer");
  }, []);

  const handleLogin = useCallback(
    (nodeOrData) => {
      const raw = nodeOrData?.data ? nodeOrData.data : nodeOrData;
      const siteIdus = Array.isArray(raw?.siteIdus) ? raw.siteIdus : [];
      const uniqueIps = [
        ...new Set(
          siteIdus.map((item) => String(item?.ip || "").trim()).filter(Boolean)
        ),
      ];

      if (uniqueIps.length > 1) {
        const currentSiteKey = String(raw?.siteId || raw?.label || "")
          .trim()
          .toUpperCase();
        const breakParentKey = String(
          traceSummary?.summary_status === "break_detected"
            ? traceSummary?.last_reachable?.site_id || ""
            : ""
        )
          .trim()
          .toUpperCase();

        setIduPickerState({
          open: true,
          siteId: raw?.siteId || raw?.label || "",
          idus: siteIdus,
          breakTargetSiteId:
            currentSiteKey && currentSiteKey === breakParentKey
              ? traceSummary?.first_unreachable?.site_id || ""
              : "",
        });
        return;
      }

      const isAluSingle =
        String(raw?.vendorKey || "").trim().toUpperCase() === "ALU" ||
        String(raw?.vendor || "").trim().toUpperCase().includes("ALU");
      if (isAluSingle) return;

      if (siteIdus.length > 0) {
        const single = siteIdus[0];
        const singleIsAlu =
          String(single?.vendorKey || "").trim().toUpperCase() === "ALU" ||
          String(single?.vendor || "").trim().toUpperCase().includes("ALU");
        if (singleIsAlu) return;
        const singleUrl =
          single.loginUrl ||
          resolveLoginUrlForIp({ protocol: single.protocol }, single.ip);
        if (singleUrl) {
          openDirectLogin(singleUrl);
          return;
        }
      }

      openDirectLogin(resolveLoginUrl(raw));
    },
    [traceSummary, openDirectLogin]
  );

  const handleView = useCallback(
    async (nodeOrData) => {
      const raw = nodeOrData?.data ? nodeOrData.data : nodeOrData;
      const linkId = raw?.linkId;
      if (!linkId) return;

      try {
        const detail = await queryClient.fetchQuery({
          queryKey: linkLevelQueryKeys.view(linkId),
          queryFn: () => getLinkLevelView(linkId),
        });
        setViewData(detail);
      } catch (error) {
        console.error("Failed to load view detail", error);
      }
    },
    [queryClient, setViewData]
  );

  const nodes = useMemo(() => {
    return flow.nodes.map((node) => {
      const traceInfo = traceStateByNodeId[node.id];
      return {
        ...node,
        selected: node.id === selectedNodeId,
        data: {
          ...node.data,
          viewMode,
          isSelected: node.id === selectedNodeId,
          isPathHighlighted: highlightedNodeIds.has(node.id),
          traceStatus: traceInfo?.status || null,
          traceAvgMs: traceInfo?.avgMs ?? null,
          traceLabel: traceInfo?.statusLabel || null,
          onPing: handlePing,
          onTracePath: handleTracePath,
          onLogin: handleLogin,
          onView: handleView,
        },
      };
    });
  }, [
    flow.nodes,
    selectedNodeId,
    highlightedNodeIds,
    traceStateByNodeId,
    viewMode,
    handlePing,
    handleTracePath,
    handleLogin,
    handleView,
  ]);

  const edges = useMemo(() => {
    const showRslLabel = viewMode === "rsl";
    return flow.edges.map((edge) => ({
      ...edge,
      selected: highlightedEdgeIds.has(edge.id),
      data: {
        ...edge.data,
        showRslLabel,
        isPathHighlighted: highlightedEdgeIds.has(edge.id),
      },
    }));
  }, [flow.edges, highlightedEdgeIds, viewMode]);

  const centerTopologyInView = useCallback(
    (duration = 0) => {
      const instance = flowRef.current;
      if (!instance || flow.nodes.length === 0) return false;

      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;

      flow.nodes.forEach((node) => {
        const nodeX = node.position.x + 70;
        const nodeY = node.position.y + 18;
        minX = Math.min(minX, nodeX);
        maxX = Math.max(maxX, nodeX);
        minY = Math.min(minY, nodeY);
        maxY = Math.max(maxY, nodeY);
      });

      if (!Number.isFinite(minX) || !Number.isFinite(minY)) return false;

      suppressViewportPersistRef.current = true;
      instance.setCenter((minX + maxX) / 2, (minY + maxY) / 2, {
        zoom: 0.78,
        duration,
      });
      scheduleViewportSnapshot(duration + 40);
      return true;
    },
    [flow.nodes, scheduleViewportSnapshot]
  );

  const centerNodeInView = useCallback(
    (nodeId, duration = 0) => {
      const instance = flowRef.current;
      const node = nodesById.get(nodeId);
      if (!instance || !node) return false;

      suppressViewportPersistRef.current = true;
      instance.setCenter(node.position.x + 70, node.position.y + 18, {
        zoom: 0.95,
        duration,
      });
      scheduleViewportSnapshot(duration + 40);
      return true;
    },
    [nodesById, scheduleViewportSnapshot]
  );

  useEffect(() => {
    if (
      !flowReady ||
      loading ||
      !flowRef.current ||
      nodes.length === 0 ||
      didRestoreRef.current
    ) {
      return;
    }

    if (restoreTimerRef.current) window.clearTimeout(restoreTimerRef.current);

    suppressViewportPersistRef.current = true;
    restoreTimerRef.current = window.setTimeout(() => {
      const savedViewport = restoredViewportRef.current;
      const restoreNodeId = focusedNodeId || selectedNodeId;
      const shouldRestoreFocusedNode =
        Boolean(restoreNodeId) && nodesById.has(restoreNodeId);

      if (shouldRestoreFocusedNode && centerNodeInView(restoreNodeId, 0)) {
        // Restored last focused node
      } else if (
        savedViewport &&
        Number.isFinite(savedViewport.x) &&
        Number.isFinite(savedViewport.y) &&
        Number.isFinite(savedViewport.zoom)
      ) {
        flowRef.current?.setViewport(savedViewport, { duration: 0 });
        scheduleViewportSnapshot(40);
      } else {
        centerTopologyInView(0);
      }

      restoreTimerRef.current = null;
    }, 0);

    didRestoreRef.current = true;
  }, [
    flowReady,
    loading,
    nodes.length,
    focusedNodeId,
    selectedNodeId,
    nodesById,
    centerTopologyInView,
    centerNodeInView,
    scheduleViewportSnapshot,
  ]);

  const findAndFocusSite = useCallback(
    (rawQuery, { shouldAutoTrace = autoTraceOnSearch } = {}) => {
      const query = String(rawQuery || "").trim().toLowerCase();
      setFindError("");
      if (!query) return;

      const exactNodeMatch = searchableNodes.find(
        ({ siteId, popSite, linkId, ips }) =>
          siteId === query ||
          popSite === query ||
          linkId === query ||
          ips.some((ip) => ip === query)
      );
      const exactEdgeMatch = searchableEdges.find(({ linkId }) => linkId === query);

      const partialNodeMatch =
        exactNodeMatch ||
        searchableNodes.find(
          ({ siteId, popSite, linkId, ips }) =>
            siteId.includes(query) ||
            popSite.includes(query) ||
            linkId.includes(query) ||
            ips.some((ip) => ip.includes(query))
        );
      const partialEdgeMatch =
        exactEdgeMatch ||
        searchableEdges.find(({ linkId }) => linkId.includes(query));

      const foundNode =
        partialNodeMatch?.node ||
        (partialEdgeMatch?.focusNodeId
          ? nodesById.get(partialEdgeMatch.focusNodeId)
          : null);

      const rawCleanedSite = String(rawQuery || "").trim().toUpperCase();

      if (!foundNode) {
        if (rawCleanedSite.length >= 2) setIssueSiteId(rawCleanedSite);
        setFindError(
          "Site ID or link connection not found on current topology. You can still check the Site Issues tab."
        );
        return;
      }

      const resolvedSiteId = String(
        foundNode.data?.siteId || foundNode.data?.label || rawCleanedSite
      )
        .trim()
        .toUpperCase();
      if (resolvedSiteId.length >= 2) setIssueSiteId(resolvedSiteId);

      focusNode(foundNode.id);
      centerNodeInView(foundNode.id, 180);

      if (shouldAutoTrace) {
        handleTracePath(foundNode);
      }
    },
    [
      searchableNodes,
      searchableEdges,
      nodesById,
      focusNode,
      centerNodeInView,
      autoTraceOnSearch,
      handleTracePath,
    ]
  );

  const focusNodeBySearch = useCallback(async () => {
    if (!searchInput.trim()) return;
    setSearching(true);
    try {
      findAndFocusSite(searchInput);
    } finally {
      setSearching(false);
    }
  }, [searchInput, findAndFocusSite]);

  useEffect(() => {
    const urlSite = String(searchParams.get("site") || "").trim();
    const shouldTrace = searchParams.get("trace") !== "0";
    if (!urlSite || loading || !flowReady || flow.nodes.length === 0) return;

    const urlKey = `${urlSite.toUpperCase()}|${shouldTrace ? "1" : "0"}`;
    if (handledUrlSiteRef.current === urlKey) return;
    handledUrlSiteRef.current = urlKey;

    const upperSite = urlSite.toUpperCase();
    setSearchInput(upperSite);
    findAndFocusSite(upperSite, { shouldAutoTrace: shouldTrace });

    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete("site");
    nextParams.delete("trace");
    setSearchParams(nextParams, { replace: true });
  }, [
    searchParams,
    setSearchParams,
    loading,
    flowReady,
    flow.nodes.length,
    setSearchInput,
    findAndFocusSite,
  ]);

  const handleSearchSubmit = useCallback(
    (e) => {
      e.preventDefault();
      focusNodeBySearch();
    },
    [focusNodeBySearch]
  );

  const handleClear = useCallback(() => {
    setFindError("");
    setSearchInput("");
    setIssueSiteId("");
  }, [setSearchInput]);

  const handleNodeClick = useCallback(
    (event, node) => {
      closeMenu();
      setFindError("");
      const clickedSiteId = String(node?.data?.siteId || node?.data?.label || "")
        .trim()
        .toUpperCase();
      if (clickedSiteId.length >= 2) setIssueSiteId(clickedSiteId);
      focusNode(node.id);
      centerNodeInView(node.id, 160);
    },
    [closeMenu, focusNode, centerNodeInView]
  );

  const handleNodeDoubleClick = useCallback(
    (event, node) => {
      handleLogin(node);
    },
    [handleLogin]
  );

  const handleNodeContextMenu = useCallback(
    (event, node) => {
      event.preventDefault();
      openMenu(event.clientX, event.clientY, node);
    },
    [openMenu]
  );

  const handleOpenIpInfo = useCallback(
    async (node) => {
      setIpInfoModalOpen(true);
      setIpInfoLoading(true);
      setIpInfoError("");
      setIpInfoData(null);

      try {
        const linkId = node?.data?.linkId;
        if (!linkId) throw new Error("This node does not have link detail.");
        const detail = await queryClient.fetchQuery({
          queryKey: linkLevelQueryKeys.view(linkId),
          queryFn: () => getLinkLevelView(linkId),
        });
        setIpInfoData(detail);
      } catch (error) {
        setIpInfoError(
          error?.response?.data?.detail ||
            error?.message ||
            "Failed to load NE/FE IP information."
        );
      } finally {
        setIpInfoLoading(false);
      }
    },
    [queryClient]
  );

  const handleViewportChange = useCallback(
    (viewport) => {
      if (suppressViewportPersistRef.current) return;
      restoredViewportRef.current = viewport;
      setViewport(viewport);
    },
    [setViewport]
  );

  const handleClearPingHistory = useCallback(async () => {
    try {
      await clearPingTraceHistory();
      refetchPingHistory();
    } catch (err) {
      console.error("Failed to clear ping history:", err);
    }
  }, [refetchPingHistory]);

  const activeProtectionImpact = useMemo(() => {
    if (traceSummary?.protection_impact?.is_on_protection) {
      return traceSummary.protection_impact;
    }
    if (siteIssueResult?.protection_impact?.is_on_protection) {
      return siteIssueResult.protection_impact;
    }
    return null;
  }, [traceSummary, siteIssueResult]);

  const protectionQuerySite = useMemo(() => {
    return (
      traceSummary?.first_unreachable?.site_id ||
      activeProtectionImpact?.matched_sites?.[0] ||
      issueSiteId ||
      traceTargetLabel ||
      ""
    );
  }, [traceSummary, activeProtectionImpact, issueSiteId, traceTargetLabel]);

  return (
    <div className="flex h-[calc(100vh-76px)] w-full flex-col overflow-hidden bg-slate-50 dark:bg-slate-950">
      <LinkLevelTopBar
        searchInput={searchInput}
        setSearchInput={(value) => {
          setSearchInput(value);
          if (findError) setFindError("");
        }}
        handleSearchSubmit={handleSearchSubmit}
        handleClear={handleClear}
        findError={findError}
        searching={searching}
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        issueSiteId={issueSiteId}
        issueLoading={siteIssueLoading}
        issueVerdict={siteIssueResult?.verdict || ""}
        issueCount={totalIssueCount}
        protectionImpact={activeProtectionImpact}
        protectionQuerySite={protectionQuerySite}
        basePath={basePath}
        autoTraceOnSearch={autoTraceOnSearch}
        onToggleAutoTrace={() => setAutoTraceOnSearch((prev) => !prev)}
        viewMode={viewMode}
        onChangeViewMode={setViewMode}
        showLegendCard={showLegendCard}
        onToggleLegend={() => setShowLegendCard((prev) => !prev)}
        showHistoryDrawer={showHistoryDrawer}
        onToggleHistory={() => {
          setShowHistoryDrawer((prev) => {
            const next = !prev;
            if (next) refetchPingHistory();
            return next;
          });
        }}
        flappingCount={pingHistoryData?.flapping_targets?.length || 0}
      />

      {activeTab === "issues" && (
        <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-950">
          <SiteIssueResultsPanel
            siteQuery={issueSiteId}
            result={siteIssueResult || null}
            loading={siteIssueLoading}
            error={siteIssueErrorText}
            dbStatus={trackerDbStatus || null}
            loadingStatus={trackerDbStatusFetching}
            onRefreshStatus={() => refetchTrackerDbStatus()}
            onBackToTopology={() => setActiveTab("topology")}
            basePath={basePath}
            isAdmin={isAdmin}
          />
        </div>
      )}

      <div
        className={
          activeTab === "topology"
            ? "relative min-h-0 flex-1 w-full"
            : "hidden"
        }
      >
        <PingTraceHistoryDrawer
          open={showHistoryDrawer}
          items={pingHistoryData?.items || []}
          flappingTargets={pingHistoryData?.flapping_targets || []}
          loading={pingHistoryFetching}
          isAdmin={isAdmin}
          onClose={() => setShowHistoryDrawer(false)}
          onRefresh={() => refetchPingHistory()}
          onClearHistory={handleClearPingHistory}
          onSelectSite={(siteLabel) => {
            const cleaned = String(siteLabel || "").split("→")[0].trim();
            if (!cleaned) return;
            setSearchInput(cleaned);
            findAndFocusSite(cleaned, { shouldAutoTrace: false });
          }}
        />

        <TracePathResultCard
          loading={traceLoading}
          error={traceError}
          summary={traceSummary}
          targetLabel={traceTargetLabel}
          breakDownlinkInfo={activeBreakDownlinkInfo}
          basePath={basePath}
          onLoginBreakDownlink={(info) => openDirectLogin(info?.loginUrl)}
          onPingBreakDownlink={(info) => {
            handlePing({
              pingIp: info?.ip || "",
              relatedSite: info?.siteId
                ? `${info.siteId}${info.peerSite ? ` → ${info.peerSite}` : ""}`
                : "",
            });
          }}
          onSelectHop={(nodeId) => {
            const realNodeId = String(nodeId || "").split("::")[0];
            focusNode(realNodeId);
            centerNodeInView(realNodeId, 180);
          }}
          onRetrace={() => {
            if (traceTargetNodeId && nodesById.has(traceTargetNodeId)) {
              handleTracePath(nodesById.get(traceTargetNodeId), {
                forceRefresh: true,
              });
            }
          }}
          onClear={handleClearTrace}
        />

        {showLegendCard && (
          <LinkLevelLegend onHide={() => setShowLegendCard(false)} />
        )}

        {loading ? (
          <div className="h-full w-full" />
        ) : (
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            {...(initialViewport ? { defaultViewport: initialViewport } : {})}
            onlyRenderVisibleElements
            defaultEdgeOptions={{
              type: "linkLevelEdge",
              zIndex: 1,
            }}
            onInit={(instance) => {
              flowRef.current = instance;
              setFlowReady(true);
            }}
            onMoveEnd={(_, viewport) => handleViewportChange(viewport)}
            onNodeClick={handleNodeClick}
            onNodeDoubleClick={handleNodeDoubleClick}
            onNodeContextMenu={handleNodeContextMenu}
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable
            elevateEdgesOnSelect
            selectNodesOnDrag={false}
            panOnDrag
            panOnScroll
            selectionOnDrag={false}
            minZoom={0.2}
            maxZoom={1.5}
            proOptions={{ hideAttribution: true }}
          >
            <Controls />
          </ReactFlow>
        )}

        <CenterLoadingOverlay show={loading} text="Loading topology..." />

        {menu.visible && (
          <LinkLevelContextMenu
            x={menu.x}
            y={menu.y}
            node={menu.node}
            onView={handleView}
            onPing={handlePing}
            onTracePath={handleTracePath}
            onOpenIpInfo={handleOpenIpInfo}
            onLogin={handleLogin}
            onClose={closeMenu}
          />
        )}

        <LinkLevelIpInfoModal
          open={ipInfoModalOpen}
          loading={ipInfoLoading}
          error={ipInfoError}
          data={ipInfoData}
          onClose={() => {
            setIpInfoModalOpen(false);
            setIpInfoLoading(false);
            setIpInfoError("");
            setIpInfoData(null);
          }}
          onPingNe={() =>
            handlePing({
              pingIp: ipInfoData?.site_name_s1_ip || "",
              relatedSite:
                ipInfoData?.site_name_s1 || ipInfoData?.sitea_id || "",
            })
          }
          onPingFe={() =>
            handlePing({
              pingIp: ipInfoData?.site_name_s2_ip || "",
              relatedSite:
                ipInfoData?.site_name_s2 || ipInfoData?.siteb_id || "",
            })
          }
          onLoginNe={() => {
            const loginUrl = resolveLoginUrlForIp(
              ipInfoData,
              ipInfoData?.site_name_s1_ip
            );
            if (loginUrl) window.open(loginUrl, "_blank", "noopener,noreferrer");
          }}
          onLoginFe={() => {
            const loginUrl = resolveLoginUrlForIp(
              ipInfoData,
              ipInfoData?.site_name_s2_ip
            );
            if (loginUrl) window.open(loginUrl, "_blank", "noopener,noreferrer");
          }}
        />

        <LinkLevelViewModal
          open={!!viewData}
          data={viewData}
          onClose={clearViewData}
        />

        <SiteIduPickerModal
          open={iduPickerState.open}
          siteId={iduPickerState.siteId}
          idus={iduPickerState.idus}
          breakTargetSiteId={iduPickerState.breakTargetSiteId}
          onClose={() =>
            setIduPickerState({
              open: false,
              siteId: "",
              idus: [],
              breakTargetSiteId: "",
            })
          }
          onPingIdu={(idu) =>
            handlePing({
              pingIp: idu?.ip || "",
              relatedSite: `${iduPickerState.siteId} (${
                idu?.direction === "downlink"
                  ? `Downlink → ${idu?.peerSite || ""}`
                  : `Uplink ← ${idu?.peerSite || ""}`
              })`,
            })
          }
          onLoginIdu={(idu) => {
            const url =
              idu?.loginUrl ||
              resolveLoginUrlForIp({ protocol: idu?.protocol }, idu?.ip);
            openDirectLogin(url);
          }}
        />

        <PingResultModal
          open={pingModalOpen}
          ip={pingIp}
          loading={pingLoading}
          result={pingResult}
          error={pingError}
          siteId={pingSiteId}
          onClose={() => {
            setPingModalOpen(false);
            setPingResult(null);
            setPingError("");
            setPingIp("");
            setPingSiteId("");
          }}
        />
      </div>
    </div>
  );
}
