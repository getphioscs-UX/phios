import {
  ARTICLE_RENDER_ERROR_CODES,
  ArticleRenderError
} from './article-errors.js';
import {resolveUnifiedPublicVisual} from '../public-v2/unified-public-visual-resolver.js';

const PUBLIC_VISUAL_TYPES = new Set([
  'hero_illustration',
  'mechanism_diagram',
  'timeline_diagram',
  'decorative_image'
]);
const SAFE_ASSET_PATH = /^\/assets\/[a-zA-Z0-9/_-]+\.(?:avif|svg|webp)$/;

// Exact original media pairs, keyed by both node and slug because Book V shares nodes across articles.
const articleMedia = new Map([
  ['ART-B6-P13-001:book6-what-is-reconfiguration', ["images/hero/PHIOS-HERO-REALITY-RECONSTRUCTION-v1.webp","13A","book-6"]],
  ['ART-B6-P13-002:book6-succession-reform-revolution', ["images/hero/PHIOS-HERO-REALITY-RECONSTRUCTION-v1.webp","13A","book-6"]],
  ['ART-B6-P13-003:book6-war-crisis-external-pressure', ["images/hero/PHIOS-HERO-REALITY-RECONSTRUCTION-v1.webp","13B","book-6"]],
  ['ART-B6-P13-004:book6-speed-cost-threshold', ["images/hero/PHIOS-HERO-REALITY-RECONSTRUCTION-v1.webp","13A","book-6"]],
  ['ART-B6-P13-005:book6-world-war-one-and-empires', ["images/articles/PHIOS-HERO-ARTICLES-CIVILIZATION-COMPARE-v1.webp","13B","book-6"]],
  ['ART-B6-P13-006:book6-borders-revolution-soviet-runtime', ["images/articles/PHIOS-HERO-ARTICLES-CIVILIZATION-COMPARE-v1.webp",null,null]],
  ['ART-B6-P13-007:book6-interwar-economy-crisis-mobilization', ["images/articles/PHIOS-HERO-ARTICLES-FINANCE-ECONOMIC-SYSTEMS-v1.webp",null,null]],
  ['ART-B6-P13-008:book6-world-war-two-genocide-nuclear-age', ["images/articles/PHIOS-HERO-ARTICLES-CIVILIZATION-COMPARE-v1.webp","13B","book-6"]],
  ['ART-B6-P13-009:book6-us-system-bretton-woods-dollar', ["images/articles/PHIOS-HERO-ARTICLES-FINANCE-ECONOMIC-SYSTEMS-v1.webp","13C","book-6"]],
  ['ART-B6-P13-010:book6-un-reconstruction-european-integration', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp",null,null]],
  ['ART-B6-P13-011:book6-soviet-bloc-and-china', ["images/articles/PHIOS-HERO-ARTICLES-CIVILIZATION-COMPARE-v1.webp","13C","book-6"]],
  ['ART-B6-P13-012:book6-japan-east-asia-cold-war', ["images/articles/PHIOS-HERO-ARTICLES-CIVILIZATION-COMPARE-v1.webp","13C","book-6"]],
  ['ART-B6-P13-013:book6-decolonization-borders-india', ["images/articles/PHIOS-HERO-ARTICLES-CIVILIZATION-COMPARE-v1.webp",null,null]],
  ['ART-B6-P13-014:book6-south-asia-southeast-asia-middle-east', ["images/articles/PHIOS-HERO-ARTICLES-CIVILIZATION-COMPARE-v1.webp",null,null]],
  ['ART-B6-P13-015:book6-africa-latin-america-nonalignment', ["images/articles/PHIOS-HERO-ARTICLES-CIVILIZATION-COMPARE-v1.webp",null,null]],
  ['ART-B6-P13-016:book6-developmentalism-industrialization-outcomes', ["images/articles/PHIOS-HERO-ARTICLES-INDUSTRY-TRADE-v1.webp",null,null]],
  ['ART-B6-P13-017:book6-globalization-containerization-oil', ["images/articles/PHIOS-HERO-ARTICLES-INDUSTRY-TRADE-v1.webp","13E","book-6"]],
  ['ART-B6-P13-018:book6-finance-multinationals-computers', ["images/articles/PHIOS-HERO-ARTICLES-FINANCE-ECONOMIC-SYSTEMS-v1.webp","13E","book-6"]],
  ['ART-B6-P13-019:book6-internet-supply-chains-global-cities', ["images/articles/PHIOS-HERO-ARTICLES-INDUSTRY-TRADE-v1.webp","13E","book-6"]],
  ['ART-B6-P13-020:book6-migration-platforms-systemic-risk', ["images/articles/PHIOS-HERO-ARTICLES-POPULATION-MOBILITY-v1.webp",null,null]],
  ['ART-B6-P13-021:book6-environment-work-income', ["images/illustrations/PHIOS-ILLUSTRATION-FINANCIAL-REALITY-SCENE-v1.webp","13F","book-6"]],
  ['ART-B6-P13-022:book6-housing-time-work-pressure', ["images/articles/PHIOS-HERO-ARTICLES-URBAN-REALITY-v1.webp","13F","book-6"]],
  ['ART-B6-P13-023:book6-health-happiness-security', ["images/articles/PHIOS-HERO-ARTICLES-HEALTH-HUMANITARIAN-v1.webp","13F","book-6"]],
  ['ART-B6-P13-024:book6-connection-mobility-future-capacity', ["images/articles/PHIOS-HERO-ARTICLES-POPULATION-MOBILITY-v1.webp","13G","book-6"]],
  ['ART-B6-P13-025:book6-stage-capacity-alignment-resilience', ["images/hero/PHIOS-HERO-REALITY-RECONSTRUCTION-v1.webp","13I","book-6"]],
  ['ART-B6-P13-026:book6-expansion-future-atlas', ["images/articles/PHIOS-HERO-ARTICLES-EXPANSION-CAPACITY-v1.webp","13I","book-6"]],
  ['ART-B6-P13-027:book6-network-platform-ai-infrastructure', ["images/articles/PHIOS-HERO-ARTICLES-AI-SYSTEMS-v1.webp","13I","book-6"]],
  ['ART-B6-P13-028:book6-carrier-migration-projection-thresholds', ["images/articles/PHIOS-HERO-ARTICLES-AI-SYSTEMS-v1.webp","13H","book-6"]],
  ['ART-INSTITUTION-ICRC-R42:institution-icrc-mission-and-responsibility', ["images/articles/PHIOS-HERO-ARTICLES-HEALTH-HUMANITARIAN-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-J-A1:J-A1', ["images/illustrations/%60PHIOS-ILLUSTRATION-PROFESSIONAL-WORKSPACE-SCENE-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-J-A2:J-A2', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-J-A3:J-A3', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp",null,null]],
  ['ART-INSTITUTION-J-A4:J-A4', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp",null,null]],
  ['ART-INSTITUTION-J-A5:J-A5', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp",null,null]],
  ['ART-INSTITUTION-J-A6:J-A6', [{"zh-Hans":"images/figures/country/PHIOS-FIGURE-COUNTRY-REALITY-SYSTEM-zh-v1.webp","en":"images/figures/country/PHIOS-FIGURE-COUNTRY-REALITY-SYSTEM-en-v1.webp"},null,null]],
  ['ART-INSTITUTION-J-A7:J-A7', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp",null,null]],
  ['ART-INSTITUTION-K-A1:K-A1', ["images/articles/PHIOS-HERO-ARTICLES-HEALTH-HUMANITARIAN-v1.webp",null,null]],
  ['ART-INSTITUTION-K-A2:K-A2', ["images/articles/PHIOS-HERO-ARTICLES-HEALTH-HUMANITARIAN-v1.webp",null,null]],
  ['ART-INSTITUTION-K-A3:K-A3', ["images/articles/PHIOS-HERO-ARTICLES-HEALTH-HUMANITARIAN-v1.webp",null,null]],
  ['ART-INSTITUTION-K-A4:K-A4', ["images/articles/PHIOS-HERO-ARTICLES-HEALTH-HUMANITARIAN-v1.webp",null,null]],
  ['ART-INSTITUTION-K-A5:K-A5', ["images/articles/PHIOS-HERO-ARTICLES-HEALTH-HUMANITARIAN-v1.webp",null,null]],
  ['ART-INSTITUTION-K-A6:K-A6', ["images/articles/PHIOS-HERO-ARTICLES-HEALTH-HUMANITARIAN-v1.webp",null,null]],
  ['ART-INSTITUTION-K-A7:K-A7', ["images/articles/PHIOS-HERO-ARTICLES-HEALTH-HUMANITARIAN-v1.webp",null,null]],
  ['ART-INSTITUTION-L-A1:L-A1', ["images/figures/Entrance/PHIOS-FIGURE-EVIDENCE-DECISION-BOUNDARY-v2.webp",null,null]],
  ['ART-INSTITUTION-L-A2:L-A2', ["images/figures/Entrance/PHIOS-FIGURE-EVIDENCE-DECISION-BOUNDARY-v2.webp",null,null]],
  ['ART-INSTITUTION-L-A3:L-A3', ["images/figures/Entrance/PHIOS-FIGURE-EVIDENCE-DECISION-BOUNDARY-v2.webp",null,null]],
  ['ART-INSTITUTION-L-A4:L-A4', ["images/figures/Entrance/PHIOS-FIGURE-EVIDENCE-DECISION-BOUNDARY-v2.webp",null,null]],
  ['ART-INSTITUTION-L-A5:L-A5', ["images/figures/Entrance/PHIOS-FIGURE-EVIDENCE-DECISION-BOUNDARY-v2.webp",null,null]],
  ['ART-INSTITUTION-L-A6:L-A6', ["images/figures/Entrance/PHIOS-FIGURE-EVIDENCE-DECISION-BOUNDARY-v2.webp",null,null]],
  ['ART-INSTITUTION-L-A7:L-A7', ["images/figures/Entrance/PHIOS-FIGURE-PROFESSIONAL-REPORT-REVIEW-ADVICE-v1.webp",null,null]],
  ['ART-INSTITUTION-M-A1:M-A1', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp",null,null]],
  ['ART-INSTITUTION-M-A2:M-A2', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp","11D","book-4"]],
  ['ART-INSTITUTION-M-A3:M-A3', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-M-A4:M-A4', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-M-A5:M-A5', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-M-A6:M-A6', ["images/illustrations/%60PHIOS-ILLUSTRATION-PERSONAL-REALITY-SCENE-v1.webp",null,null]],
  ['ART-INSTITUTION-M-A7:M-A7', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-N-A1:N-A1', ["images/articles/PHIOS-HERO-ARTICLES-INTERNATIONAL-SECURITY-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-N-A2:N-A2', ["images/articles/PHIOS-HERO-ARTICLES-INTERNATIONAL-SECURITY-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-N-A3:N-A3', ["images/articles/PHIOS-HERO-ARTICLES-INTERNATIONAL-SECURITY-v1.webp",null,null]],
  ['ART-INSTITUTION-N-A4:N-A4', ["images/articles/PHIOS-HERO-ARTICLES-INTERNATIONAL-SECURITY-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-N-A5:N-A5', ["images/articles/PHIOS-HERO-ARTICLES-INTERNATIONAL-SECURITY-v1.webp",null,null]],
  ['ART-INSTITUTION-N-A6:N-A6', ["images/articles/PHIOS-HERO-ARTICLES-INTERNATIONAL-SECURITY-v1.webp",null,null]],
  ['ART-INSTITUTION-N-A7:N-A7', ["images/articles/PHIOS-HERO-ARTICLES-INTERNATIONAL-SECURITY-v1.webp",null,null]],
  ['ART-INSTITUTION-N-A8:N-A8', ["images/articles/PHIOS-HERO-ARTICLES-INTERNATIONAL-SECURITY-v1.webp",null,null]],
  ['ART-INSTITUTION-O-A1:O-A1', ["images/articles/PHIOS-HERO-ARTICLES-POPULATION-MOBILITY-v1.webp",null,null]],
  ['ART-INSTITUTION-O-A2:O-A2', ["images/articles/PHIOS-HERO-ARTICLES-POPULATION-MOBILITY-v1.webp",null,null]],
  ['ART-INSTITUTION-O-A3:O-A3', ["images/articles/PHIOS-HERO-ARTICLES-POPULATION-MOBILITY-v1.webp",null,null]],
  ['ART-INSTITUTION-O-A4:O-A4', ["images/articles/PHIOS-HERO-ARTICLES-HEALTH-HUMANITARIAN-v1.webp",null,null]],
  ['ART-INSTITUTION-O-A5:O-A5', ["images/articles/PHIOS-HERO-ARTICLES-HEALTH-HUMANITARIAN-v1.webp",null,null]],
  ['ART-INSTITUTION-O-A6:O-A6', ["images/articles/PHIOS-HERO-ARTICLES-HEALTH-HUMANITARIAN-v1.webp",null,null]],
  ['ART-INSTITUTION-O-A7:O-A7', ["images/articles/PHIOS-HERO-ARTICLES-HEALTH-HUMANITARIAN-v1.webp",null,null]],
  ['ART-INSTITUTION-O-A8:O-A8', ["images/articles/PHIOS-HERO-ARTICLES-HEALTH-HUMANITARIAN-v1.webp",null,null]],
  ['ART-INSTITUTION-P-A1:P-A1', ["images/articles/PHIOS-HERO-ARTICLES-QUALITY-STANDARDS-v1.webp",null,null]],
  ['ART-INSTITUTION-P-A2:P-A2', ["images/articles/PHIOS-HERO-ARTICLES-QUALITY-STANDARDS-v1.webp",null,null]],
  ['ART-INSTITUTION-P-A3:P-A3', ["images/articles/PHIOS-HERO-ARTICLES-QUALITY-STANDARDS-v1.webp",null,null]],
  ['ART-INSTITUTION-P-A4:P-A4', ["images/illustrations/PHIOS-ILLUSTRATION-LIBRARY-KNOWLEDGE-LANDSCAPE-v1.webp",null,null]],
  ['ART-INSTITUTION-P-A5:P-A5', ["images/illustrations/PHIOS-ILLUSTRATION-ACADEMY-LEARNING-SCENE-v1.webp",null,null]],
  ['ART-INSTITUTION-P-A6:P-A6', ["images/figures/Entrance/PHIOS-FIGURE-PRIVACY-DATA-LIFECYCLE-v1.webp",null,null]],
  ['ART-INSTITUTION-P-A7:P-A7', ["images/hero/PHIOS-HERO-VISUAL-KNOWLEDGE-v1.webp",null,null]],
  ['ART-INSTITUTION-P-A8:P-A8', ["images/illustrations/PHIOS-ILLUSTRATION-ACADEMY-LEARNING-SCENE-v1.webp",null,null]],
  ['ART-INSTITUTION-Q-A1:Q-A1', ["images/articles/PHIOS-HERO-ARTICLES-QUALITY-STANDARDS-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-Q-A2:Q-A2', ["images/articles/PHIOS-HERO-ARTICLES-QUALITY-STANDARDS-v1.webp","10C","book-4"]],
  ['ART-INSTITUTION-Q-A3:Q-A3', ["images/articles/PHIOS-HERO-ARTICLES-QUALITY-STANDARDS-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-Q-A4:Q-A4', ["images/articles/PHIOS-HERO-ARTICLES-QUALITY-STANDARDS-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-Q-A5:Q-A5', ["images/articles/PHIOS-HERO-ARTICLES-QUALITY-STANDARDS-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-Q-A6:Q-A6', ["images/articles/PHIOS-HERO-ARTICLES-QUALITY-STANDARDS-v1.webp",null,null]],
  ['ART-INSTITUTION-Q-A7:Q-A7', ["images/articles/PHIOS-HERO-ARTICLES-QUALITY-STANDARDS-v1.webp",null,null]],
  ['ART-INSTITUTION-Q-A8:Q-A8', ["images/articles/PHIOS-HERO-ARTICLES-QUALITY-STANDARDS-v1.webp","11D","book-4"]],
  ['ART-INSTITUTION-R-A1:R-A1', ["images/articles/PHIOS-HERO-ARTICLES-URBAN-REALITY-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-R-A2:R-A2', ["images/articles/PHIOS-HERO-ARTICLES-URBAN-REALITY-v1.webp","11D","book-4"]],
  ['ART-INSTITUTION-R-A3:R-A3', ["images/articles/PHIOS-HERO-ARTICLES-URBAN-REALITY-v1.webp",null,null]],
  ['ART-INSTITUTION-R-A4:R-A4', ["images/articles/PHIOS-HERO-ARTICLES-URBAN-REALITY-v1.webp",null,null]],
  ['ART-INSTITUTION-R-A5:R-A5', ["images/articles/PHIOS-HERO-ARTICLES-URBAN-REALITY-v1.webp",null,null]],
  ['ART-INSTITUTION-R-A6:R-A6', ["images/articles/PHIOS-HERO-ARTICLES-URBAN-REALITY-v1.webp",null,null]],
  ['ART-INSTITUTION-R-A7:R-A7', ["images/articles/PHIOS-HERO-ARTICLES-URBAN-REALITY-v1.webp",null,null]],
  ['ART-INSTITUTION-R-A8:R-A8', ["images/articles/PHIOS-HERO-ARTICLES-URBAN-REALITY-v1.webp",null,null]],
  ['ART-INSTITUTION-RESEARCH-COURTS-ARBITRATION-AND-SIMILAR-ABBREVIATIONS:institution-courts-arbitration-and-similar-abbreviations', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp",null,null]],
  ['ART-INSTITUTION-RESEARCH-E-ARTICLE-CLIMATE:institution-E-ARTICLE-CLIMATE', ["images/articles/PHIOS-HERO-ARTICLES-ENVIRONMENT-RESOURCES-v1.webp",null,null]],
  ['ART-INSTITUTION-RESEARCH-E-ARTICLE-ENERGY:institution-E-ARTICLE-ENERGY', ["images/articles/PHIOS-HERO-ARTICLES-ENVIRONMENT-RESOURCES-v1.webp",null,null]],
  ['ART-INSTITUTION-RESEARCH-E-ARTICLE-FINANCE:institution-E-ARTICLE-FINANCE', ["images/articles/PHIOS-HERO-ARTICLES-FINANCE-ECONOMIC-SYSTEMS-v1.webp",null,null]],
  ['ART-INSTITUTION-RESEARCH-E-ARTICLE-INTERNET:institution-E-ARTICLE-INTERNET', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp","10C","book-4"]],
  ['ART-INSTITUTION-RESEARCH-E-ARTICLE-IP:institution-E-ARTICLE-IP', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-RESEARCH-E-ARTICLE-TRANSPORT:institution-E-ARTICLE-TRANSPORT', ["images/articles/PHIOS-HERO-ARTICLES-TRANSPORT-NETWORKS-v1.webp",null,null]],
  ['ART-INSTITUTION-RESEARCH-EDUCATION-COOPERATION-BEFORE-AND-AFTER-WAR:institution-education-cooperation-before-and-after-war', ["images/hero/PHIOS-HERO-KNOWLEDGE-LIBRARY-v1.webp","11D","book-4"]],
  ['ART-INSTITUTION-RESEARCH-F-ARTICLE-ASSURANCE:institution-F-ARTICLE-ASSURANCE', ["images/articles/PHIOS-HERO-ARTICLES-QUALITY-STANDARDS-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-RESEARCH-F-ARTICLE-MALAYSIA:institution-F-ARTICLE-MALAYSIA', ["images/articles/PHIOS-HERO-ARTICLES-QUALITY-STANDARDS-v1.webp",null,null]],
  ['ART-INSTITUTION-RESEARCH-F-ARTICLE-MEASUREMENT:institution-F-ARTICLE-MEASUREMENT', ["images/articles/PHIOS-HERO-ARTICLES-QUALITY-STANDARDS-v1.webp","11D","book-4"]],
  ['ART-INSTITUTION-RESEARCH-F-ARTICLE-OIL:institution-F-ARTICLE-OIL', ["images/articles/PHIOS-HERO-ARTICLES-ENVIRONMENT-RESOURCES-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-RESEARCH-F-ARTICLE-RAIL:institution-F-ARTICLE-RAIL', ["images/articles/PHIOS-HERO-ARTICLES-TRANSPORT-NETWORKS-v1.webp","10C","book-4"]],
  ['ART-INSTITUTION-RESEARCH-F-ARTICLE-ROAD:institution-F-ARTICLE-ROAD', ["images/articles/PHIOS-HERO-ARTICLES-TRANSPORT-NETWORKS-v1.webp","10C","book-4"]],
  ['ART-INSTITUTION-RESEARCH-FINANCE-BRETTON-WOODS-CONTINUITY:institution-finance-bretton-woods-continuity', ["images/articles/PHIOS-HERO-ARTICLES-FINANCE-ECONOMIC-SYSTEMS-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-RESEARCH-FOOD-AGRICULTURE-STANDARDS-AND-FINANCE:institution-food-agriculture-standards-and-finance', ["images/articles/PHIOS-HERO-ARTICLES-FOOD-WATER-v1.webp",null,null]],
  ['ART-INSTITUTION-RESEARCH-G-A1:institution-G-A1', ["images/articles/PHIOS-HERO-ARTICLES-AI-SYSTEMS-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-RESEARCH-G-A2:institution-G-A2', ["images/figures/Entrance/PHIOS-FIGURE-PRIVACY-DATA-LIFECYCLE-v1.webp",null,null]],
  ['ART-INSTITUTION-RESEARCH-G-A3:institution-G-A3', ["images/figures/Entrance/PHIOS-FIGURE-PRIVACY-DATA-LIFECYCLE-v1.webp",null,null]],
  ['ART-INSTITUTION-RESEARCH-G-A4:institution-G-A4', ["images/figures/Entrance/PHIOS-FIGURE-HUMAN-SYSTEM-RESPONSIBILITY-v1.webp",null,null]],
  ['ART-INSTITUTION-RESEARCH-G-A5:institution-G-A5', ["images/articles/PHIOS-HERO-ARTICLES-AI-SYSTEMS-v1.webp",null,null]],
  ['ART-INSTITUTION-RESEARCH-G-A6:institution-G-A6', ["images/articles/PHIOS-HERO-ARTICLES-AI-SYSTEMS-v1.webp",null,null]],
  ['ART-INSTITUTION-RESEARCH-H-A1:institution-H-A1', ["images/figures/financial/PHIOS-FIGURE-RISK-CONSTRAINT-MAP-v2.webp",null,null]],
  ['ART-INSTITUTION-RESEARCH-H-A2:institution-H-A2', ["images/articles/PHIOS-HERO-ARTICLES-FINANCE-ECONOMIC-SYSTEMS-v1.webp",null,null]],
  ['ART-INSTITUTION-RESEARCH-H-A3:institution-H-A3', ["images/figures/financial/PHIOS-FIGURE-RISK-CONSTRAINT-MAP-v2.webp",null,null]],
  ['ART-INSTITUTION-RESEARCH-H-A4:institution-H-A4', ["images/figures/financial/PHIOS-FIGURE-RISK-CONSTRAINT-MAP-v2.webp",null,null]],
  ['ART-INSTITUTION-RESEARCH-H-A5:institution-H-A5', ["images/figures/financial/PHIOS-FIGURE-RISK-CONSTRAINT-MAP-v2.webp",null,null]],
  ['ART-INSTITUTION-RESEARCH-H-A6:institution-H-A6', ["images/figures/financial/PHIOS-FIGURE-RISK-CONSTRAINT-MAP-v2.webp",null,null]],
  ['ART-INSTITUTION-RESEARCH-H-A7:institution-H-A7', ["images/figures/Entrance/PHIOS-FIGURE-EVIDENCE-DECISION-BOUNDARY-v2.webp",null,null]],
  ['ART-INSTITUTION-RESEARCH-HUMAN-RIGHTS-COUNCIL-OFFICE-AND-TREATY-BODIES:institution-human-rights-council-office-and-treaty-bodies', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp",null,null]],
  ['ART-INSTITUTION-RESEARCH-I-A1:institution-I-A1', ["images/figures/Entrance/PHIOS-FIGURE-EVIDENCE-DECISION-BOUNDARY-v2.webp","11D","book-4"]],
  ['ART-INSTITUTION-RESEARCH-I-A2:institution-I-A2', ["images/figures/Entrance/PHIOS-FIGURE-EVIDENCE-DECISION-BOUNDARY-v2.webp","11C","book-4"]],
  ['ART-INSTITUTION-RESEARCH-I-A3:institution-I-A3', ["images/figures/Entrance/PHIOS-FIGURE-EVIDENCE-DECISION-BOUNDARY-v2.webp","11D","book-4"]],
  ['ART-INSTITUTION-RESEARCH-I-A4:institution-I-A4', [{"zh-Hans":"images/figures/country/PHIOS-FIGURE-COUNTRY-PUBLIC-FINANCE-zh-v2.webp","en":"images/figures/country/PHIOS-FIGURE-COUNTRY-PUBLIC-FINANCE-en-v3.webp"},"11C","book-4"]],
  ['ART-INSTITUTION-RESEARCH-I-A5:institution-I-A5', [{"zh-Hans":"images/figures/country/PHIOS-FIGURE-COUNTRY-PUBLIC-FINANCE-zh-v2.webp","en":"images/figures/country/PHIOS-FIGURE-COUNTRY-PUBLIC-FINANCE-en-v3.webp"},"11C","book-4"]],
  ['ART-INSTITUTION-RESEARCH-I-A6:institution-I-A6', ["images/figures/Entrance/PHIOS-FIGURE-EVIDENCE-DECISION-BOUNDARY-v2.webp",null,null]],
  ['ART-INSTITUTION-RESEARCH-I-A7:institution-I-A7', ["images/articles/PHIOS-HERO-ARTICLES-FINANCE-ECONOMIC-SYSTEMS-v1.webp","10C","book-4"]],
  ['ART-INSTITUTION-RESEARCH-ITU-COMMUNICATIONS-COOPERATION:institution-itu-communications-cooperation', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp","10C","book-4"]],
  ['ART-INSTITUTION-RESEARCH-LABOUR-STANDARDS-AND-TIME-BOUNDED-COOPERATION:institution-labour-standards-and-time-bounded-cooperation', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp",null,null]],
  ['ART-INSTITUTION-RESEARCH-PAHO-HEALTH-COOPERATION:institution-paho-health-cooperation', ["images/articles/PHIOS-HERO-ARTICLES-HEALTH-HUMANITARIAN-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-RESEARCH-RATING-AGENCIES-AND-INSTITUTIONAL-HISTORY:institution-rating-agencies-and-institutional-history', ["images/articles/PHIOS-HERO-ARTICLES-FINANCE-ECONOMIC-SYSTEMS-v1.webp",null,null]],
  ['ART-INSTITUTION-RESEARCH-REGIONAL-COOPERATION-DATES-AND-IDENTITY:institution-regional-cooperation-dates-and-identity', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-RESEARCH-STANDARDS-CERTIFICATION-AND-ACCREDITATION:institution-standards-certification-and-accreditation', ["images/articles/PHIOS-HERO-ARTICLES-QUALITY-STANDARDS-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-RESEARCH-TESTING-AND-SAFETY-ROLES:institution-testing-and-safety-roles', ["images/articles/PHIOS-HERO-ARTICLES-QUALITY-STANDARDS-v1.webp",null,null]],
  ['ART-INSTITUTION-RESEARCH-TRADE-RULES-INSTITUTIONS-AND-CUSTOMS:institution-trade-rules-institutions-and-customs', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp",null,null]],
  ['ART-INSTITUTION-RESEARCH-UNIVERSITY-RANKINGS-AND-QUALITY-ASSURANCE:institution-university-rankings-and-quality-assurance', ["images/articles/PHIOS-HERO-ARTICLES-QUALITY-STANDARDS-v1.webp",null,null]],
  ['ART-INSTITUTION-RESEARCH-WHO-EVALUATES-INSTITUTIONS:institution-who-evaluates-institutions', ["images/articles/PHIOS-HERO-ARTICLES-QUALITY-STANDARDS-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-S-A1:S-A1', ["images/articles/PHIOS-HERO-ARTICLES-ENVIRONMENT-RESOURCES-v1.webp",null,null]],
  ['ART-INSTITUTION-S-A2:S-A2', ["images/articles/PHIOS-HERO-ARTICLES-ENVIRONMENT-RESOURCES-v1.webp",null,null]],
  ['ART-INSTITUTION-S-A3:S-A3', ["images/articles/PHIOS-HERO-ARTICLES-ENVIRONMENT-RESOURCES-v1.webp",null,null]],
  ['ART-INSTITUTION-S-A4:S-A4', ["images/articles/PHIOS-HERO-ARTICLES-ENVIRONMENT-RESOURCES-v1.webp",null,null]],
  ['ART-INSTITUTION-S-A5:S-A5', ["images/articles/PHIOS-HERO-ARTICLES-ENVIRONMENT-RESOURCES-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-S-A6:S-A6', ["images/articles/PHIOS-HERO-ARTICLES-ENVIRONMENT-RESOURCES-v1.webp",null,null]],
  ['ART-INSTITUTION-S-A7:S-A7', ["images/articles/PHIOS-HERO-ARTICLES-FOOD-WATER-v1.webp","10C","book-4"]],
  ['ART-INSTITUTION-S-A8:S-A8', ["images/articles/PHIOS-HERO-ARTICLES-QUALITY-STANDARDS-v1.webp",null,null]],
  ['ART-INSTITUTION-T-A1:T-A1', ["images/articles/PHIOS-HERO-ARTICLES-TRANSPORT-NETWORKS-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-T-A2:T-A2', ["images/articles/PHIOS-HERO-ARTICLES-TRANSPORT-NETWORKS-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-T-A3:T-A3', ["images/articles/PHIOS-HERO-ARTICLES-TRANSPORT-NETWORKS-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-T-A4:T-A4', ["images/articles/PHIOS-HERO-ARTICLES-TRANSPORT-NETWORKS-v1.webp","10C","book-4"]],
  ['ART-INSTITUTION-T-A5:T-A5', ["images/articles/PHIOS-HERO-ARTICLES-TRANSPORT-NETWORKS-v1.webp","10C","book-4"]],
  ['ART-INSTITUTION-T-A6:T-A6', ["images/articles/PHIOS-HERO-ARTICLES-TRANSPORT-NETWORKS-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-T-A7:T-A7', ["images/articles/PHIOS-HERO-ARTICLES-TRANSPORT-NETWORKS-v1.webp",null,null]],
  ['ART-INSTITUTION-T-A8:T-A8', ["images/articles/PHIOS-HERO-ARTICLES-TRANSPORT-NETWORKS-v1.webp",null,null]],
  ['ART-INSTITUTION-U-A1:U-A1', ["images/articles/PHIOS-HERO-ARTICLES-FOOD-WATER-v1.webp",null,null]],
  ['ART-INSTITUTION-U-A2:U-A2', ["images/articles/PHIOS-HERO-ARTICLES-FOOD-WATER-v1.webp",null,null]],
  ['ART-INSTITUTION-U-A3:U-A3', ["images/articles/PHIOS-HERO-ARTICLES-FOOD-WATER-v1.webp",null,null]],
  ['ART-INSTITUTION-U-A4:U-A4', ["images/articles/PHIOS-HERO-ARTICLES-FOOD-WATER-v1.webp",null,null]],
  ['ART-INSTITUTION-U-A5:U-A5', ["images/articles/PHIOS-HERO-ARTICLES-FOOD-WATER-v1.webp",null,null]],
  ['ART-INSTITUTION-U-A6:U-A6', ["images/articles/PHIOS-HERO-ARTICLES-FOOD-WATER-v1.webp",null,null]],
  ['ART-INSTITUTION-U-A7:U-A7', ["images/articles/PHIOS-HERO-ARTICLES-FOOD-WATER-v1.webp",null,null]],
  ['ART-INSTITUTION-U-A8:U-A8', ["images/articles/PHIOS-HERO-ARTICLES-FOOD-WATER-v1.webp",null,null]],
  ['ART-INSTITUTION-V-A1:V-A1', ["images/articles/PHIOS-HERO-ARTICLES-CULTURE-PUBLIC-LIFE-v1.webp","11D","book-4"]],
  ['ART-INSTITUTION-V-A2:V-A2', ["images/articles/PHIOS-ILLUSTRATION-DIGITAL-READING-EXPERIENCE-v1.webp","11D","book-4"]],
  ['ART-INSTITUTION-V-A3:V-A3', ["images/illustrations/PHIOS-ILLUSTRATION-LIBRARY-KNOWLEDGE-LANDSCAPE-v1.webp",null,null]],
  ['ART-INSTITUTION-V-A4:V-A4', ["images/figures/Entrance/PHIOS-FIGURE-OBSERVATION-EVIDENCE-KNOWLEDGE-v1.webp",null,null]],
  ['ART-INSTITUTION-V-A5:V-A5', ["images/articles/PHIOS-HERO-ARTICLES-CULTURE-PUBLIC-LIFE-v1.webp","11D","book-4"]],
  ['ART-INSTITUTION-V-A6:V-A6', ["images/articles/PHIOS-HERO-ARTICLES-HEALTH-HUMANITARIAN-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-V-A7:V-A7', ["images/articles/PHIOS-HERO-ARTICLES-CULTURE-PUBLIC-LIFE-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-V-A8:V-A8', ["images/articles/PHIOS-HERO-ARTICLES-CULTURE-PUBLIC-LIFE-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-W-A1:W-A1', ["images/articles/PHIOS-HERO-ARTICLES-FINANCE-ECONOMIC-SYSTEMS-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-W-A2:W-A2', ["images/articles/PHIOS-HERO-ARTICLES-INDUSTRY-TRADE-v1.webp","10C","book-4"]],
  ['ART-INSTITUTION-W-A3:W-A3', ["images/articles/PHIOS-HERO-ARTICLES-INDUSTRY-TRADE-v1.webp",null,null]],
  ['ART-INSTITUTION-W-A4:W-A4', ["images/articles/PHIOS-HERO-ARTICLES-FINANCE-ECONOMIC-SYSTEMS-v1.webp",null,null]],
  ['ART-INSTITUTION-W-A5:W-A5', ["images/articles/PHIOS-HERO-ARTICLES-FINANCE-ECONOMIC-SYSTEMS-v1.webp",null,null]],
  ['ART-INSTITUTION-W-A6:W-A6', [{"zh-Hans":"images/figures/country/PHIOS-FIGURE-COUNTRY-REALITY-SYSTEM-zh-v1.webp","en":"images/figures/country/PHIOS-FIGURE-COUNTRY-REALITY-SYSTEM-en-v1.webp"},null,null]],
  ['ART-INSTITUTION-W-A7:W-A7', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp",null,null]],
  ['ART-INSTITUTION-W-A8:W-A8', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp",null,null]],
  ['ART-INSTITUTION-X-ARTICLE-AUTO:X-ARTICLE-AUTO', ["images/articles/PHIOS-HERO-ARTICLES-QUALITY-STANDARDS-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-X-ARTICLE-CHEMICAL:X-ARTICLE-CHEMICAL', ["images/articles/PHIOS-HERO-ARTICLES-QUALITY-STANDARDS-v1.webp",null,null]],
  ['ART-INSTITUTION-X-ARTICLE-DIGITAL:X-ARTICLE-DIGITAL', ["images/articles/PHIOS-HERO-ARTICLES-AI-SYSTEMS-v1.webp","10C","book-4"]],
  ['ART-INSTITUTION-X-ARTICLE-MINING:X-ARTICLE-MINING', ["images/articles/PHIOS-HERO-ARTICLES-QUALITY-STANDARDS-v1.webp",null,null]],
  ['ART-INSTITUTION-X-ARTICLE-RESEARCH:X-ARTICLE-RESEARCH', ["images/articles/PHIOS-HERO-ARTICLES-QUALITY-STANDARDS-v1.webp","11D","book-4"]],
  ['ART-INSTITUTION-X-ARTICLE-STEEL:X-ARTICLE-STEEL', ["images/articles/PHIOS-HERO-ARTICLES-QUALITY-STANDARDS-v1.webp",null,null]],
  ['ART-INSTITUTION-X-ARTICLE-TEXTILE:X-ARTICLE-TEXTILE', ["images/articles/PHIOS-HERO-ARTICLES-QUALITY-STANDARDS-v1.webp",null,null]],
  ['ART-INSTITUTION-X-ARTICLE-UTILITIES:X-ARTICLE-UTILITIES', ["images/articles/PHIOS-HERO-ARTICLES-URBAN-REALITY-v1.webp","10C","book-4"]],
  ['ART-INSTITUTION-Y-A01:Y-A01', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-Y-A02:Y-A02', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-Y-A03:Y-A03', ["images/articles/PHIOS-HERO-ARTICLES-QUALITY-STANDARDS-v1.webp",null,null]],
  ['ART-INSTITUTION-Y-A04:Y-A04', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-Y-A05:Y-A05', [{"zh-Hans":"images/figures/country/PHIOS-FIGURE-COUNTRY-REALITY-SYSTEM-zh-v1.webp","en":"images/figures/country/PHIOS-FIGURE-COUNTRY-REALITY-SYSTEM-en-v1.webp"},null,null]],
  ['ART-INSTITUTION-Y-A06:Y-A06', ["images/articles/PHIOS-HERO-ARTICLES-HEALTH-HUMANITARIAN-v1.webp","11C","book-4"]],
  ['ART-INSTITUTION-Y-A07:Y-A07', ["images/articles/PHIOS-HERO-ARTICLES-POPULATION-MOBILITY-v1.webp",null,null]],
  ['ART-INSTITUTION-Y-A08:Y-A08', ["images/articles/PHIOS-HERO-ARTICLES-HEALTH-HUMANITARIAN-v1.webp",null,null]],
  ['KN-B1-P1-001:how-reality-moves-from-difference-to-navigable-structure', ["images/hero/PHIOS-HERO-REALITY-NAVIGATION-v1.webp","1A","book-1"]],
  ['KN-B1-P1-003:structure-forms-from-sustainable-relations', ["images/figures/Entrance/PHIOS-FIGURE-CURRENT-REALITY-NETWORK-v1.webp","1A","book-1"]],
  ['KN-B1-P1-006:direction-position-and-coordinates-form-navigation', ["images/figures/Entrance/PHIOS-FIGURE-DIRECTION-POSITION-NETWORK-v1.webp","1B","book-1"]],
  ['KN-B1-P1-008:from-fields-to-interfaces-how-structures-expand-into-synthetic-reality', ["images/articles/PHIOS-HERO-ARTICLES-AI-SYSTEMS-v1.webp",null,null]],
  ['KN-B1-P2-001:projection-makes-reality-experiencable-as-world', ["images/figures/Entrance/PHIOS-FIGURE-PERSPECTIVES-SAME-SITUATION-v1.webp","2A","book-1"]],
  ['KN-B1-P2-002:how-experienced-worlds-are-projected-compressed-and-given-meaning', ["images/figures/Entrance/PHIOS-FIGURE-PERSPECTIVES-SAME-SITUATION-v1.webp","2A","book-1"]],
  ['KN-B1-P2-007:how-structure-position-and-shared-projection-create-different-realities', ["images/figures/Entrance/PHIOS-FIGURE-PERSPECTIVES-SAME-SITUATION-v1.webp",null,null]],
  ['KN-B1-P2-009:projection-bias-distortion-stability-and-renewal', ["images/figures/Entrance/PHIOS-FIGURE-PERSPECTIVES-SAME-SITUATION-v1.webp",null,null]],
  ['KN-B1-P2-013:from-human-ai-co-projection-to-time-direction-and-reality-grammar', ["images/figures/Entrance/PHIOS-FIGURE-PERSPECTIVES-SAME-SITUATION-v1.webp","2A","book-1"]],
  ['KN-B1-P3-005:infinite-reality-compresses-into-finite-problems', ["images/figures/Entrance/PHIOS-FIGURE-EVIDENCE-INTERPRETATION-NETWORK-v1.webp",null,null]],
  ['KN-B1-P3-006:from-foundational-questions-to-capabilities-and-runtime-drives', ["images/hero/PHIOS-HERO-REALITY-NAVIGATION-v1.webp","3A","book-1"]],
  ['KN-B1-P3-011:how-coordinates-eight-motions-and-activation-windows-organize-change', ["images/figures/Entrance/PHIOS-FIGURE-REALITY-EVOLUTION-NETWORK-v1.webp","3B","book-1"]],
  ['KN-B1-P3-015:runtime-networks-form-state-feedback-reorganization-and-continuity', ["images/figures/Entrance/PHIOS-FIGURE-REALITY-EVOLUTION-NETWORK-v1.webp","3C","book-1"]],
  ['KN-B1-P4-001:how-reality-enters-life-through-carriers-senses-and-cognitive-entry', ["images/articles/PHIOS-HERO-ARTICLES-BODY-RECOVERY-v1.webp","4A","book-1"]],
  ['KN-B1-P4-003:initial-state-triggers-embeds-coordinates-and-stabilizes', ["images/figures/Entrance/PHIOS-FIGURE-DIRECTION-POSITION-NETWORK-v1.webp","4A","book-1"]],
  ['KN-B1-P4-004:body-becomes-layered-and-finite-reality-carrier', ["images/articles/PHIOS-HERO-ARTICLES-BODY-RECOVERY-v1.webp",null,null]],
  ['KN-B1-P4-006:runtime-cost-recovery-and-internal-connection-sustain-body', ["images/articles/PHIOS-HERO-ARTICLES-BODY-RECOVERY-v1.webp",null,null]],
  ['KN-B1-P4-009:how-the-body-converts-the-world-into-runtime-state-and-recovers-continuity', ["images/articles/PHIOS-HERO-ARTICLES-BODY-RECOVERY-v1.webp","4F","book-1"]],
  ['KN-B1-P5-001:consciousness-visibility-experience-and-self-model', ["images/articles/PHIOS-HERO-ARTICLES-CONSCIOUSNESS-EXPERIENCE-v1.webp","5A","book-2"]],
  ['KN-B1-P5-006:emotion-adaptation-observation-and-compression', ["images/articles/PHIOS-HERO-ARTICLES-CONSCIOUSNESS-EXPERIENCE-v1.webp","5B","book-2"]],
  ['KN-B1-P5-011:intention-identity-self-model-and-awareness', ["images/articles/PHIOS-HERO-ARTICLES-CONSCIOUSNESS-EXPERIENCE-v1.webp","5D","book-2"]],
  ['KN-B1-P5-016:self-fragmentation-observation-and-reintegration', ["images/articles/PHIOS-HERO-ARTICLES-CONSCIOUSNESS-EXPERIENCE-v1.webp","5D","book-2"]],
  ['KN-B1-P5-021:emotion-prediction-regulation-distortion-and-adaptation', ["images/articles/PHIOS-HERO-ARTICLES-CONSCIOUSNESS-EXPERIENCE-v1.webp","5A","book-2"]],
  ['KN-B1-P5-026:experience-selection-stabilization-and-integration', ["images/articles/PHIOS-HERO-ARTICLES-CONSCIOUSNESS-EXPERIENCE-v1.webp","5A","book-2"]],
  ['KN-B1-P5-031:continuous-consciousness-time-memory-and-simulation', ["images/articles/PHIOS-HERO-ARTICLES-CONSCIOUSNESS-EXPERIENCE-v1.webp","5E","book-2"]],
  ['KN-B1-P5-036:inner-world-thought-and-expression', ["images/hero/PHIOS-HERO-PERSONAL-EVIDENCE-v2.webp","5B","book-2"]],
  ['KN-B1-P5-041:expression-media-influence-and-drift', ["images/hero/PHIOS-HERO-PERSONAL-EVIDENCE-v2.webp","5B","book-2"]],
  ['KN-B1-P5-046:decision-choice-and-internal-conflict', ["images/figures/Entrance/PHIOS-FIGURE-CHOICE-SPACE-CONSTRAINTS-v1.webp",null,null]],
  ['KN-B1-P5-051:responsibility-commitment-agency-and-identity', ["images/figures/Entrance/PHIOS-FIGURE-OBSERVATION-RETURN-LOOP-v1.webp",null,null]],
  ['KN-B1-P5-056:identity-feedback-correction-and-experience-update', ["images/figures/Entrance/PHIOS-FIGURE-OBSERVATION-RETURN-LOOP-v1.webp",null,null]],
  ['KN-B1-P5-061:how-a-conscious-runtime-ends-and-where-ai-differs', ["images/articles/PHIOS-HERO-ARTICLES-AI-SYSTEMS-v1.webp",null,null]],
  ['KN-B2-P6-001:how-shared-reality-forms-through-synchronization-and-connection', ["images/figures/Entrance/PHIOS-FIGURE-RELATIONSHIP-PARTICIPANT-NETWORK-v1.webp","6A","book-2"]],
  ['KN-B2-P6-006:resonance-interference-and-shared-runtime-centers', ["images/figures/Entrance/PHIOS-FIGURE-RELATIONSHIP-PARTICIPANT-NETWORK-v1.webp","6A","book-2"]],
  ['KN-B2-P6-011:shared-system-cost-conflict-and-boundaries', ["images/figures/Entrance/PHIOS-FIGURE-RELATIONSHIP-SHARED-AUTHORITY-v1.webp","6B","book-2"]],
  ['KN-B2-P6-016:dependency-fixed-connections-and-shared-reality-ecology', ["images/figures/Entrance/PHIOS-FIGURE-RELATIONSHIP-SHARED-AUTHORITY-v1.webp","6C","book-2"]],
  ['KN-B2-P6-021:shared-responsibility-cost-and-next-generation', ["images/figures/Entrance/PHIOS-FIGURE-RELATIONSHIP-SHARED-AUTHORITY-v1.webp","6B","book-2"]],
  ['KN-B2-P6-026:long-term-relationships-parenting-and-intergenerational-runtime', ["images/hero/PHIOS-HERO-RELATIONSHIP-v2.webp","6C","book-2"]],
  ['KN-B2-P6-031:family-rhythm-emotion-and-reconfiguration', ["images/hero/PHIOS-HERO-RELATIONSHIP-v2.webp",null,null]],
  ['KN-B2-P6-036:groups-communities-shared-identity-and-reinforced-reality', ["images/figures/Entrance/PHIOS-FIGURE-RELATIONSHIP-PARTICIPANT-NETWORK-v1.webp","6D","book-2"]],
  ['KN-B2-P6-041:group-polarization-attention-belief-and-narrative', ["images/hero/PHIOS-HERO-RELATIONSHIP-v2.webp",null,null]],
  ['KN-B2-P6-046:relational-influence-suggestion-symbols-capture-and-recovery', ["images/hero/PHIOS-HERO-PERSONAL-EVIDENCE-v2.webp","6D","book-2"]],
  ['KN-B2-P6-056:shared-reality-exit-memory-collective-field-and-belief', ["images/hero/PHIOS-HERO-REALITY-CONTINUITY-v1.webp","6D","book-2"]],
  ['KN-B2-P7-003:shared-reality-narrative-emotion-identity-value', ["images/figures/Entrance/PHIOS-FIGURE-RELATIONSHIP-PARTICIPANT-NETWORK-v1.webp",null,null]],
  ['KN-B2-P7-008:collective-priority-scarcity-reward-incentive', ["images/articles/PHIOS-HERO-ARTICLES-FINANCE-ECONOMIC-SYSTEMS-v1.webp",null,null]],
  ['KN-B2-P7-013:culture-economic-runtime-value-storage-credit', ["images/articles/PHIOS-HERO-ARTICLES-FINANCE-ECONOMIC-SYSTEMS-v1.webp",null,null]],
  ['KN-B2-P7-018:finance-future-debt-capital-narrative-speculation', ["images/figures/financial/PHIOS-FIGURE-ASSETS-LIABILITIES-STRUCTURE-v2.webp",null,null]],
  ['KN-B2-P7-023:institution-information-media-platform-runtime', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp",null,null]],
  ['KN-B2-P7-028:civilization-network-infrastructure-attention-economy', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp",null,null]],
  ['KN-B2-P7-033:collective-attention-algorithm-viral-runtime', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp",null,null]],
  ['KN-B2-P7-038:civilization-acceleration-ai-attention-time-productivity', ["images/articles/PHIOS-HERO-ARTICLES-AI-SYSTEMS-v1.webp",null,null]],
  ['KN-B2-P7-043:collective-time-generation-memory-deadline-time-debt', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp",null,null]],
  ['KN-B2-P7-048:human-ai-collective-culture-value-coordination-saturation', ["images/articles/PHIOS-HERO-ARTICLES-AI-SYSTEMS-v1.webp",null,null]],
  ['KN-B2-P7-054:collective-limits-fragmentation-collapse-reconfiguration-maintenance', ["images/hero/PHIOS-HERO-REALITY-RECONSTRUCTION-v1.webp",null,null]],
  ['KN-B3-P8-101:book3-article-001', ["images/figures/Entrance/PHIOS-FIGURE-OBSERVATION-RETURN-LOOP-v1.webp","8A","book-3"]],
  ['KN-B3-P8-102:book3-article-002', ["images/hero/PHIOS-HERO-REALITY-CONTINUITY-v1.webp",null,null]],
  ['KN-B3-P8-103:book3-article-009', ["images/hero/PHIOS-HERO-REALITY-CONTINUITY-v1.webp",null,null]],
  ['KN-B3-P8-105:book3-article-003', ["images/figures/Entrance/PHIOS-FIGURE-HUMAN-SYSTEM-RESPONSIBILITY-v1.webp",null,null]],
  ['KN-B3-P8-106:book3-article-004', ["images/figures/Entrance/PHIOS-FIGURE-OBSERVATION-RETURN-LOOP-v1.webp","8A","book-3"]],
  ['KN-B3-P8-108:book3-article-010', ["images/hero/PHIOS-HERO-REALITY-CONTINUITY-v1.webp",null,null]],
  ['KN-B3-P8-110:book3-article-011', ["images/hero/PHIOS-HERO-REALITY-CONTINUITY-v1.webp",null,null]],
  ['KN-B3-P8-112:book3-article-012', ["images/hero/PHIOS-HERO-REALITY-CONTINUITY-v1.webp",null,null]],
  ['KN-B3-P8-114:book3-article-013', ["images/hero/PHIOS-HERO-REALITY-CONTINUITY-v1.webp",null,null]],
  ['KN-B3-P8-116:book3-article-014', ["images/hero/PHIOS-HERO-REALITY-CONTINUITY-v1.webp",null,null]],
  ['KN-B3-P8-118:book3-article-015', ["images/hero/PHIOS-HERO-REALITY-CONTINUITY-v1.webp",null,null]],
  ['KN-B3-P8-120:book3-article-016', ["images/hero/PHIOS-HERO-REALITY-CONTINUITY-v1.webp",null,null]],
  ['KN-B3-P8-121:book3-article-017', ["images/hero/PHIOS-HERO-REALITY-CONTINUITY-v1.webp",null,null]],
  ['KN-B3-P8-123:book3-article-018', ["images/hero/PHIOS-HERO-REALITY-CONTINUITY-v1.webp",null,null]],
  ['KN-B3-P8-125:book3-article-019', ["images/hero/PHIOS-HERO-REALITY-CONTINUITY-v1.webp",null,null]],
  ['KN-B3-P8-127:book3-article-020', ["images/articles/PHIOS-HERO-ARTICLES-BODY-RECOVERY-v1.webp",null,null]],
  ['KN-B3-P8-129:book3-article-021', ["images/articles/PHIOS-HERO-ARTICLES-BODY-RECOVERY-v1.webp",null,null]],
  ['KN-B3-P8-131:book3-article-022', ["images/articles/PHIOS-HERO-ARTICLES-BODY-RECOVERY-v1.webp","8D","book-3"]],
  ['KN-B3-P8-133:book3-article-023', ["images/articles/PHIOS-HERO-ARTICLES-BODY-RECOVERY-v1.webp",null,null]],
  ['KN-B3-P8-135:book3-article-024', ["images/articles/PHIOS-HERO-ARTICLES-BODY-RECOVERY-v1.webp",null,null]],
  ['KN-B3-P8-137:book3-article-025', ["images/articles/PHIOS-HERO-ARTICLES-BODY-RECOVERY-v1.webp",null,null]],
  ['KN-B3-P8-139:book3-article-026', ["images/figures/Entrance/PHIOS-FIGURE-OBSERVATION-RETURN-LOOP-v1.webp","8C","book-3"]],
  ['KN-B3-P8-141:book3-article-005', ["images/figures/Entrance/PHIOS-FIGURE-OBSERVATION-RETURN-LOOP-v1.webp","8C","book-3"]],
  ['KN-B3-P8-143:book3-article-027', ["images/hero/PHIOS-HERO-REALITY-CONTINUITY-v1.webp",null,null]],
  ['KN-B3-P8-145:book3-article-028', ["images/hero/PHIOS-HERO-REALITY-CONTINUITY-v1.webp","8C","book-3"]],
  ['KN-B3-P8-147:book3-article-029', ["images/figures/Entrance/PHIOS-FIGURE-OBSERVATION-RETURN-LOOP-v1.webp",null,null]],
  ['KN-B3-P8-150:book3-article-030', ["images/articles/PHIOS-HERO-ARTICLES-BODY-RECOVERY-v1.webp",null,null]],
  ['KN-B3-P8-152:book3-article-031', ["images/articles/PHIOS-HERO-ARTICLES-BODY-RECOVERY-v1.webp",null,null]],
  ['KN-B3-P8-154:book3-article-032', ["images/articles/PHIOS-HERO-ARTICLES-BODY-RECOVERY-v1.webp",null,null]],
  ['KN-B3-P8-155:book3-article-033', ["images/hero/PHIOS-HERO-PERSONAL-EVIDENCE-v2.webp","8D","book-3"]],
  ['KN-B3-P8-157:book3-article-034', ["images/figures/Entrance/PHIOS-FIGURE-HUMAN-SYSTEM-RESPONSIBILITY-v1.webp",null,null]],
  ['KN-B3-P8-159:book3-article-035', ["images/figures/Entrance/PHIOS-FIGURE-OBSERVATION-RETURN-LOOP-v1.webp","8D","book-3"]],
  ['KN-B3-P8-160:book3-article-006', ["images/hero/PHIOS-HERO-RELATIONSHIP-v2.webp",null,null]],
  ['KN-B3-P9-101:book3-article-007', ["images/hero/PHIOS-HERO-RELATIONSHIP-v2.webp",null,null]],
  ['KN-B3-P9-104:book3-article-036', ["images/hero/PHIOS-HERO-RELATIONSHIP-v2.webp","9A","book-3"]],
  ['KN-B3-P9-107:book3-article-037', ["images/hero/PHIOS-HERO-RELATIONSHIP-v2.webp",null,null]],
  ['KN-B3-P9-109:book3-article-038', ["images/articles/PHIOS-HERO-ARTICLES-FINANCE-ECONOMIC-SYSTEMS-v1.webp","9B","book-3"]],
  ['KN-B3-P9-112:book3-article-039', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp","9B","book-3"]],
  ['KN-B3-P9-116:book3-article-040', ["images/hero/PHIOS-HERO-RELATIONSHIP-v2.webp","9C","book-3"]],
  ['KN-B3-P9-119:book3-article-041', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp","9C","book-3"]],
  ['KN-B3-P9-122:book3-article-042', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp",null,null]],
  ['KN-B3-P9-124:book3-article-043', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp","9D","book-3"]],
  ['KN-B3-P9-126:book3-article-044', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp","9D","book-3"]],
  ['KN-B3-P9-130:book3-article-008', ["images/figures/Entrance/PHIOS-FIGURE-HUMAN-SYSTEM-RESPONSIBILITY-v1.webp",null,null]],
  ['KN-B3-P9-135:book3-article-045', ["images/figures/Entrance/PHIOS-FIGURE-HUMAN-SYSTEM-RESPONSIBILITY-v1.webp","9E","book-3"]],
  ['KN-B3-P9-136:book3-article-046', ["images/figures/Entrance/PHIOS-FIGURE-OBSERVATION-RETURN-LOOP-v1.webp","9E","book-3"]],
  ['KN-B3-P9-139:book3-article-047', ["images/figures/Entrance/PHIOS-FIGURE-OBSERVATION-RETURN-LOOP-v1.webp","9A","book-3"]],
  ['KN-B3-P9-142:book3-article-048', ["images/figures/Entrance/PHIOS-FIGURE-OBSERVATION-RETURN-LOOP-v1.webp","9E","book-3"]],
  ['KN-B4-P10-201:book4-article-001', ["images/figures/Entrance/PHIOS-FIGURE-REALITY-EVOLUTION-NETWORK-v1.webp",null,null]],
  ['KN-B4-P10-203:book4-article-002', ["images/articles/PHIOS-HERO-ARTICLES-EXPANSION-CAPACITY-v1.webp","10A","book-4"]],
  ['KN-B4-P10-206:book4-article-009', ["images/articles/PHIOS-HERO-ARTICLES-EXPANSION-CAPACITY-v1.webp","10A","book-4"]],
  ['KN-B4-P10-208:book4-article-010', ["images/articles/PHIOS-HERO-ARTICLES-EXPANSION-CAPACITY-v1.webp",null,null]],
  ['KN-B4-P10-210:book4-article-011', ["images/figures/Entrance/PHIOS-FIGURE-CHOICE-SPACE-CONSTRAINTS-v1.webp",null,null]],
  ['KN-B4-P10-212:book4-article-003', ["images/figures/Entrance/PHIOS-FIGURE-CHOICE-SPACE-CONSTRAINTS-v1.webp",null,null]],
  ['KN-B4-P10-215:book4-article-012', ["images/figures/Entrance/PHIOS-FIGURE-STRUCTURAL-REINFORCEMENT-EVIDENCE-v1.webp","10B","book-4"]],
  ['KN-B4-P10-217:book4-article-004', ["images/figures/Entrance/PHIOS-FIGURE-STRUCTURAL-REINFORCEMENT-EVIDENCE-v1.webp","10B","book-4"]],
  ['KN-B4-P10-221:book4-article-013', ["images/articles/PHIOS-HERO-ARTICLES-EXPANSION-CAPACITY-v1.webp",null,null]],
  ['KN-B4-P10-224:book4-article-014', ["images/articles/PHIOS-HERO-ARTICLES-EXPANSION-CAPACITY-v1.webp","10C","book-4"]],
  ['KN-B4-P10-226:book4-article-015', ["images/articles/PHIOS-HERO-ARTICLES-FINANCE-ECONOMIC-SYSTEMS-v1.webp",null,null]],
  ['KN-B4-P10-228:book4-article-016', ["images/articles/PHIOS-HERO-ARTICLES-EXPANSION-CAPACITY-v1.webp",null,null]],
  ['KN-B4-P10-230:book4-article-017', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp","10C","book-4"]],
  ['KN-B4-P10-231:book4-article-018', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp","10C","book-4"]],
  ['KN-B4-P10-233:book4-article-019', ["images/articles/PHIOS-HERO-ARTICLES-AI-SYSTEMS-v1.webp","10C","book-4"]],
  ['KN-B4-P10-235:book4-article-020', ["images/articles/PHIOS-HERO-ARTICLES-EXPANSION-CAPACITY-v1.webp","10D","book-4"]],
  ['KN-B4-P10-237:book4-article-021', ["images/hero/PHIOS-HERO-REALITY-RECONSTRUCTION-v1.webp","10D","book-4"]],
  ['KN-B4-P10-239:book4-article-022', ["images/articles/PHIOS-HERO-ARTICLES-EXPANSION-CAPACITY-v1.webp","10D","book-4"]],
  ['KN-B4-P10-241:book4-article-023', ["images/articles/PHIOS-HERO-ARTICLES-EXPANSION-CAPACITY-v1.webp","10D","book-4"]],
  ['KN-B4-P10-243:book4-article-024', ["images/articles/PHIOS-HERO-ARTICLES-EXPANSION-CAPACITY-v1.webp","10D","book-4"]],
  ['KN-B4-P10-245:book4-article-025', ["images/figures/Entrance/PHIOS-FIGURE-STRUCTURAL-REINFORCEMENT-EVIDENCE-v1.webp","10D","book-4"]],
  ['KN-B4-P10-247:book4-article-005', ["images/figures/financial/PHIOS-FIGURE-ASSETS-LIABILITIES-STRUCTURE-v2.webp",null,null]],
  ['KN-B4-P10-251:book4-article-026', ["images/figures/financial/PHIOS-FIGURE-RISK-CONSTRAINT-MAP-v2.webp","10D","book-4"]],
  ['KN-B4-P10-253:book4-article-027', ["images/figures/financial/PHIOS-FIGURE-RISK-CONSTRAINT-MAP-v2.webp",null,null]],
  ['KN-B4-P10-255:book4-article-028', ["images/figures/Entrance/PHIOS-FIGURE-CHOICE-SPACE-CONSTRAINTS-v1.webp","10E","book-4"]],
  ['KN-B4-P10-257:book4-article-029', ["images/articles/PHIOS-HERO-ARTICLES-POPULATION-MOBILITY-v1.webp",null,null]],
  ['KN-B4-P10-259:book4-article-030', ["images/articles/PHIOS-HERO-ARTICLES-POPULATION-MOBILITY-v1.webp",null,null]],
  ['KN-B4-P10-261:book4-article-031', ["images/articles/PHIOS-HERO-ARTICLES-POPULATION-MOBILITY-v1.webp",null,null]],
  ['KN-B4-P10-263:book4-article-032', ["images/hero/PHIOS-HERO-REALITY-RECONSTRUCTION-v1.webp",null,null]],
  ['KN-B4-P10-265:book4-article-033', ["images/hero/PHIOS-HERO-REALITY-RECONSTRUCTION-v1.webp",null,null]],
  ['KN-B4-P10-266:book4-article-006', ["images/articles/PHIOS-HERO-ARTICLES-AI-SYSTEMS-v1.webp",null,null]],
  ['KN-B4-P10-270:book4-article-034', ["images/articles/PHIOS-HERO-ARTICLES-AI-SYSTEMS-v1.webp","10E","book-4"]],
  ['KN-B4-P10-274:book4-article-035', ["images/hero/PHIOS-HERO-REALITY-RECONSTRUCTION-v1.webp",null,null]],
  ['KN-B4-P10-276:book4-article-036', ["images/figures/Entrance/PHIOS-FIGURE-CHOICE-SPACE-CONSTRAINTS-v1.webp",null,null]],
  ['KN-B4-P10-278:book4-article-037', ["images/articles/PHIOS-HERO-ARTICLES-CIVILIZATION-COMPARE-v1.webp","11A","book-4"]],
  ['KN-B4-P11-201:book4-article-007', ["images/articles/PHIOS-HERO-ARTICLES-CIVILIZATION-COMPARE-v1.webp","11A","book-4"]],
  ['KN-B4-P11-204:book4-article-008', ["images/articles/PHIOS-HERO-ARTICLES-CIVILIZATION-COMPARE-v1.webp","11B","book-4"]],
  ['KN-B4-P11-209:book4-article-038', ["images/articles/PHIOS-HERO-ARTICLES-CIVILIZATION-COMPARE-v1.webp","11B","book-4"]],
  ['KN-B4-P11-211:book4-article-039', ["images/articles/PHIOS-HERO-ARTICLES-EXPANSION-CAPACITY-v1.webp","11C","book-4"]],
  ['KN-B4-P11-214:book4-article-040', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp","11C","book-4"]],
  ['KN-B4-P11-216:book4-article-041', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp","11C","book-4"]],
  ['KN-B4-P11-218:book4-article-042', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp",null,null]],
  ['KN-B4-P11-221:book4-article-043', ["images/hero/PHIOS-HERO-REALITY-RECONSTRUCTION-v1.webp","11D","book-4"]],
  ['KN-B4-P11-224:book4-article-044', ["images/hero/PHIOS-HERO-REALITY-RECONSTRUCTION-v1.webp","11D","book-4"]],
  ['KN-B4-P11-227:book4-article-045', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp","11E","book-4"]],
  ['KN-B4-P11-229:book4-article-046', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp",null,null]],
  ['KN-B4-P11-231:book4-article-047', ["images/articles/PHIOS-HERO-ARTICLES-GOVERNANCE-INSTITUTIONS-v1.webp",null,null]],
  ['KN-B4-P11-233:book4-article-048', ["images/hero/PHIOS-HERO-REALITY-RECONSTRUCTION-v1.webp","11E","book-4"]],
  ['KN-B4-P11-235:book4-article-049', ["images/articles/PHIOS-HERO-ARTICLES-AI-SYSTEMS-v1.webp","11F","book-4"]],
  ['KN-B4-P11-237:book4-article-050', ["images/articles/PHIOS-HERO-ARTICLES-AI-SYSTEMS-v1.webp",null,null]],
  ['KN-B4-P11-241:book4-article-051', ["images/hero/PHIOS-HERO-REALITY-RECONSTRUCTION-v1.webp",null,null]],
  ['KN-B4-P11-243:book4-article-052', ["images/hero/PHIOS-HERO-REALITY-RECONSTRUCTION-v1.webp","11F","book-4"]],
  ['KN-B4-P11-245:book4-article-053', ["images/hero/PHIOS-HERO-REALITY-RECONSTRUCTION-v1.webp",null,null]],
  ['KN-B4-P12-047:book5-civilizations-and-states', ["images/articles/PHIOS-HERO-ARTICLES-CIVILIZATION-COMPARE-v1.webp","12A","book-5"]],
  ['KN-B4-P12-049:book5-civilization-scales', ["images/articles/PHIOS-HERO-ARTICLES-CIVILIZATION-COMPARE-v1.webp","12A","book-5"]],
  ['KN-B4-P12-049:book5-settlement-and-cities', ["images/articles/PHIOS-HERO-ARTICLES-CIVILIZATION-COMPARE-v1.webp","12C","book-5"]],
  ['KN-B4-P12-050:book5-civilization-continuity', ["images/articles/PHIOS-HERO-ARTICLES-CIVILIZATION-COMPARE-v1.webp",null,null]],
  ['KN-B4-P12-051:book5-classical-worlds', ["images/civilization-atlas/cases/VIS-CIV-CA-T06-01-HERO.webp","12D","book-5"]],
  ['KN-B4-P12-051:book5-comparing-civilizations', ["images/articles/PHIOS-HERO-ARTICLES-CIVILIZATION-COMPARE-v1.webp","12A","book-5"]],
  ['KN-B4-P12-059:book5-black-death-and-reorganization', ["images/articles/PHIOS-HERO-ARTICLES-POPULATION-MOBILITY-v1.webp","11E","book-4"]],
  ['KN-B4-P12-059:book5-industrial-threshold', ["images/civilization-atlas/cases/VIS-CIV-CA-T13-01-HERO.webp","12E","book-5"]],
  ['KN-B4-P12-059:book5-paths-of-reform', ["images/civilization-atlas/cases/VIS-CIV-CA-T13-02-HERO.webp","12F","book-5"]],
  ['KN-B4-P12-060:book5-contingency-and-paths', ["images/articles/PHIOS-HERO-ARTICLES-CIVILIZATION-COMPARE-v1.webp","12B","book-5"]],
  ['KN-B4-P12-060:book5-geography-water-food', ["images/articles/PHIOS-HERO-ARTICLES-ENVIRONMENT-RESOURCES-v1.webp","12B","book-5"]],
  ['KN-B4-P12-060:book5-multiple-modernities', ["images/articles/PHIOS-HERO-ARTICLES-CIVILIZATION-COMPARE-v1.webp","12F","book-5"]],
  ['KN-B4-P12-060:book5-unequal-modernities', ["images/articles/PHIOS-HERO-ARTICLES-CIVILIZATION-COMPARE-v1.webp","12F","book-5"]],
  ['KN-B4-P12-061:book5-early-civilization-paths', ["images/civilization-atlas/cases/VIS-CIV-CA-T02-05-HERO.webp",null,null]],
  ['KN-B4-P12-061:book5-industrial-divergence', ["images/civilization-atlas/cases/VIS-CIV-CA-T13-01-HERO.webp","12E","book-5"]],
  ['KN-B4-P12-061:book5-river-civilizations', ["images/civilization-atlas/cases/VIS-CIV-CA-T02-03-HERO.webp","12C","book-5"]],
  ['KN-B4-P12-063:book5-iron-and-empires', ["images/civilization-atlas/cases/VIS-CIV-CA-T04-01-HERO.webp",null,null]],
  ['KN-B4-P12-063:book5-mongol-connections', ["images/civilization-atlas/cases/VIS-CIV-CA-T10-01-HERO.webp","11C","book-4"]],
  ['KN-B4-P12-063:book5-oceanic-connections', ["images/civilization-atlas/cases/VIS-CIV-CA-T12-02-HERO.webp","11A","book-4"]],
  ['KN-B4-P12-064:book5-colonial-order', ["images/civilization-atlas/cases/VIS-CIV-CA-T12-01-HERO.webp","11C","book-4"]],
  ['KN-B4-P12-064:book5-industrial-organization', ["images/civilization-atlas/cases/VIS-CIV-CA-T13-01-HERO.webp","12E","book-5"]],
  ['KN-B4-P12-064:book5-modern-states-and-empires', ["images/articles/PHIOS-HERO-ARTICLES-INDUSTRY-TRADE-v1.webp","12F","book-5"]],
  ['KN-B4-P12-064:book5-qin-han-coordination', ["images/civilization-atlas/cases/VIS-CIV-CA-T06-01-HERO.webp","12D","book-5"]],
  ['KN-B4-P12-064:book5-religious-continuity', ["images/articles/PHIOS-HERO-ARTICLES-CULTURE-PUBLIC-LIFE-v1.webp",null,null]],
  ['KN-B4-P12-064:book5-roman-expansion', ["images/civilization-atlas/cases/VIS-CIV-CA-T06-02-HERO.webp","12D","book-5"]],
  ['KN-B4-P12-064:book5-sumerian-cities', ["images/civilization-atlas/cases/VIS-CIV-CA-T02-01-HERO.webp","12C","book-5"]],
  ['KN-B4-P12-065:book5-silver-and-global-connections', ["images/civilization-atlas/cases/VIS-CIV-CA-T11-01-HERO.webp",null,null]],
  ['KN-B4-P12-065:book5-song-china', ["images/civilization-atlas/cases/VIS-CIV-CA-T09-01-HERO.webp","11A","book-4"]],
  ['KN-B4-P12-066:book5-influence-beyond-territory', ["images/civilization-atlas/cases/VIS-CIV-CA-T04-02-HERO.webp",null,null]],
  ['KN-B4-P12-066:book5-religious-networks', ["images/articles/PHIOS-HERO-ARTICLES-CULTURE-PUBLIC-LIFE-v1.webp",null,null]],
  ['KN-B4-P12-067:book5-distance-language-memory', ["images/articles/PHIOS-HERO-ARTICLES-CULTURE-PUBLIC-LIFE-v1.webp",null,null]],
  ['KN-B4-P12-067:book5-translation-and-knowledge', ["images/civilization-atlas/cases/VIS-CIV-CA-T08-06-HERO.webp",null,null]],
  ['KN-B4-P12-069:book5-bronze-age-networks', ["images/civilization-atlas/cases/VIS-CIV-CA-T03-05-HERO.webp",null,null]],
  ['KN-B4-P12-069:book5-continental-networks', ["images/articles/PHIOS-HERO-ARTICLES-CIVILIZATION-COMPARE-v1.webp",null,null]],
  ['KN-B4-P12-069:book5-ocean-and-desert-networks', ["images/civilization-atlas/cases/VIS-CIV-CA-T08-04-HERO.webp","11A","book-4"]],
  ['KN-B4-P12-069:book5-tang-and-abbasid', ["images/civilization-atlas/cases/VIS-CIV-CA-T08-01-HERO.webp","11C","book-4"]],
  ['KN-B4-P12-071:book5-american-conquests', ["images/civilization-atlas/cases/VIS-CIV-CA-T11-04-HERO.webp","11E","book-4"]],
  ['KN-B4-P12-073:book5-energy-population-disease', ["images/articles/PHIOS-HERO-ARTICLES-POPULATION-MOBILITY-v1.webp","12B","book-5"]],
  ['KN-B4-P12-079:book5-byzantine-succession', ["images/civilization-atlas/cases/VIS-CIV-CA-T09-03-HERO.webp","11E","book-4"]],
  ['KN-B4-P12-079:book5-complexity-beyond-unity', ["images/civilization-atlas/cases/VIS-CIV-CA-T06-03-HERO.webp","12D","book-5"]],
  ['KN-B4-P12-084:book5-columbian-exchange', ["images/articles/PHIOS-HERO-ARTICLES-CIVILIZATION-COMPARE-v1.webp","11A","book-4"]],
  ['KN-B4-P12-084:book5-greek-world', ["images/civilization-atlas/cases/VIS-CIV-CA-T05-02-HERO.webp",null,null]],
  ['KN-PREFACE-001:ai-formation-from-civilizational-capability', ["images/articles/PHIOS-HERO-ARTICLES-AI-SYSTEMS-v1.webp",null,null]],
  ['KN-PREFACE-002:why-more-capability-does-not-guarantee-direction-or-stability', ["images/figures/Entrance/PHIOS-FIGURE-HUMAN-SYSTEM-RESPONSIBILITY-v1.webp",null,null]],
  ['KN-PREFACE-004:why-phi-os-is-needed', ["images/hero/PHIOS-HERO-REALITY-ENTRY-v1.webp",null,null]],
  ['KN-PREFACE-008:why-reality-is-harder-to-understand-speed-cost-and-reality-grammar', ["images/figures/Entrance/PHIOS-FIGURE-EVIDENCE-INTERPRETATION-NETWORK-v1.webp","0A","book-1"]],
  ['KN-PREFACE-010:why-explanation-does-not-equal-understanding', ["images/figures/Entrance/PHIOS-FIGURE-EVIDENCE-INTERPRETATION-NETWORK-v1.webp","14E","book-7"]],
  ['KN-PREFACE-013:why-navigation-begins-with-reality-position', ["images/figures/Entrance/PHIOS-FIGURE-DIRECTION-POSITION-NETWORK-v1.webp","14I","book-7"]],
]);
const mediaOrigin = 'https://pub-1967bc5812ee4164b19a806fb1427021.r2.dev/';

function matchesArticleMedia(asset, nodeCode, locale, slug) {
  const pair = articleMedia.get(nodeCode + ':' + slug);
  if (!pair || !['zh-Hans', 'en'].includes(locale) || asset.locale !== locale) return false;
  const [hero, figure, book] = pair;
  if (asset.assetType === 'hero_illustration') {
    const path = typeof hero === 'string' ? hero : hero[locale];
    return !!path && asset.assetCode === 'HERO:' + nodeCode && asset.publicSrc === mediaOrigin + path;
  }
  if (!figure || !book) return false;
  const language = locale === 'en' ? 'en/' : '';
  return asset.assetType === 'mechanism_diagram' &&
    asset.assetCode === 'FIG:OWNER-R1:' + figure &&
    asset.publicSrc === mediaOrigin + 'images/figures/books/' + book + '/' + language + figure + '.webp';
}

function positiveInteger(value) {
  return Number.isInteger(value) && value > 0 && value <= 10000;
}

export function isSafePublicAssetPath(value) {
  return (
    typeof value === 'string' &&
    SAFE_ASSET_PATH.test(value) &&
    !value.includes('..') &&
    !value.startsWith('//')
  );
}

// Only an article with its exact registered media can use the remote media path.
const admittedPairs = new WeakMap();
const illustratedHeaders = new WeakMap();

export function bindIllustratedArticle(article) {
  const { visualAssets, hero, nodeCode, locale, slug } = article;
  if (!hero?.subtitle || !hero.assetCode?.startsWith('HERO:')) return false;
  if (!articleMedia.has(nodeCode + ':' + slug)) {
    throw new ArticleRenderError(ARTICLE_RENDER_ERROR_CODES.ASSET_UNAVAILABLE, nodeCode);
  }
  const [, figure] = articleMedia.get(nodeCode + ':' + slug);
  const diagrams = article.sections.flatMap(section =>
    (section.blocks || []).filter(block => block.type === 'figure'));
  if (!Array.isArray(visualAssets) || visualAssets.length !== (figure ? 2 : 1) ||
      diagrams.length !== (figure ? 1 : 0) ||
      (figure && diagrams[0].assetCode !== 'FIG:OWNER-R1:' + figure) ||
      !visualAssets.every(asset => asset?.publicProjection === true &&
        matchesArticleMedia(asset, nodeCode, locale, slug)) ||
      !visualAssets.some(asset => asset.assetCode === hero.assetCode &&
        asset.assetType === 'hero_illustration') ||
      (figure && !visualAssets.some(asset => asset.assetType === 'mechanism_diagram'))) {
    throw new ArticleRenderError(ARTICLE_RENDER_ERROR_CODES.ASSET_UNAVAILABLE, nodeCode);
  }
  admittedPairs.set(visualAssets, { nodeCode, locale, slug });
  const heroAsset = visualAssets.find(asset => asset.assetCode === hero.assetCode);
  illustratedHeaders.set(heroAsset, {
    title: article.title,
    locale: article.locale,
    sections: article.sections,
    subtitle: hero.subtitle,
    lead: hero.lead,
    summary: article.summary,
    anchors: article.conclusionAnchors || [],
    figure,
    focus: hero.focus,
    furtherReading: article.furtherReading,
    legacyAnchors: article.legacyAnchors || []
  });
  return true;
}

// The customer surface receives only reading copy associated with this picture.
export function illustratedHeaderFor(picture) {
  return illustratedHeaders.get(picture);
}

function admittedSource(asset, pair) {
  if (/^(HERO:(?:KN|ART)-|FIG:OWNER-R1:)/.test(asset.assetCode)) {
    return !!pair && matchesArticleMedia(asset, pair.nodeCode, pair.locale, pair.slug);
  }
  return isSafePublicAssetPath(asset.publicSrc) ||
    (asset.resolver === 'UNIFIED_PUBLIC_VISUAL' && /^VIS-CIV-[A-Z0-9_-]+$/.test(asset.assetCode));
}

export function resolvePublishedVisualAsset(
  visualAssets,
  assetCode,
  { required = true } = {}
) {
  const asset = Array.isArray(visualAssets)
    ? visualAssets.find(candidate => (
      candidate?.assetCode === assetCode &&
      candidate?.publicProjection === true
    ))
    : null;

  const valid = (
    asset &&
    PUBLIC_VISUAL_TYPES.has(asset.assetType) &&
    admittedSource(asset, admittedPairs.get(visualAssets)) &&
    typeof asset.altText === 'string' &&
    asset.altText.trim() &&
    positiveInteger(asset.width) &&
    positiveInteger(asset.height)
  );

  if (!valid && required) {
    throw new ArticleRenderError(
      ARTICLE_RENDER_ERROR_CODES.ASSET_UNAVAILABLE,
      assetCode || 'missing_asset_code'
    );
  }

  return valid ? asset : null;
}

export function createPublishedPicture(
  documentRef,
  asset,
  {
    altText = '',
    className = '',
    eager = false
  } = {}
) {
  const picture = documentRef.createElement('picture');
  if (className) {
    picture.className = className;
  }

  const image = documentRef.createElement('img');
  if (asset.publicSrc) image.setAttribute('src', asset.publicSrc);
  image.setAttribute('alt', altText || asset.altText);
  image.setAttribute('width', String(asset.width));
  image.setAttribute('height', String(asset.height));
  image.setAttribute('loading', eager ? 'eager' : 'lazy');
  image.setAttribute('decoding', 'async');
  picture.append(image);
  const header = illustratedHeaders.get(asset);
  if (header) illustratedHeaders.set(picture, header);
  if (asset.resolver === 'UNIFIED_PUBLIC_VISUAL') {
    const holder = documentRef.createElement('div');
    holder.className = 'knowledge-resolved-visual';
    const status = documentRef.createElement('p');
    status.textContent = asset.caption || asset.altText;
    holder.append(picture, status);
    const failed = () => {picture.hidden=true;holder.dataset.assetStatus='unavailable';};
    image.addEventListener('error', failed, {once:true});
    void resolveUnifiedPublicVisual(asset.assetCode, {surface:'ARTICLE',locale:asset.locale}).then(result => {
      if (!result.renderable) return failed();
      image.addEventListener('load', () => {
        holder.dataset.assetStatus='ready';status.hidden=true;
        const button = documentRef.createElement('button');
        button.type='button';button.className='public-button public-button--secondary';button.textContent=asset.locale==='zh-Hans'?'展开图片':'Expand image';
        button.setAttribute('aria-label',button.textContent+' · '+asset.altText);
        button.addEventListener('click', () => {
          const dialog=documentRef.createElement('dialog');dialog.className='knowledge-visual-dialog';
          const close=documentRef.createElement('button');close.type='button';close.className='public-button public-button--secondary';close.textContent=asset.locale==='zh-Hans'?'关闭图片':'Close image';
          const expanded=image.cloneNode();expanded.loading='eager';
          const caption=documentRef.createElement('p');caption.textContent=asset.caption||asset.altText;
          dialog.setAttribute('aria-label',asset.altText);dialog.append(close,expanded,caption);documentRef.body.append(dialog);
          close.addEventListener('click',()=>dialog.close());
          dialog.addEventListener('close',()=>{dialog.remove();button.focus();},{once:true});
          dialog.showModal();close.focus();
        });
        holder.append(button);
      }, {once:true});
      image.src = result.src;
    }).catch(failed);
    return holder;
  }
  return picture;
}
