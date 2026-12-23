// Public reading copy for frozen publication inputs. The existing publication
// loader and renderer retain identity, SEO, navigation and source authority.
const root = '/content/knowledge/public/successors/articles-editorial-r1/';
const parts = new Map([
  ['J-A1', 'institutions-j-m'],
  ['J-A2', 'institutions-j-m'],
  ['J-A3', 'institutions-j-m'],
  ['J-A4', 'institutions-j-m'],
  ['J-A5', 'institutions-j-m'],
  ['J-A6', 'institutions-j-m'],
  ['J-A7', 'institutions-j-m'],
  ['K-A1', 'institutions-j-m'],
  ['K-A2', 'institutions-j-m'],
  ['K-A3', 'institutions-j-m'],
  ['K-A4', 'institutions-j-m'],
  ['K-A5', 'institutions-j-m'],
  ['K-A6', 'institutions-j-m'],
  ['K-A7', 'institutions-j-m'],
  ['L-A1', 'institutions-j-m'],
  ['L-A2', 'institutions-j-m'],
  ['L-A3', 'institutions-j-m'],
  ['L-A4', 'institutions-j-m'],
  ['L-A5', 'institutions-j-m'],
  ['L-A6', 'institutions-j-m'],
  ['L-A7', 'institutions-j-m'],
  ['M-A1', 'institutions-j-m'],
  ['M-A2', 'institutions-j-m'],
  ['M-A3', 'institutions-j-m'],
  ['M-A4', 'institutions-j-m'],
  ['M-A5', 'institutions-j-m'],
  ['M-A6', 'institutions-j-m'],
  ['M-A7', 'institutions-j-m'],
  ['N-A1', 'institutions-n-q'],
  ['N-A2', 'institutions-n-q'],
  ['N-A3', 'institutions-n-q'],
  ['N-A4', 'institutions-n-q'],
  ['N-A5', 'institutions-n-q'],
  ['N-A6', 'institutions-n-q'],
  ['N-A7', 'institutions-n-q'],
  ['N-A8', 'institutions-n-q'],
  ['O-A1', 'institutions-n-q'],
  ['O-A2', 'institutions-n-q'],
  ['O-A3', 'institutions-n-q'],
  ['O-A4', 'institutions-n-q'],
  ['O-A5', 'institutions-n-q'],
  ['O-A6', 'institutions-n-q'],
  ['O-A7', 'institutions-n-q'],
  ['O-A8', 'institutions-n-q'],
  ['P-A1', 'institutions-n-q'],
  ['P-A2', 'institutions-n-q'],
  ['P-A3', 'institutions-n-q'],
  ['P-A4', 'institutions-n-q'],
  ['P-A5', 'institutions-n-q'],
  ['P-A6', 'institutions-n-q'],
  ['P-A7', 'institutions-n-q'],
  ['P-A8', 'institutions-n-q'],
  ['Q-A1', 'institutions-n-q'],
  ['Q-A2', 'institutions-n-q'],
  ['Q-A3', 'institutions-n-q'],
  ['Q-A4', 'institutions-n-q'],
  ['Q-A5', 'institutions-n-q'],
  ['Q-A6', 'institutions-n-q'],
  ['Q-A7', 'institutions-n-q'],
  ['Q-A8', 'institutions-n-q'],
  ['R-A1', 'institutions-r-u'],
  ['R-A2', 'institutions-r-u'],
  ['R-A3', 'institutions-r-u'],
  ['R-A4', 'institutions-r-u'],
  ['R-A5', 'institutions-r-u'],
  ['R-A6', 'institutions-r-u'],
  ['R-A7', 'institutions-r-u'],
  ['R-A8', 'institutions-r-u'],
  ['S-A1', 'institutions-r-u'],
  ['S-A2', 'institutions-r-u'],
  ['S-A3', 'institutions-r-u'],
  ['S-A4', 'institutions-r-u'],
  ['S-A5', 'institutions-r-u'],
  ['S-A6', 'institutions-r-u'],
  ['S-A7', 'institutions-r-u'],
  ['S-A8', 'institutions-r-u'],
  ['T-A1', 'institutions-r-u'],
  ['T-A2', 'institutions-r-u'],
  ['T-A3', 'institutions-r-u'],
  ['T-A4', 'institutions-r-u'],
  ['T-A5', 'institutions-r-u'],
  ['T-A6', 'institutions-r-u'],
  ['T-A7', 'institutions-r-u'],
  ['T-A8', 'institutions-r-u'],
  ['U-A1', 'institutions-r-u'],
  ['U-A2', 'institutions-r-u'],
  ['U-A3', 'institutions-r-u'],
  ['U-A4', 'institutions-r-u'],
  ['U-A5', 'institutions-r-u'],
  ['U-A6', 'institutions-r-u'],
  ['U-A7', 'institutions-r-u'],
  ['U-A8', 'institutions-r-u'],
  ['V-A1', 'institutions-v-y'],
  ['V-A2', 'institutions-v-y'],
  ['V-A3', 'institutions-v-y'],
  ['V-A4', 'institutions-v-y'],
  ['V-A5', 'institutions-v-y'],
  ['V-A6', 'institutions-v-y'],
  ['V-A7', 'institutions-v-y'],
  ['V-A8', 'institutions-v-y'],
  ['W-A1', 'institutions-v-y'],
  ['W-A2', 'institutions-v-y'],
  ['W-A3', 'institutions-v-y'],
  ['W-A4', 'institutions-v-y'],
  ['W-A5', 'institutions-v-y'],
  ['W-A6', 'institutions-v-y'],
  ['W-A7', 'institutions-v-y'],
  ['W-A8', 'institutions-v-y'],
  ['X-ARTICLE-AUTO', 'institutions-v-y'],
  ['X-ARTICLE-CHEMICAL', 'institutions-v-y'],
  ['X-ARTICLE-DIGITAL', 'institutions-v-y'],
  ['X-ARTICLE-MINING', 'institutions-v-y'],
  ['X-ARTICLE-RESEARCH', 'institutions-v-y'],
  ['X-ARTICLE-STEEL', 'institutions-v-y'],
  ['X-ARTICLE-TEXTILE', 'institutions-v-y'],
  ['X-ARTICLE-UTILITIES', 'institutions-v-y'],
  ['Y-A01', 'institutions-v-y'],
  ['Y-A02', 'institutions-v-y'],
  ['Y-A03', 'institutions-v-y'],
  ['Y-A04', 'institutions-v-y'],
  ['Y-A05', 'institutions-v-y'],
  ['Y-A06', 'institutions-v-y'],
  ['Y-A07', 'institutions-v-y'],
  ['Y-A08', 'institutions-v-y'],
  ['ai-formation-from-civilizational-capability', 'book-1-p0'],
  ['body-becomes-layered-and-finite-reality-carrier', 'book-1-p4'],
  ['book3-article-001', 'book-3-p8'],
  ['book3-article-002', 'book-3-p8'],
  ['book3-article-003', 'book-3-p8'],
  ['book3-article-004', 'book-3-p8'],
  ['book3-article-005', 'book-3-p8'],
  ['book3-article-006', 'book-3-p8'],
  ['book3-article-007', 'book-3-p9'],
  ['book3-article-008', 'book-3-p9'],
  ['book3-article-009', 'book-3-p8'],
  ['book3-article-010', 'book-3-p8'],
  ['book3-article-011', 'book-3-p8'],
  ['book3-article-012', 'book-3-p8'],
  ['book3-article-013', 'book-3-p8'],
  ['book3-article-014', 'book-3-p8'],
  ['book3-article-015', 'book-3-p8'],
  ['book3-article-016', 'book-3-p8'],
  ['book3-article-017', 'book-3-p8'],
  ['book3-article-018', 'book-3-p8'],
  ['book3-article-019', 'book-3-p8'],
  ['book3-article-020', 'book-3-p8'],
  ['book3-article-021', 'book-3-p8'],
  ['book3-article-022', 'book-3-p8'],
  ['book3-article-023', 'book-3-p8'],
  ['book3-article-024', 'book-3-p8'],
  ['book3-article-025', 'book-3-p8'],
  ['book3-article-026', 'book-3-p8'],
  ['book3-article-027', 'book-3-p8'],
  ['book3-article-028', 'book-3-p8'],
  ['book3-article-029', 'book-3-p8'],
  ['book3-article-030', 'book-3-p8'],
  ['book3-article-031', 'book-3-p8'],
  ['book3-article-032', 'book-3-p8'],
  ['book3-article-033', 'book-3-p8'],
  ['book3-article-034', 'book-3-p8'],
  ['book3-article-035', 'book-3-p8'],
  ['book3-article-036', 'book-3-p9'],
  ['book3-article-037', 'book-3-p9'],
  ['book3-article-038', 'book-3-p9'],
  ['book3-article-039', 'book-3-p9'],
  ['book3-article-040', 'book-3-p9'],
  ['book3-article-041', 'book-3-p9'],
  ['book3-article-042', 'book-3-p9'],
  ['book3-article-043', 'book-3-p9'],
  ['book3-article-044', 'book-3-p9'],
  ['book3-article-045', 'book-3-p9'],
  ['book3-article-046', 'book-3-p9'],
  ['book3-article-047', 'book-3-p9'],
  ['book3-article-048', 'book-3-p9'],
  ['book4-article-001', 'book-4-p10'],
  ['book4-article-002', 'book-4-p10'],
  ['book4-article-003', 'book-4-p10'],
  ['book4-article-004', 'book-4-p10'],
  ['book4-article-005', 'book-4-p10'],
  ['book4-article-006', 'book-4-p10'],
  ['book4-article-007', 'book-4-p11'],
  ['book4-article-008', 'book-4-p11'],
  ['book4-article-009', 'book-4-p10'],
  ['book4-article-010', 'book-4-p10'],
  ['book4-article-011', 'book-4-p10'],
  ['book4-article-012', 'book-4-p10'],
  ['book4-article-013', 'book-4-p10'],
  ['book4-article-014', 'book-4-p10'],
  ['book4-article-015', 'book-4-p10'],
  ['book4-article-016', 'book-4-p10'],
  ['book4-article-017', 'book-4-p10'],
  ['book4-article-018', 'book-4-p10'],
  ['book4-article-019', 'book-4-p10'],
  ['book4-article-020', 'book-4-p10'],
  ['book4-article-021', 'book-4-p10'],
  ['book4-article-022', 'book-4-p10'],
  ['book4-article-023', 'book-4-p10'],
  ['book4-article-024', 'book-4-p10'],
  ['book4-article-025', 'book-4-p10'],
  ['book4-article-026', 'book-4-p10'],
  ['book4-article-027', 'book-4-p10'],
  ['book4-article-028', 'book-4-p10'],
  ['book4-article-029', 'book-4-p10'],
  ['book4-article-030', 'book-4-p10'],
  ['book4-article-031', 'book-4-p10'],
  ['book4-article-032', 'book-4-p10'],
  ['book4-article-033', 'book-4-p10'],
  ['book4-article-034', 'book-4-p10'],
  ['book4-article-035', 'book-4-p10'],
  ['book4-article-036', 'book-4-p10'],
  ['book4-article-037', 'book-4-p10'],
  ['book4-article-038', 'book-4-p11'],
  ['book4-article-039', 'book-4-p11'],
  ['book4-article-040', 'book-4-p11'],
  ['book4-article-041', 'book-4-p11'],
  ['book4-article-042', 'book-4-p11'],
  ['book4-article-043', 'book-4-p11'],
  ['book4-article-044', 'book-4-p11'],
  ['book4-article-045', 'book-4-p11'],
  ['book4-article-046', 'book-4-p11'],
  ['book4-article-047', 'book-4-p11'],
  ['book4-article-048', 'book-4-p11'],
  ['book4-article-049', 'book-4-p11'],
  ['book4-article-050', 'book-4-p11'],
  ['book4-article-051', 'book-4-p11'],
  ['book4-article-052', 'book-4-p11'],
  ['book4-article-053', 'book-4-p11'],
  ['book5-american-conquests', 'book-5-p12'],
  ['book5-black-death-and-reorganization', 'book-5-p12'],
  ['book5-bronze-age-networks', 'book-5-p12'],
  ['book5-byzantine-succession', 'book-5-p12'],
  ['book5-civilization-continuity', 'book-5-p12'],
  ['book5-civilization-scales', 'book-5-p12'],
  ['book5-civilizations-and-states', 'book-5-p12'],
  ['book5-classical-worlds', 'book-5-p12'],
  ['book5-colonial-order', 'book-5-p12'],
  ['book5-columbian-exchange', 'book-5-p12'],
  ['book5-comparing-civilizations', 'book-5-p12'],
  ['book5-complexity-beyond-unity', 'book-5-p12'],
  ['book5-continental-networks', 'book-5-p12'],
  ['book5-contingency-and-paths', 'book-5-p12'],
  ['book5-distance-language-memory', 'book-5-p12'],
  ['book5-early-civilization-paths', 'book-5-p12'],
  ['book5-energy-population-disease', 'book-5-p12'],
  ['book5-geography-water-food', 'book-5-p12'],
  ['book5-greek-world', 'book-5-p12'],
  ['book5-industrial-divergence', 'book-5-p12'],
  ['book5-industrial-organization', 'book-5-p12'],
  ['book5-industrial-threshold', 'book-5-p12'],
  ['book5-influence-beyond-territory', 'book-5-p12'],
  ['book5-iron-and-empires', 'book-5-p12'],
  ['book5-modern-states-and-empires', 'book-5-p12'],
  ['book5-mongol-connections', 'book-5-p12'],
  ['book5-multiple-modernities', 'book-5-p12'],
  ['book5-ocean-and-desert-networks', 'book-5-p12'],
  ['book5-oceanic-connections', 'book-5-p12'],
  ['book5-paths-of-reform', 'book-5-p12'],
  ['book5-qin-han-coordination', 'book-5-p12'],
  ['book5-religious-continuity', 'book-5-p12'],
  ['book5-religious-networks', 'book-5-p12'],
  ['book5-river-civilizations', 'book-5-p12'],
  ['book5-roman-expansion', 'book-5-p12'],
  ['book5-settlement-and-cities', 'book-5-p12'],
  ['book5-silver-and-global-connections', 'book-5-p12'],
  ['book5-song-china', 'book-5-p12'],
  ['book5-sumerian-cities', 'book-5-p12'],
  ['book5-tang-and-abbasid', 'book-5-p12'],
  ['book5-translation-and-knowledge', 'book-5-p12'],
  ['book5-unequal-modernities', 'book-5-p12'],
  ['book6-africa-latin-america-nonalignment', 'book-6-p13'],
  ['book6-borders-revolution-soviet-runtime', 'book-6-p13'],
  ['book6-carrier-migration-projection-thresholds', 'book-6-p13'],
  ['book6-connection-mobility-future-capacity', 'book-6-p13'],
  ['book6-decolonization-borders-india', 'book-6-p13'],
  ['book6-developmentalism-industrialization-outcomes', 'book-6-p13'],
  ['book6-environment-work-income', 'book-6-p13'],
  ['book6-expansion-future-atlas', 'book-6-p13'],
  ['book6-finance-multinationals-computers', 'book-6-p13'],
  ['book6-globalization-containerization-oil', 'book-6-p13'],
  ['book6-health-happiness-security', 'book-6-p13'],
  ['book6-housing-time-work-pressure', 'book-6-p13'],
  ['book6-internet-supply-chains-global-cities', 'book-6-p13'],
  ['book6-interwar-economy-crisis-mobilization', 'book-6-p13'],
  ['book6-japan-east-asia-cold-war', 'book-6-p13'],
  ['book6-migration-platforms-systemic-risk', 'book-6-p13'],
  ['book6-network-platform-ai-infrastructure', 'book-6-p13'],
  ['book6-south-asia-southeast-asia-middle-east', 'book-6-p13'],
  ['book6-soviet-bloc-and-china', 'book-6-p13'],
  ['book6-speed-cost-threshold', 'book-6-p13'],
  ['book6-stage-capacity-alignment-resilience', 'book-6-p13'],
  ['book6-succession-reform-revolution', 'book-6-p13'],
  ['book6-un-reconstruction-european-integration', 'book-6-p13'],
  ['book6-us-system-bretton-woods-dollar', 'book-6-p13'],
  ['book6-war-crisis-external-pressure', 'book-6-p13'],
  ['book6-what-is-reconfiguration', 'book-6-p13'],
  ['book6-world-war-one-and-empires', 'book-6-p13'],
  ['book6-world-war-two-genocide-nuclear-age', 'book-6-p13'],
  ['civilization-acceleration-ai-attention-time-productivity', 'book-2-p7'],
  ['civilization-network-infrastructure-attention-economy', 'book-2-p7'],
  ['collective-attention-algorithm-viral-runtime', 'book-2-p7'],
  ['collective-limits-fragmentation-collapse-reconfiguration-maintenance', 'book-2-p7'],
  ['collective-priority-scarcity-reward-incentive', 'book-2-p7'],
  ['collective-time-generation-memory-deadline-time-debt', 'book-2-p7'],
  ['culture-economic-runtime-value-storage-credit', 'book-2-p7'],
  ['decision-choice-and-internal-conflict', 'book-2-p5'],
  ['dependency-fixed-connections-and-shared-reality-ecology', 'book-2-p6'],
  ['direction-position-and-coordinates-form-navigation', 'book-1-p1'],
  ['family-rhythm-emotion-and-reconfiguration', 'book-2-p6'],
  ['finance-future-debt-capital-narrative-speculation', 'book-2-p7'],
  ['from-fields-to-interfaces-how-structures-expand-into-synthetic-reality', 'book-1-p1'],
  ['from-foundational-questions-to-capabilities-and-runtime-drives', 'book-1-p3'],
  ['from-human-ai-co-projection-to-time-direction-and-reality-grammar', 'book-1-p2'],
  ['group-polarization-attention-belief-and-narrative', 'book-2-p6'],
  ['groups-communities-shared-identity-and-reinforced-reality', 'book-2-p6'],
  ['how-a-conscious-runtime-ends-and-where-ai-differs', 'book-2-p5'],
  ['how-coordinates-eight-motions-and-activation-windows-organize-change', 'book-1-p3'],
  ['how-experienced-worlds-are-projected-compressed-and-given-meaning', 'book-1-p2'],
  ['how-reality-enters-life-through-carriers-senses-and-cognitive-entry', 'book-1-p4'],
  ['how-reality-moves-from-difference-to-navigable-structure', 'book-1-p1'],
  ['how-shared-reality-forms-through-synchronization-and-connection', 'book-2-p6'],
  ['how-structure-position-and-shared-projection-create-different-realities', 'book-1-p2'],
  ['human-ai-collective-culture-value-coordination-saturation', 'book-2-p7'],
  ['identity-feedback-correction-and-experience-update', 'book-2-p5'],
  ['infinite-reality-compresses-into-finite-problems', 'book-1-p3'],
  ['initial-state-triggers-embeds-coordinates-and-stabilizes', 'book-1-p4'],
  ['institution-E-ARTICLE-CLIMATE', 'institutions-a-e'],
  ['institution-E-ARTICLE-ENERGY', 'institutions-a-e'],
  ['institution-E-ARTICLE-FINANCE', 'institutions-a-e'],
  ['institution-E-ARTICLE-INTERNET', 'institutions-a-e'],
  ['institution-E-ARTICLE-IP', 'institutions-a-e'],
  ['institution-E-ARTICLE-TRANSPORT', 'institutions-a-e'],
  ['institution-F-ARTICLE-ASSURANCE', 'institutions-f-i'],
  ['institution-F-ARTICLE-MALAYSIA', 'institutions-f-i'],
  ['institution-F-ARTICLE-MEASUREMENT', 'institutions-f-i'],
  ['institution-F-ARTICLE-OIL', 'institutions-f-i'],
  ['institution-F-ARTICLE-RAIL', 'institutions-f-i'],
  ['institution-F-ARTICLE-ROAD', 'institutions-f-i'],
  ['institution-G-A1', 'institutions-f-i'],
  ['institution-G-A2', 'institutions-f-i'],
  ['institution-G-A3', 'institutions-f-i'],
  ['institution-G-A4', 'institutions-f-i'],
  ['institution-G-A5', 'institutions-f-i'],
  ['institution-G-A6', 'institutions-f-i'],
  ['institution-H-A1', 'institutions-f-i'],
  ['institution-H-A2', 'institutions-f-i'],
  ['institution-H-A3', 'institutions-f-i'],
  ['institution-H-A4', 'institutions-f-i'],
  ['institution-H-A5', 'institutions-f-i'],
  ['institution-H-A6', 'institutions-f-i'],
  ['institution-H-A7', 'institutions-f-i'],
  ['institution-I-A1', 'institutions-f-i'],
  ['institution-I-A2', 'institutions-f-i'],
  ['institution-I-A3', 'institutions-f-i'],
  ['institution-I-A4', 'institutions-f-i'],
  ['institution-I-A5', 'institutions-f-i'],
  ['institution-I-A6', 'institutions-f-i'],
  ['institution-I-A7', 'institutions-f-i'],
  ['institution-courts-arbitration-and-similar-abbreviations', 'institutions-a-e'],
  ['institution-education-cooperation-before-and-after-war', 'institutions-a-e'],
  ['institution-finance-bretton-woods-continuity', 'institutions-a-e'],
  ['institution-food-agriculture-standards-and-finance', 'institutions-a-e'],
  ['institution-human-rights-council-office-and-treaty-bodies', 'institutions-a-e'],
  ['institution-icrc-mission-and-responsibility', 'institutions-a-e'],
  ['institution-information-media-platform-runtime', 'book-2-p7'],
  ['institution-itu-communications-cooperation', 'institutions-a-e'],
  ['institution-labour-standards-and-time-bounded-cooperation', 'institutions-a-e'],
  ['institution-paho-health-cooperation', 'institutions-a-e'],
  ['institution-rating-agencies-and-institutional-history', 'institutions-a-e'],
  ['institution-regional-cooperation-dates-and-identity', 'institutions-a-e'],
  ['institution-standards-certification-and-accreditation', 'institutions-a-e'],
  ['institution-testing-and-safety-roles', 'institutions-a-e'],
  ['institution-trade-rules-institutions-and-customs', 'institutions-a-e'],
  ['institution-university-rankings-and-quality-assurance', 'institutions-a-e'],
  ['institution-who-evaluates-institutions', 'institutions-a-e'],
  ['long-term-relationships-parenting-and-intergenerational-runtime', 'book-2-p6'],
  ['projection-bias-distortion-stability-and-renewal', 'book-1-p2'],
  ['projection-makes-reality-experiencable-as-world', 'book-1-p2'],
  ['relational-influence-suggestion-symbols-capture-and-recovery', 'book-2-p6'],
  ['resonance-interference-and-shared-runtime-centers', 'book-2-p6'],
  ['responsibility-commitment-agency-and-identity', 'book-2-p5'],
  ['runtime-cost-recovery-and-internal-connection-sustain-body', 'book-1-p4'],
  ['runtime-networks-form-state-feedback-reorganization-and-continuity', 'book-1-p3'],
  ['shared-reality-exit-memory-collective-field-and-belief', 'book-2-p6'],
  ['shared-reality-narrative-emotion-identity-value', 'book-2-p7'],
  ['shared-responsibility-cost-and-next-generation', 'book-2-p6'],
  ['shared-system-cost-conflict-and-boundaries', 'book-2-p6'],
  ['structure-forms-from-sustainable-relations', 'book-1-p1'],
  ['why-explanation-does-not-equal-understanding', 'book-1-p0'],
  ['why-more-capability-does-not-guarantee-direction-or-stability', 'book-1-p0'],
  ['why-navigation-begins-with-reality-position', 'book-1-p0'],
  ['why-phi-os-is-needed', 'book-1-p0'],
  ['why-reality-is-harder-to-understand-speed-cost-and-reality-grammar', 'book-1-p0'],
]);
const digests = new Map([
  ['book-1-p0', '74823ebdb63274cdcd8d22f7b7094894b0056d0daaa8e7019439bf32367b2b4a'],
  ['book-1-p1', 'ea997cba68ebb81d1519c5b5376c6773e4ccb9460310b8cab5d20be012558cd9'],
  ['book-1-p2', 'caa258ac979781df143d98fa5deafd8010f647e208481fabab00c5356c05fa97'],
  ['book-1-p3', '2f1535282297f95a7f130eac303c41be59a1f32b24f99ed9207c3013c9d9c4ac'],
  ['book-1-p4', '50daa0ac91715533c8bd4dbb302662efc214950524a3eb462e1b765de41b8e6c'],
  ['book-2-p5', 'dc7810f4854fa6f2879a820218cf56876c95fa23f2f2912c2d6cdb09d657df2c'],
  ['book-2-p6', '3befdabf58c0ef1e6c0ee57ee8ae1fae3e31ae1b45d78f807ac11e6247a4f046'],
  ['book-2-p7', '994e666c37e74f6592133e382a839090d33f31279e0f54906e97593c0bf69cbb'],
  ['book-3-p8', '6f2daef61860e0abe7151d0b126c14f1d6450902af5beac287c1287681375231'],
  ['book-3-p9', '2b0d439d45259f8cc5f93f1b005cac36533b842e1a4531f36e7cc8065a55c470'],
  ['book-4-p10', '51cf85e3a046162a37005e409eb1057c33efda09015cfe7d7af00f943b3bcb2a'],
  ['book-4-p11', '21e32f191c8282d0fa45db7687d6aba4b03a7152c99b1a728a1cf4dce65f6c6b'],
  ['book-5-p12', '37a8a15c8e73b7b0fc701ff1bdb3ecd6d166aba9d7b4de4be4564b1556f78f69'],
  ['book-6-p13', 'fe7c447f71b5cbfac7d54645058e6d4791ef60b06fbfab17361ef36bc88c906d'],
  ['institutions-a-e', 'aba91bdf4f6957e92d56e78abae37d0d7bca511268eddadc1897ca1e4e754370'],
  ['institutions-f-i', 'fea24229e615e4b1e90647730cf45ff8931d76e638bc48ac6f18d2786ae9f748'],
  ['institutions-j-m', '1b7ea56dc50719390937ab911cdeef5cb536d5db262a845432e6ae768475681a'],
  ['institutions-n-q', '7faee2588d61a06e1db6092422b84c7e7d49ac73881293cad7123e4bed85879a'],
  ['institutions-r-u', 'a727895aec79e1af19183167619f4f75a58dadc4f9a8628427af6dacc24bae99'],
  ['institutions-v-y', '107b0735cd60a756f06de517c3c840dfd1235056cd28c284ba47c7cb8008a4f5'],
]);

