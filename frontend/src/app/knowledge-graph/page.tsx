'use client';

import { useEffect, useState, useRef } from 'react';
import Sidebar from '@/components/Sidebar';
import { Network, Database, Info, RefreshCw, Layers } from 'lucide-react';

interface Node {
  id: string;
  label: string;
  type: string;
  description?: string;
  x?: number;
  y?: number;
}

interface Edge {
  source: string;
  target: string;
  label: string;
  confidence: number;
}

export default function KnowledgeGraph() {
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const canvasRef = useRef<SVGSVGElement>(null);

  const fetchGraphData = async () => {
    try {
      const token = localStorage.getItem('sih_rag_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
      const res = await fetch(`${apiUrl}/api/v1/admin/graph`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        initializeSimulation(data.nodes, data.edges);
      }
    } catch (err) {
      console.error('Failed to load graph nodes:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchGraphData();
  }, []);

  // Simple client-side Force-Directed layout engine
  const initializeSimulation = (rawNodes: Node[], rawEdges: Edge[]) => {
    // 1. Assign random initial coordinates around center
    const width = 600;
    const height = 450;
    
    const initializedNodes = rawNodes.map((n) => ({
      ...n,
      x: width / 2 + (Math.random() - 0.5) * 100,
      y: height / 2 + (Math.random() - 0.5) * 100,
    }));

    setNodes(initializedNodes);
    setEdges(rawEdges);

    // 2. Run simulation steps
    // Run 50 iterations synchronously for fast initial layout, then let it settle
    let simNodes = [...initializedNodes];
    const iterations = 80;
    
    for (let k = 0; k < iterations; k++) {
      // Repulsion force between all node pairs
      for (let i = 0; i < simNodes.length; i++) {
        for (let j = i + 1; j < simNodes.length; j++) {
          const n1 = simNodes[i];
          const n2 = simNodes[j];
          if (!n1.x || !n1.y || !n2.x || !n2.y) continue;
          
          const dx = n2.x - n1.x;
          const dy = n2.y - n1.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          
          if (dist < 180) {
            // Repulsion formula
            const force = (180 - dist) * 0.15;
            const fx = (dx / dist) * force;
            const fy = (dy / dist) * force;
            
            n1.x -= fx;
            n1.y -= fy;
            n2.x += fx;
            n2.y += fy;
          }
        }
      }

      // Attraction force along edges
      rawEdges.forEach((edge) => {
        const sourceNode = simNodes.find((n) => n.id === edge.source);
        const targetNode = simNodes.find((n) => n.id === edge.target);
        if (!sourceNode || !targetNode) return;
        if (!sourceNode.x || !sourceNode.y || !targetNode.x || !targetNode.y) return;

        const dx = targetNode.x - sourceNode.x;
        const dy = targetNode.y - sourceNode.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const desiredDist = 100;
        
        const force = (dist - desiredDist) * 0.05;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;

        sourceNode.x += fx;
        sourceNode.y += fy;
        targetNode.x -= fx;
        targetNode.y -= fy;
      });

      // Gravity force holding nodes towards center
      simNodes.forEach((node) => {
        if (!node.x || !node.y) return;
        const dx = width / 2 - node.x;
        const dy = height / 2 - node.y;
        node.x += dx * 0.02;
        node.y += dy * 0.02;
      });
    }

    setNodes(simNodes);
  };

  const handleRefresh = () => {
    setRefreshing(true);
    fetchGraphData();
  };

  const getNodeColor = (type: string) => {
    switch (type) {
      case 'Person': return '#06b6d4'; // Cyan
      case 'Organization': return '#10b981'; // Emerald
      case 'Location': return '#f59e0b'; // Amber
      case 'Date': return '#8b5cf6'; // Purple
      default: return '#64748b'; // Slate
    }
  };

  // Find connections for details panel
  const getConnectedEdges = (nodeId: string) => {
    return edges.filter(e => e.source === nodeId || e.target === nodeId);
  };

  return (
    <div className="flex h-screen w-screen bg-background overflow-hidden">
      <Sidebar />

      <main className="flex-1 flex flex-col overflow-y-auto p-8 font-mono">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border pb-6 mb-8">
          <div>
            <h1 className="text-2xl font-bold tracking-wider text-gray-100 font-sans">KNOWLEDGE GRAPH VISUALIZER</h1>
            <p className="text-xs text-muted uppercase mt-1">Cross-file entity extractor and relational network</p>
          </div>
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-2 rounded border border-border bg-card px-4 py-2 text-xs text-primary transition hover:bg-border/30 active:scale-[0.98] disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            <span>RE-MAP RELATIONSHIPS</span>
          </button>
        </div>

        {loading ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="flex flex-col items-center gap-3">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent"></div>
              <div className="text-xs text-primary font-semibold">SIMULATING PHYSICS FORCES...</div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 flex-1">
            {/* SVG Interactive Canvas */}
            <div className="lg:col-span-3 border border-border bg-card rounded relative overflow-hidden flex items-center justify-center p-4">
              {nodes.length === 0 ? (
                <div className="text-xs text-muted uppercase text-center py-12">
                  No entities extracted yet. Upload files to generate graph.
                </div>
              ) : (
                <svg
                  ref={canvasRef}
                  width="100%"
                  height="450"
                  viewBox="0 0 600 450"
                  className="bg-background/40 select-none"
                >
                  <defs>
                    <marker
                      id="arrow"
                      viewBox="0 0 10 10"
                      refX="16"
                      refY="5"
                      markerWidth="6"
                      markerHeight="6"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 0 L 10 5 L 0 10 z" fill="#1e293b" />
                    </marker>
                  </defs>

                  {/* Draw Edges */}
                  {edges.map((edge, idx) => {
                    const source = nodes.find((n) => n.id === edge.source);
                    const target = nodes.find((n) => n.id === edge.target);
                    if (!source || !target || !source.x || !source.y || !target.x || !target.y) return null;

                    return (
                      <g key={`edge-${idx}`} className="opacity-40 hover:opacity-100 transition-opacity">
                        <line
                          x1={source.x}
                          y1={source.y}
                          x2={target.x}
                          y2={target.y}
                          stroke="#1e293b"
                          strokeWidth="1.5"
                          markerEnd="url(#arrow)"
                        />
                        {/* Edge Label */}
                        <text
                          x={(source.x + target.x) / 2}
                          y={(source.y + target.y) / 2 - 5}
                          fill="#64748b"
                          fontSize="7"
                          textAnchor="middle"
                        >
                          {edge.label}
                        </text>
                      </g>
                    );
                  })}

                  {/* Draw Nodes */}
                  {nodes.map((node) => {
                    if (!node.x || !node.y) return null;
                    const isSelected = selectedNode?.id === node.id;

                    return (
                      <g
                        key={node.id}
                        className="cursor-pointer"
                        onClick={() => setSelectedNode(node)}
                      >
                        {/* Node circle outline wrapper for selections */}
                        {isSelected && (
                          <circle
                            r="11"
                            cx={node.x}
                            cy={node.y}
                            fill="transparent"
                            stroke={getNodeColor(node.type)}
                            strokeWidth="2"
                            className="animate-ping opacity-60"
                          />
                        )}
                        {/* Inner Node Circle */}
                        <circle
                          r="7"
                          cx={node.x}
                          cy={node.y}
                          fill={getNodeColor(node.type)}
                          className="transition hover:scale-125 duration-100"
                        />
                        {/* Node Text Label */}
                        <text
                          x={node.x}
                          y={node.y - 12}
                          fill={isSelected ? '#fff' : '#cbd5e1'}
                          fontSize="8"
                          fontWeight={isSelected ? 'bold' : 'normal'}
                          textAnchor="middle"
                          className="pointer-events-none drop-shadow"
                        >
                          {node.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              )}
            </div>

            {/* Entity Side Panel */}
            <div className="border border-border bg-card rounded p-6 flex flex-col">
              <h2 className="text-sm font-semibold tracking-wider text-gray-200 mb-6 uppercase flex items-center gap-2">
                <Info className="h-4 w-4 text-primary" />
                Entity Properties
              </h2>

              {!selectedNode ? (
                <div className="flex-1 flex items-center justify-center text-center text-muted uppercase text-[10px] leading-relaxed">
                  Click on an entity node in the canvas to preview database associations.
                </div>
              ) : (
                <div className="space-y-6 flex-1 text-xs">
                  <div>
                    <label className="block text-[10px] text-muted uppercase tracking-wider mb-1">Entity Label</label>
                    <div className="text-sm font-bold text-gray-200">{selectedNode.label}</div>
                  </div>

                  <div>
                    <label className="block text-[10px] text-muted uppercase tracking-wider mb-1">Entity Type</label>
                    <span 
                      className="inline-flex px-2 py-0.5 rounded text-[10px] font-bold text-background uppercase"
                      style={{ backgroundColor: getNodeColor(selectedNode.type) }}
                    >
                      {selectedNode.type}
                    </span>
                  </div>

                  <div>
                    <label className="block text-[10px] text-muted uppercase tracking-wider mb-1">Metadata Description</label>
                    <p className="text-gray-400 leading-relaxed bg-background/50 border border-border p-2.5 rounded">
                      {selectedNode.description || 'No description found.'}
                    </p>
                  </div>

                  <div>
                    <label className="block text-[10px] text-muted uppercase tracking-wider mb-2">Mapped Relations ({getConnectedEdges(selectedNode.id).length})</label>
                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {getConnectedEdges(selectedNode.id).map((edge, idx) => {
                        const isSource = edge.source === selectedNode.id;
                        const partnerId = isSource ? edge.target : edge.source;
                        const partnerNode = nodes.find(n => n.id === partnerId);
                        
                        if (!partnerNode) return null;

                        return (
                          <div key={idx} className="flex items-center justify-between border-b border-border/50 pb-1.5 text-[11px] text-gray-300">
                            <div>
                              <span className="text-muted font-semibold">{isSource ? 'Connected to' : 'Linked by'} </span>
                              <span className="font-bold">{partnerNode.label}</span>
                            </div>
                            <span className="text-[10px] font-bold text-primary">{edge.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
