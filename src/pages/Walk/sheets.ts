export type LayoutId =
  | "ledger"
  | "runsheet"
  | "blueprint"
  | "report"
  | "runbook"
  | "api"
  | "proof"
  | "manifesto"
  | "flyer"
  | "zine";

export interface Sheet {
  id: string;
  layout: LayoutId;
  /** Small label above the title. */
  kicker: string;
  title: string;
  /** One line under the title. */
  context: string;
  /** Size on the ground, in metres. */
  w: number;
  h: number;
  format: string;
  paper: string;
  ink: string;
  accent: string;
  /** Colour used for this sheet in the page furniture. */
  swatch: string;
  rough: number;
  fold?: boolean;
  /** Number of copies when the sheet is a scattered pile. */
  pile?: number;
  /** The story shown when the sheet is picked up. */
  text: string;
  facts: ReadonlyArray<readonly [string, string]>;
  /** What is printed on the sheet itself. */
  poster: {
    head: string;
    sub: string;
    rows: ReadonlyArray<readonly [string, string]>;
    foot: string;
  };
}

const A3 = { w: 0.297, h: 0.42, format: "A3" } as const;
const A2 = { w: 0.42, h: 0.594, format: "A2" } as const;
const B2 = { w: 0.5, h: 0.7, format: "50 × 70 cm" } as const;
const A5 = { w: 0.148, h: 0.21, format: "A5" } as const;

/**
 * Every claim here comes from the achievements profile. No job titles, dates
 * or partner names: those wait on confirmation.
 */