async function readPart(part) {
  const response = await fetch(root + part + '.json', {
    credentials: 'same-origin', signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw Error('Missing reading edition');
  const bytes = await response.arrayBuffer();
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  if (Array.from(digest, b => b.toString(16).padStart(2, '0')).join('') !== digests.get(part)) {
    throw Error('Invalid reading edition');
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}

export async function readEdition(slug) {
  const part = parts.get(slug);
  if (!part) return null;
  const pair = (await readPart(part))[slug];
  if (!pair?.en || !pair['zh-Hans']) throw Error('Incomplete reading edition');
  return pair;
}

// Resolve only the part on the active article route. A failed delivery leaves
// the already admitted publication intact. Never borrow another language.
const slug = globalThis.document?.querySelector?.('[data-article-slug]')?.dataset?.articleSlug;
const edition = slug && parts.has(slug) ? await readEdition(slug).catch(() => null) : null;



// The three preface routes load the public controller directly. Reuse the
// same reading experience that the customer shell installs on other routes.
if (edition && document.querySelector('script[src="/assets/js/pages/article.js"]')) {
  const { applyArticleReadingExperience } = await import('../../customer-ui/js/surfaces/articles-cx-r1.js');
  document.body.setAttribute('data-articles-cx-r1', '');
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = '/assets/customer-ui/surfaces/articles-cx-r1.css';
  document.head.append(style);
  const root = document.querySelector('[data-article-slug]');
  let previous;
  const enhance = () => {
    const current = root.querySelector('.knowledge-article');
    if (!current || current === previous) return;
    previous = current;
    applyArticleReadingExperience(current, {slug, locale: document.documentElement.lang});
    if (/^#article-section-[1-9]$/.test(location.hash)) {
      current.querySelector(location.hash)?.scrollIntoView();
    }
  };
  new MutationObserver(enhance).observe(root, {childList: true});
  enhance();
}

export function withReadingEdition(article) {
  if (!edition || article.slug !== slug) return article;
  const row = edition[article.locale];
  const context = article.publicationContext || article.provenance;
  if (!row || (row.publicationScope && row.publicationScope !== article.publicationScope) || row.nodeCode !== article.nodeCode || row.slug !== slug ||
      row.locale !== article.locale || row.publicHref !== article.publicHref ||
      (context?.bookCode && row.bookCode !== context.bookCode) ||
      (context?.partCode && row.partCode !== context.partCode)) {
    return article;
  }
  const {title, summary, hero, sections, visualAssets, legacyAnchors, furtherReading} = row;
  const connections = article.connections || {};
  const relatedBooks = (connections.relatedBooks || []).map(link =>
    row.publicationScope === 'INSTITUTION_INDEPENDENT_RESEARCH' && !link.label && link.title
      ? {...link, label: link.title} : link);
  for (const link of row.readingLinks) {
    if (!relatedBooks.some(existing => existing.href?.split(/[?#]/)[0] === link.href)) {
      relatedBooks.push(link);
    }
  }
  return {
    ...article, title, summary, hero, shortAnswer: hero.lead, sections, visualAssets,
    legacyAnchors, furtherReading, connections: {...connections, relatedBooks}
  };
}

// Keep the reading index on the same verified parts as individual Articles.
export async function bookReadingIndex(bookCode, locale) {
  const prefix = bookCode.toLowerCase() + '-p';
  const keys = [...digests.keys()].filter(key => key.startsWith(prefix));
  keys.sort((a, b) => Number(a.slice(prefix.length)) - Number(b.slice(prefix.length)));
  const groups = await Promise.all(keys.map(readPart));
  const indexed = groups.flatMap((group, i) => Object.entries(group).map(([slug, pair]) => {
    const row = pair?.[locale];
    if (!pair?.en || !pair['zh-Hans'] || !row || row.locale !== locale ||
        row.bookCode !== bookCode || parts.get(slug) !== keys[i] ||
        row.slug !== slug || row.publicHref !== '/articles/' + slug) {
      throw Error('Invalid book reading index');
    }
    const {title, summary, nodeCode, publicHref, partCode} = row;
    return {slug, title, summary, nodeCode, publicHref, partCode, locale, bookCode};
  }));
  if (!['BOOK-1', 'BOOK-2'].includes(bookCode)) return indexed;

  // Some public articles are edited in place. Historical node numbers do not
  // identify their current volume, so check the published provenance instead.
  const direct = await directReadingRows(bookCode, locale).catch(() => []);
  return indexed.concat(direct);
}

async function directReadingRows(bookCode, locale) {
  const base = '/content/knowledge/public/';
  const load = async path => {
    const response = await fetch(path, {credentials: 'same-origin', signal: AbortSignal.timeout(12000)});
    if (!response.ok) throw Error('Missing published article');
    return response.json();
  };
  const {records} = await load(base + 'visual-article-release.json');
  const candidates = records.filter(row => row.locale === locale && row.status === 'published' &&
    row.nodeCode.startsWith('KN-') && !parts.has(row.slug) &&
    row.path === base + 'visual-articles/' + locale + '/' + row.slug + '.json');
  const rows = await Promise.all(candidates.map(async row => {
    const article = await load(row.path).catch(() => null);
    if (article?.provenance?.bookCode !== bookCode || article.nodeCode !== row.nodeCode ||
        article.slug !== row.slug || article.locale !== locale ||
        article.publicHref !== row.href || row.href !== '/articles/' + row.slug) return null;
    const {title, summary, nodeCode, publicHref, slug} = article;
    return {title, summary, nodeCode, publicHref, slug, locale, bookCode, partCode: article.provenance.partCode};
  }));
  return rows.filter(Boolean);
}
