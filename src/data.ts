export interface RoadmapItem {
  id: string;
  week: string;
  actionItem: string;
  deliverable: string;
  advisorRemark: string;
  category: 'Setup' | 'Deployment' | 'Integration' | 'Analysis' | 'Documentation' | 'Defense';
}

export interface RiskStrategy {
  scenario: string;
  fallback: string;
  pivot: string;
}

export const ROADMAP_DATA: RoadmapItem[] = [
  {
    id: "w1",
    week: "1",
    actionItem: "System Architecting: Docker networking, IP/Service mapping, CPU isolation (P/E-cores), Low-latency kernel install, and CPU pinning.",
    deliverable: "Project Charter & Architecture Design",
    advisorRemark: "Validates hardware readiness (low-latency focus) before deployment.",
    category: "Setup"
  },
  {
    id: "w2",
    week: "2",
    actionItem: "Core Deployment: Deploy Open5GS in Docker; verify internal connectivity.",
    deliverable: "Environment Readiness Report",
    advisorRemark: "Confirms 5G Core functionality.",
    category: "Deployment"
  },
  {
    id: "w3-4",
    week: "3-4",
    actionItem: "Baseline Setup: Deploy monolithic gNB (srsRAN) via ZMQ simulation; attach UE; set up Prometheus/Grafana KPIs.",
    deliverable: "Baseline KPI Report",
    advisorRemark: "Establishes 'scientific control' for later comparison.",
    category: "Setup"
  },
  {
    id: "w5",
    week: "5",
    actionItem: "Disaggregation (CU/DU): Deconstruct gNB; containerize CU/DU separately; validate F1 interface (F1AP).",
    deliverable: "Disaggregation Report (I)",
    advisorRemark: "Proves implementation of the O-RAN functional split.",
    category: "Integration"
  },
  {
    id: "w6",
    week: "6",
    actionItem: "Fronthaul Integration: Deploy RU container; establish Open Fronthaul (ZMQ); validate end-to-end data session.",
    deliverable: "Disaggregation Report (II)",
    advisorRemark: "Demonstrates a complete Open RAN pipeline.",
    category: "Integration"
  },
  {
    id: "w7",
    week: "7",
    actionItem: "RIC & Programmability: Deploy Near-RT RIC (FlexRIC/OSC); establish E2 interface; run telemetry xApp.",
    deliverable: "Network Programmability Report",
    advisorRemark: "Highlights the 'Intelligence' aspect (key thesis contribution).",
    category: "Integration"
  },
  {
    id: "w8-9",
    week: "8-9",
    actionItem: "Hardware Transition: Replace ZMQ with physical USRP; configure Docker USB/Network passthrough for OTA.",
    deliverable: "Hardware Integration Report",
    advisorRemark: "Moves the project from simulation to real RF experimentation.",
    category: "Deployment"
  },
  {
    id: "w10",
    week: "10",
    actionItem: "Analysis: Re-run KPI tests on the O-RAN setup; collect and compare data against Week 3 baseline.",
    deliverable: "Comparative Performance Analysis",
    advisorRemark: "Forms the core of the Results & Discussion chapter.",
    category: "Analysis"
  },
  {
    id: "w11-12-dev",
    week: "11-12",
    actionItem: "Refining & DevOps: Refactor scripts; create docker-compose.yml (1-click deploy); write README.",
    deliverable: "User Manual & GitHub Repo",
    advisorRemark: "Ensures reproducibility and academic legacy.",
    category: "Documentation"
  },
  {
    id: "w11-12-writing",
    week: "11-12",
    actionItem: "Writing Phase: Buffer for delays; compile all reports into Thesis Draft v1.0.",
    deliverable: "Thesis Draft v1.0",
    advisorRemark: "Enables early feedback and risk-free corrections.",
    category: "Documentation"
  },
  {
    id: "final-refine",
    week: "Final",
    actionItem: "Refinement: Address advisor feedback; refine figures, charts, formatting, and citations.",
    deliverable: "Final Thesis Document",
    advisorRemark: "Confirms academic readiness for the committee.",
    category: "Documentation"
  },
  {
    id: "final-defense",
    week: "Final",
    actionItem: "Defense: Prepare slides; set up PC/USRP for live demo; rehearse and deliver.",
    deliverable: "Slide Deck & Successful Defense",
    advisorRemark: "Final evaluation and demonstration of mastery.",
    category: "Defense"
  }
];

export const RISK_DATA: RiskStrategy[] = [
  {
    scenario: "USRP or USB passthrough fails (Week 7)",
    fallback: "Revert to ZMQ RF and use Linux tc (Traffic Control) to inject artificial latency/jitter.",
    pivot: "Evaluating O-RAN Resilience Under Adverse Network Conditions"
  },
  {
    scenario: "RIC / E2 fails to compile (Week 6)",
    fallback: "Shift focus to the O1 interface and Prometheus-based observability.",
    pivot: "Advanced Telemetry and Observability in Disaggregated RAN"
  },
  {
    scenario: "Hardware access fully lost (Any Week)",
    fallback: "Transition to a 100% Cloud-Native simulation using Docker networking and cgroup constraints.",
    pivot: "Cloud-Native 5G Performance in Constrained Compute Environments"
  }
];