export const SHEETS: ReadonlyArray<Sheet> = [
  {
    id: "track-record",
    layout: "ledger",
    kicker: "Track record",
    title: "The numbers so far",
    context: "Digital Claims engineering at a UK motor and home insurer",
    ...A3,
    paper: "#efe6d2",
    ink: "#1c1a17",
    accent: "#c2371f",
    swatch: "#e9c9a0",
    rough: 0.9,
    text: "I look after the Digital Claims engineering estate: about 21 services across React front ends, Node and NestJS BFFs, Java and Spring Boot services, and AWS serverless and Kubernetes infrastructure. They handle customers' online claims, the Claims Dashboard and the platform claim handlers use to generate documents. Each sheet further along this pavement is one piece of that work.",
    facts: [
      ["Pull requests", "1,200+"],
      ["Repositories", "100+"],
      ["Delivered items", "870+"],
      ["Technical documents", "250+"],
    ],
    poster: {
      head: "Track record",
      sub: "The numbers so far",
      rows: [
        ["1,200+", "pull requests"],
        ["100+", "repositories"],
        ["870+", "delivered items"],
        ["1,600+", "backlog items shaped"],
        ["250+", "technical documents"],
      ],
      foot: "Digital Claims engineering",
    },
  },
  {
    id: "motor-claims-go-live",
    layout: "runsheet",
    kicker: "Delivery",
    title: "Motor Claims go-live",
    context:
      "A rebuilt claims journey with Save & Edit, released without touching real customers",
    ...B2,
    paper: "#f0bf2c",
    ink: "#151412",
    accent: "#151412",
    swatch: "#f0bf2c",
    rough: 0.82,
    text: "Led the controlled go-live of the rebuilt Motor Claims journey with Save & Edit. Coordinated a five-service release across React, Node and Java. Designed customer-number routing so the new journey ran alongside the legacy one: an allow-listed group first, then phased exposure during hypercare. Wrote the implementation, rollback and post-go-live coverage strategy. The result was a go-live with no impact on real customers, and a rollout pattern that was reused.",
    facts: [
      ["Released together", "5 services"],
      ["Stack", "React · Node · Java"],
      ["Rollout", "Allow-list, then phased"],
      ["Customer impact", "None"],
    ],
    poster: {
      head: "Go-live",
      sub: "Motor Claims · Save & Edit",
      rows: [
        ["01", "Allow-listed group"],
        ["02", "Phased exposure"],
        ["03", "Hypercare"],
        ["04", "Rollback plan ready"],
      ],
      foot: "5 services, one release",
    },
  },
  {
    id: "claims-dashboard",
    layout: "blueprint",
    kicker: "Architecture",
    title: "Claims Dashboard micro-front-end",
    context: "From an iframe to Vite Module Federation on React 19",
    ...A2,
    paper: "#1d4c9c",
    ink: "#eaf1ff",
    accent: "#ffd24a",
    swatch: "#5b8fe6",
    rough: 0.78,
    text: "Moved the Claims Dashboard from an iframe to a Vite Module Federation micro-front-end on React 19 and Router v7, inside the self-serve customer portal. Wrote the dependency contract (singleton versus shared) and took it through sign-off at the Front-End Guild. Carried it through security hardening, regression and non-functional testing, and staged releases to mobile and web.",
    facts: [
      ["From", "iframe"],
      ["To", "Vite Module Federation"],
      ["Runtime", "React 19 · Router v7"],
      ["Contract", "Singleton vs shared"],
    ],
    poster: {
      head: "Claims Dashboard",
      sub: "Module Federation micro-front-end",
      rows: [
        ["1", "iframe replaced by a federated remote"],
        ["2", "Dependency contract: singleton vs shared"],
        ["3", "Hardened, regression and NFR tested"],
        ["4", "Staged releases to mobile and web"],
      ],
      foot: "Self-serve portal",
    },
  },
  {
    id: "security",
    layout: "report",
    kicker: "Security",
    title: "Security as part of delivery",
    context: "Remediation built into normal work across the claims estate",
    ...A3,
    paper: "#17191c",
    ink: "#f1ece2",
    accent: "#e2442f",
    swatch: "#e2442f",
    rough: 0.7,
    text: "Closed penetration-test findings across the claims estate and turned each fix into a reusable control. Wrote a NestJS log-obfuscation library and rolled it out to every BFF. Replaced shared back-end credentials with credentials for each app. Ran quarterly vulnerability programmes, including the Node 22 upgrade, and moved patching from manual effort to automated Dependabot and OpenRewrite workflows across the front-end repositories.",
    facts: [
      ["Scope", "The whole claims estate"],
      ["Library", "NestJS log obfuscation"],
      ["Credentials", "One set per app"],
      ["Patching", "Automated"],
    ],
    poster: {
      head: "Security remediation",
      sub: "as part of normal delivery",
      rows: [
        ["01", "Pen-test findings closed"],
        ["02", "Log obfuscation in every BFF"],
        ["03", "Credentials for each app"],
        ["04", "Automated patching"],
      ],
      foot: "Claims estate",
    },
  },
  {
    id: "resilience",
    layout: "runbook",
    kicker: "Operations",
    title: "Ready around the clock",
    context: "Digital Claims on an Important Business Service footing",
    ...A2,
    paper: "#e8ecea",
    ink: "#14201a",
    accent: "#0f8a5f",
    swatch: "#35c08e",
    rough: 0.88,
    text: "Led the operational-resilience validation for Digital Claims: service ownership, cataloguing in Backstage, support requirements agreed with the business, and a 24×7 support rota with a training plan. Designed and ran Kubernetes chaos-style resilience tests on the claims stack, terminating pods and nodes. Built synthetic canaries for every brand, plus Prometheus, Grafana, Loki and Dynatrace observability. Wrote 20+ service overviews and the alert, incident and observability playbooks.",
    facts: [
      ["Support", "24×7 rota"],
      ["Resilience tests", "Pod and node termination"],
      ["Canaries", "Every brand"],
      ["Service overviews", "20+"],
    ],
    poster: {
      head: "24×7",
      sub: "Important Business Service",
      rows: [
        ["Service ownership", "agreed"],
        ["Support rota and training", "in place"],
        ["Chaos-style resilience tests", "run"],
        ["Synthetic canaries, every brand", "live"],
        ["Service overviews and playbooks", "20+"],
      ],
      foot: "Digital Claims · operational resilience",
    },
  },
  {
    id: "bff",
    layout: "api",
    kicker: "Platform",
    title: "The BFF layer, from scratch",
    context: "NestJS APIs behind every Digital Claims front end",
    ...B2,
    paper: "#f3f0e8",
    ink: "#121212",
    accent: "#2b50e0",
    swatch: "#6f8cff",
    rough: 0.86,
    text: "Designed and built the NestJS back-end-for-front-end APIs for the online claims journey, the Claims Dashboard and Document Generation. They handle token-based authentication, policy and customer validation, address and vehicle lookups, fraud device recognition, chat and partner token exchange. Containerised the services with Helm on EKS behind API Gateway and Kong.",
    facts: [
      ["Framework", "NestJS"],
      ["Serves", "Claims journey · Dashboard · Documents"],
      ["Runs on", "Helm on EKS"],
      ["Behind", "API Gateway and Kong"],
    ],
    poster: {
      head: "BFF",
      sub: "Back end for front end",
      rows: [
        ["auth", "token-based authentication"],
        ["validate", "policy and customer"],
        ["lookup", "address and vehicle"],
        ["fraud", "device recognition"],
        ["chat", "customer chat"],
        ["exchange", "partner tokens"],
      ],
      foot: "Helm on EKS · API Gateway · Kong",
    },
  },
  {
    id: "document-generation",
    layout: "proof",
    kicker: "Ownership",
    title: "Document Generation platform",
    context: "The platform claim handlers use to produce documents",
    ...A3,
    paper: "#f5f2ea",
    ink: "#1f1f1f",
    accent: "#d6247a",
    swatch: "#f08fc0",
    rough: 0.9,
    fold: true,
    text: "Took ownership of the Document Generation platform: NestJS, React, Java events and services, Step Functions and Lambdas, and a document viewer. Hardened outbound access, defined the error-topic and event architecture, right-sized the infrastructure and led incident response. Prototyped GenAI message summarisation with a Kafka feedback loop.",
    facts: [
      ["Stack", "NestJS · React · Java"],
      ["Orchestration", "Step Functions and Lambdas"],
      ["Hardened", "Outbound access"],
      ["Prototype", "GenAI summarisation"],
    ],
    poster: {
      head: "Document Generation",
      sub: "Platform ownership",
      rows: [
        ["A", "Outbound access hardened"],
        ["B", "Error-topic and event architecture"],
        ["C", "Infrastructure right-sized"],
        ["D", "Incident response led"],
        ["E", "GenAI summarisation prototype"],
      ],
      foot: "Proof",
    },
  },
  {
    id: "front-end-guild",
    layout: "manifesto",
    kicker: "Community",
    title: "Front-End Guild",
    context: "One shared standard for teams moving to micro-front-ends",
    ...B2,
    paper: "#dd3f2b",
    ink: "#fff3e2",
    accent: "#161413",
    swatch: "#ff6a55",
    rough: 0.8,
    text: "Founded the Front-End Guild and wrote its mission and 2026 roadmap: micro-front-end governance, design tokens, performance budgets and real-user monitoring, secure-by-default scaffolds and an accessibility gate. Shipped a shared MUI theme library and the foundations of a component library. Audited the React estate of 22 apps for Node versions, ownership and risk.",
    facts: [
      ["Roadmap", "Through 2026"],
      ["React apps audited", "22"],
      ["Shipped", "Shared MUI theme library"],
      ["Agreed", "Federation dependency contract"],
    ],
    poster: {
      head: "Front-End Guild",
      sub: "One shared standard",
      rows: [
        ["1", "Micro-front-end governance"],
        ["2", "Design tokens"],
        ["3", "Performance budgets"],
        ["4", "Secure by default"],
        ["5", "Accessibility gate"],
      ],
      foot: "22 React apps audited",
    },
  },
  {
    id: "growing-engineers",
    layout: "flyer",
    kicker: "People",
    title: "Growing engineers",
    context: "Onboarding built to turn developers into engineers",
    ...A5,
    paper: "#f4a3c0",
    ink: "#1b1136",
    accent: "#2a2bd0",
    swatch: "#f4a3c0",
    rough: 0.92,
    pile: 10,
    text: "Onboarded four developers in one month, each with an individual accelerated eight-day upskilling plan covering Playwright and Java automation. Designed the Developer → Engineer programme and ran Blast-Off workshops. Ran knowledge-transfer programmes for joiners, and wrote the role, self-assessment and promotion-readiness guides used for coaching.",
    facts: [
      ["Onboarded", "4 developers in one month"],
      ["Plans", "Individual, 8 days"],
      ["Programme", "Developer → Engineer"],
      ["Workshops", "Blast-Off"],
    ],
    poster: {
      head: "Blast-Off",
      sub: "Developer → Engineer",
      rows: [
        ["4", "developers onboarded in one month"],
        ["8", "day individual upskilling plans"],
      ],
      foot: "Workshops · coaching · knowledge transfer",
    },
  },
  {
    id: "ai-assisted-engineering",
    layout: "zine",
    kicker: "AI",
    title: "AI-assisted engineering",
    context: "Copilot workflows and agentic skills, brought into the team",
    ...A2,
    paper: "#101410",
    ink: "#c8ff4d",
    accent: "#f2f4ec",
    swatch: "#c8ff4d",
    rough: 0.74,
    text: "Brought AI-assisted engineering into the team. Set up GitHub Copilot-assisted test generation from existing test documentation. Contributed skills to the company's agentic-AI marketplace, including an API route generator and an AI front-end standards evaluator. Built a pilot app for an AI-driven development lifecycle, and wrote a competitive-intelligence report on AI in UK insurance claims.",
    facts: [
      ["Tests", "Generated from existing documentation"],
      ["Marketplace skill", "API route generator"],
      ["Marketplace skill", "Front-end standards evaluator"],
      ["Pilot", "AI-driven development lifecycle app"],
    ],
    poster: {
      head: "AI-assisted engineering",
      sub: "ai-assisted engineering",
      rows: [
        ["x", "Copilot-assisted test generation"],
        ["x", "Skills for the agentic-AI marketplace"],
        ["x", "AI-driven development lifecycle pilot"],
        ["x", "Report: AI in UK insurance claims"],
      ],
      foot: "Issue 10",
    },
  },
];
