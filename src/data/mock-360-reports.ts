export type Report360Relationship = 'self' | 'manager' | 'direct_report' | 'peer' | 'external'

export type Report360BlockType =
  | 'masterDesign'
  | 'cover'
  | 'introduction'
  | 'competencyDetail'
  | 'executiveSummary'
  | 'overallData'
  | 'spiderChart'
  | 'rankingByRelationship'
  | 'priorityComments'
  | 'keyDevelopmentAreas'
  | 'competencyPriorityIndex'
  | 'strengthGrowthIndicators'
  | 'surveyRespondents'
  | 'nominatedRaters'
  | 'aiRecommendations'
  | 'actionPlan'
  | 'customContent'

export const REPORT360_RELATIONSHIPS: Report360Relationship[] = [
  'self',
  'manager',
  'direct_report',
  'peer',
  'external',
]

export const REPORT360_RELATIONSHIP_LABELS: Record<Report360Relationship, string> = {
  self: 'Self',
  manager: 'Manager',
  direct_report: 'Direct report',
  peer: 'Peer',
  external: 'External',
}

export const REPORT360_RELATIONSHIP_COLORS: Record<Report360Relationship, string> = {
  self: '#1B87E6',
  manager: '#7C3AED',
  direct_report: '#16A34A',
  peer: '#EA580C',
  external: '#6B7280',
}

export const REPORT360_COMPETENCIES = [
  { id: 'comp_leadership', name: 'Leadership' },
  { id: 'comp_communication', name: 'Communication' },
  { id: 'comp_collaboration', name: 'Collaboration' },
  { id: 'comp_inclusion', name: 'Inclusive leadership' },
  { id: 'comp_influence', name: 'Influence' },
] as const

/**
 * Default block names. Renamed blocks use their original labels; blocks that
 * were never renamed keep their current names. Admin overrides always win.
 * Used for new templates and for "Reset to Default Name".
 */
export const REPORT360_BLOCK_DEFAULT_TITLES: Record<Report360BlockType, string> = {
  masterDesign: 'Master design settings',
  cover: 'Cover page',
  introduction: 'Introduction',
  competencyDetail: 'All items',
  executiveSummary: 'Executive summary',
  overallData: 'Overall data',
  spiderChart: 'Spider chart',
  rankingByRelationship: 'Ranking relationship',
  priorityComments: 'Details of development results',
  keyDevelopmentAreas: 'Priority areas of development',
  competencyPriorityIndex: 'Priority areas of development - survey',
  strengthGrowthIndicators: 'Ranking by behavior',
  surveyRespondents: 'Survey respondents',
  nominatedRaters: 'Nominated raters',
  aiRecommendations: 'AI insights and recommendations',
  actionPlan: 'Action plan',
  customContent: 'Presentation text',
}

/** Blocks where a mean is calculated, so relationship weighting applies. */
export const REPORT360_SCORED_BLOCK_TYPES: Report360BlockType[] = [
  'competencyDetail',
  'executiveSummary',
  'overallData',
  'spiderChart',
  'rankingByRelationship',
  'keyDevelopmentAreas',
  'competencyPriorityIndex',
  'strengthGrowthIndicators',
]

export type Report360OpenQuestion = {
  id: string
  text: string
}

export const REPORT360_OPEN_QUESTIONS: Report360OpenQuestion[] = [
  { id: 'q_open_continue', text: 'What should this person continue doing?' },
  { id: 'q_open_stop', text: 'What should this person stop doing?' },
  { id: 'q_open_start', text: 'What should this person start doing?' },
]

export const REPORT360_BLOCK_DESCRIPTIONS: Record<Report360BlockType, string> = {
  masterDesign: 'Shared settings for every page. This is not a report block.',
  cover: 'First page of the report, with subject name and program details',
  introduction: 'How to read this report',
  competencyDetail: 'Every behavior scored by each relationship',
  executiveSummary: 'One-page overview for a debrief conversation',
  overallData: 'Highest-rated behaviors across all relationships',
  spiderChart: 'Competency shape by relationship',
  rankingByRelationship: 'Top behaviors ranked within each relationship',
  priorityComments: 'Open-ended responses grouped by question',
  keyDevelopmentAreas: 'Lowest-rated behaviors, ordered by priority',
  competencyPriorityIndex: 'Competencies ranked by importance against score',
  strengthGrowthIndicators: 'Strengths and growth areas side by side',
  surveyRespondents: 'Response counts by relationship',
  nominatedRaters: 'Who was nominated and whether they responded',
  aiRecommendations: 'Strengths, improvements, and recommendations from open-ended comments',
  actionPlan: 'Development commitments with success measures',
  customContent: 'A free-form page you write yourself',
}

export type Report360CoverTemplate = 'classic' | 'centered' | 'split'

export type Report360LogoAsset = {
  name: string
  dataUrl: string
}

export type Report360RelationshipIcon = {
  letter: string
  color: string
}

export type Report360PerformanceCategory = {
  id: string
  label: string
  min: number
  max: number
  color: string
}

export const REPORT360_MERGE_VARIABLES = [
  { token: '${FIRST_NAME_SUBJECT}', description: 'Subject first name' },
  { token: '${LAST_NAME_SUBJECT}', description: 'Subject last name' },
  { token: '${DEPLOYMENT_DATE_MMM_DD_YYYY}', description: 'Deployment date' },
  { token: '${EVALUATOR_COUNT}', description: 'Number of evaluators' },
  { token: '${PROGRAM_NAME}', description: '360 program name' },
] as const

export type Report360MasterDesign = {
  // Header and footer
  showLogo: boolean
  pageNumbering: boolean
  leftHeaderLogo: Report360LogoAsset | null
  rightHeaderLogo: Report360LogoAsset | null
  headerText: string
  footerText: string
  // Typography and color
  themeColor: string
  fontFamily: string
  fontColor: string
  // Table styling
  tableHeadingTextColor: string
  tableBackground1: string
  tableBackground2: string
  tableBorderColor: string
  // Relationships
  relationshipIcons: Record<Report360Relationship, Report360RelationshipIcon>
  globalWeightsEnabled: boolean
  relationshipWeights: Record<Report360Relationship, number>
  performanceCategoriesEnabled: boolean
  // Category headers
  showCategoryHeaders: boolean
  categoryHeaderTitle: string
  // Scoring
  excludeSelfInAverageScore: boolean
  excludeSelfInPriorityScore: boolean
  performanceCategories: Report360PerformanceCategory[]
  // Content rendering
  pageSize: 'Letter' | 'A4'
  minRatersPerGroup: number
  skipEmptyBlocks: boolean
}

export type Report360Block = {
  id: string
  type: Report360BlockType
  title: string
  defaultTitle: string
  enabled: boolean
  locked: boolean
  introduction: string
  closingText: string
  dataSource: string
  chartType: 'bar' | 'horizontalBar'
  meanColumn: boolean
  relationshipIcons: boolean
  tabularData: boolean
  priorityColumn: boolean
  qxBotInsights: boolean
  priorityText: string
  tabularDataHeading: string
  conditionalTexts: Report360ConditionalText[]
  conditionalElse: string
  behavioursPerPage: number
  includeInOverallScore: boolean
  useBlockWeights: boolean
  relationshipWeights: Record<Report360Relationship, number>
  spiderCompetencyIds: string[]
  spiderQuestionIds: string[]
  spiderRelationships: Report360Relationship[]
  lineStyles: Record<Report360Relationship, 'solid' | 'dashed' | 'dotted'>
  rankingCount: number
  itemCount: number
  behaviorDisplay: 'top' | 'bottom'
  rankingRelationships: Report360Relationship[]
  showManagerComments: boolean
  generateRecommendations: boolean
  actionPlanPriorities: string[]
  // REQ-04 cover page
  coverTemplate: Report360CoverTemplate
  coverBackgroundColor: string
  showOverallScoreOnCover: boolean
  showPerformanceCategoryOnCover: boolean
  coverImage: Report360LogoAsset | null
  coverLabel: string
  coverBody: string
  showSurveyRespondents: boolean
  excludeZeroResponses: boolean
  showTotalSent: boolean
  showNominatedRatersOnCover: boolean
  includeBackCover: boolean
  backCoverLogo: boolean
  contactName: string
  contactEmail: string
  confidentialityNote: string
  // REQ-03 per-question comment attribution
  commentQuestionIds: string[]
  commentDisplayMode: 'grouped' | 'combined'
  showRelationshipLabel: boolean
  // REQ-06 QxBot
  aiDataSource: string
  aiRecommendationCount: number
  showSentimentBar: boolean
  showThemeTags: boolean
  includeReinforcement: boolean
  // Custom Content Block
  customBody: string
  /**
   * Beautify report: freeform placement of bound objects on the page.
   * Coordinates are percentages of the page (0–100). Absent = default flow layout.
   * Content still comes from block settings; layout only places those bound regions.
   */
  canvasLayout?: Report360CanvasLayout
  /** Visual treatment for chart-heavy blocks, set in Beautify report. */
  chartStyle: Report360ChartStyle
  /** Presentation options from Beautify report (layout chrome, type, table/chart polish). */
  beautify: Report360Beautify
}

/** Bound objects that can be placed on a report page canvas. */
export type Report360CanvasObjectId =
  | 'label'
  | 'title'
  | 'body'
  | 'photo'
  | 'details'
  | 'heading'
  | 'introduction'
  | 'chart'
  | 'table'
  | 'closing'
  | 'participation'
  | 'strengths'
  | 'development'
  | 'gapAnalysis'

export type Report360ChartStyle = 'default' | 'modern' | 'soft' | 'bold'
export type Report360TextAlign = 'left' | 'center' | 'right'
export type Report360FontSize = 's' | 'm' | 'l' | 'xl'
export type Report360FontWeight = 'regular' | 'semibold' | 'bold'
export type Report360TableDensity = 'comfortable' | 'compact'
export type Report360TableHeaderStyle = 'filled' | 'underline' | 'none'
export type Report360CardStyle = 'flat' | 'outlined' | 'elevated'
export type Report360LegendPosition = 'top' | 'bottom' | 'right'

export const REPORT360_CHART_STYLES: { value: Report360ChartStyle; label: string; hint: string }[] = [
  { value: 'default', label: 'Default', hint: 'Standard chart treatment' },
  { value: 'modern', label: 'Modern', hint: 'Clean lines, soft grid' },
  { value: 'soft', label: 'Soft', hint: 'Muted fills, rounded cards' },
  { value: 'bold', label: 'Bold', hint: 'Strong strokes and contrast' },
]

export const REPORT360_FONT_SIZES: { value: Report360FontSize; label: string }[] = [
  { value: 's', label: 'S' },
  { value: 'm', label: 'M' },
  { value: 'l', label: 'L' },
  { value: 'xl', label: 'XL' },
]

export const REPORT360_FONT_WEIGHTS: { value: Report360FontWeight; label: string }[] = [
  { value: 'regular', label: 'Regular' },
  { value: 'semibold', label: 'Semibold' },
  { value: 'bold', label: 'Bold' },
]

export const REPORT360_TEXT_ALIGNS: { value: Report360TextAlign; label: string }[] = [
  { value: 'left', label: 'Left' },
  { value: 'center', label: 'Center' },
  { value: 'right', label: 'Right' },
]

export const REPORT360_CARD_STYLES: { value: Report360CardStyle; label: string }[] = [
  { value: 'flat', label: 'Flat' },
  { value: 'outlined', label: 'Outlined' },
  { value: 'elevated', label: 'Elevated' },
]

export const REPORT360_TABLE_DENSITIES: { value: Report360TableDensity; label: string }[] = [
  { value: 'comfortable', label: 'Comfortable' },
  { value: 'compact', label: 'Compact' },
]

export const REPORT360_TABLE_HEADER_STYLES: { value: Report360TableHeaderStyle; label: string }[] = [
  { value: 'filled', label: 'Filled' },
  { value: 'underline', label: 'Underline' },
  { value: 'none', label: 'None' },
]

export const REPORT360_LEGEND_POSITIONS: { value: Report360LegendPosition; label: string }[] = [
  { value: 'top', label: 'Top' },
  { value: 'bottom', label: 'Bottom' },
  { value: 'right', label: 'Right' },
]

export type Report360ObjectStyle = {
  fontSize: Report360FontSize
  fontWeight: Report360FontWeight
  textAlign: Report360TextAlign
  zIndex: number
  locked: boolean
}

export type Report360Beautify = {
  backgroundColor: string
  cardStyle: Report360CardStyle
  showLegend: boolean
  legendPosition: Report360LegendPosition
  showGridlines: boolean
  tableDensity: Report360TableDensity
  tableHeaderStyle: Report360TableHeaderStyle
  alternatingRows: boolean
  snapToGrid: boolean
  objectStyles: Partial<Record<Report360CanvasObjectId, Report360ObjectStyle>>
}

export const DEFAULT_OBJECT_STYLE: Report360ObjectStyle = {
  fontSize: 'm',
  fontWeight: 'regular',
  textAlign: 'left',
  zIndex: 1,
  locked: false,
}

export function createDefaultBeautify(type: Report360BlockType = 'introduction'): Report360Beautify {
  return {
    backgroundColor: type === 'cover' ? '' : '#ffffff',
    cardStyle: 'outlined',
    showLegend: true,
    legendPosition: 'bottom',
    showGridlines: true,
    tableDensity: 'comfortable',
    tableHeaderStyle: 'filled',
    alternatingRows: true,
    snapToGrid: true,
    objectStyles: {},
  }
}

export function mergeBeautify(
  type: Report360BlockType,
  value?: Partial<Report360Beautify> | null,
): Report360Beautify {
  const base = createDefaultBeautify(type)
  if (!value) return base
  return {
    ...base,
    ...value,
    objectStyles: { ...base.objectStyles, ...value.objectStyles },
  }
}

export function getObjectStyle(
  beautify: Report360Beautify | undefined,
  id: Report360CanvasObjectId,
): Report360ObjectStyle {
  return { ...DEFAULT_OBJECT_STYLE, ...beautify?.objectStyles?.[id] }
}

export const REPORT360_TEXT_CANVAS_OBJECTS: Report360CanvasObjectId[] = [
  'label',
  'title',
  'body',
  'heading',
  'introduction',
  'closing',
]

export function isTextCanvasObject(id: Report360CanvasObjectId): boolean {
  return REPORT360_TEXT_CANVAS_OBJECTS.includes(id)
}

export type Report360CanvasRect = {
  x: number
  y: number
  w: number
  h: number
}

export type Report360CanvasLayout = Partial<Record<Report360CanvasObjectId, Report360CanvasRect>>

export const BEAUTIFY_SNAP_STEP = 2
export const BEAUTIFY_PAGE_MARGIN = 6

export function snapBeautifyValue(value: number, enabled: boolean, step = BEAUTIFY_SNAP_STEP) {
  if (!enabled) return value
  return Math.round(value / step) * step
}

export function alignCanvasObject(
  layout: Report360CanvasLayout,
  id: Report360CanvasObjectId,
  edge: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom',
  margin = BEAUTIFY_PAGE_MARGIN,
): Report360CanvasLayout {
  const box = layout[id]
  if (!box) return layout
  const next = { ...box }
  if (edge === 'left') next.x = margin
  if (edge === 'center') next.x = Math.max(0, (100 - box.w) / 2)
  if (edge === 'right') next.x = Math.max(0, 100 - box.w - margin)
  if (edge === 'top') next.y = margin
  if (edge === 'middle') next.y = Math.max(0, (100 - box.h) / 2)
  if (edge === 'bottom') next.y = Math.max(0, 100 - box.h - margin)
  return { ...layout, [id]: next }
}

export function fontSizeClass(size: Report360FontSize = 'm') {
  switch (size) {
    case 's':
      return 'text-[11px] leading-4'
    case 'l':
      return 'text-lg leading-6'
    case 'xl':
      return 'text-2xl leading-7'
    default:
      return 'text-sm leading-5'
  }
}

export function fontWeightClass(weight: Report360FontWeight = 'regular') {
  switch (weight) {
    case 'semibold':
      return 'font-semibold'
    case 'bold':
      return 'font-bold'
    default:
      return 'font-normal'
  }
}

export function textAlignClass(align: Report360TextAlign = 'left') {
  switch (align) {
    case 'center':
      return 'text-center'
    case 'right':
      return 'text-right'
    default:
      return 'text-left'
  }
}

export function cardStyleClass(style: Report360CardStyle = 'outlined') {
  switch (style) {
    case 'flat':
      return 'rounded-xl border border-transparent bg-white'
    case 'elevated':
      return 'rounded-xl border border-gray-100 bg-white shadow-md'
    default:
      return 'rounded-xl border border-gray-200 bg-white shadow-sm'
  }
}

export function tableDensityCellClass(density: Report360TableDensity = 'comfortable') {
  return density === 'compact' ? 'px-2 py-1.5' : 'px-3 py-3'
}

export const REPORT360_COVER_CANVAS_OBJECTS: Report360CanvasObjectId[] = [
  'label',
  'title',
  'body',
  'photo',
  'details',
]

export const REPORT360_CANVAS_OBJECT_LABELS: Record<Report360CanvasObjectId, string> = {
  label: 'Report label',
  title: 'Subject name',
  body: 'Body content',
  photo: 'Photo',
  details: 'Details panel',
  heading: 'Page heading',
  introduction: 'Introduction',
  chart: 'Chart',
  table: 'Data table',
  closing: 'Closing text',
  participation: 'Participation',
  strengths: 'Top strengths',
  development: 'Development areas',
  gapAnalysis: 'Gap analysis',
}

/** @deprecated Use REPORT360_CANVAS_OBJECT_LABELS */
export const REPORT360_COVER_CANVAS_LABELS = REPORT360_CANVAS_OBJECT_LABELS

/** Default classic cover placement (% of page). */
export const DEFAULT_COVER_CANVAS_LAYOUT: Report360CanvasLayout = {
  label: { x: 7, y: 10, w: 52, h: 5 },
  title: { x: 7, y: 17, w: 52, h: 16 },
  body: { x: 7, y: 36, w: 48, h: 14 },
  photo: { x: 66, y: 10, w: 27, h: 38 },
  details: { x: 7, y: 58, w: 86, h: 30 },
}

const DEFAULT_TEXT_PAGE_LAYOUT: Report360CanvasLayout = {
  heading: { x: 6, y: 6, w: 88, h: 8 },
  introduction: { x: 6, y: 16, w: 88, h: 18 },
  body: { x: 6, y: 36, w: 88, h: 42 },
  closing: { x: 6, y: 82, w: 88, h: 10 },
}

const DEFAULT_CHART_PAGE_LAYOUT: Report360CanvasLayout = {
  heading: { x: 6, y: 5, w: 88, h: 7 },
  introduction: { x: 6, y: 13, w: 88, h: 10 },
  chart: { x: 6, y: 26, w: 88, h: 52 },
  closing: { x: 6, y: 82, w: 88, h: 10 },
}

const DEFAULT_TABLE_PAGE_LAYOUT: Report360CanvasLayout = {
  heading: { x: 6, y: 5, w: 88, h: 7 },
  introduction: { x: 6, y: 13, w: 88, h: 10 },
  table: { x: 6, y: 26, w: 88, h: 52 },
  closing: { x: 6, y: 82, w: 88, h: 10 },
}

const DEFAULT_EXEC_SUMMARY_LAYOUT: Report360CanvasLayout = {
  heading: { x: 5, y: 4, w: 90, h: 6 },
  introduction: { x: 5, y: 11, w: 90, h: 8 },
  participation: { x: 5, y: 21, w: 90, h: 18 },
  strengths: { x: 5, y: 42, w: 43, h: 22 },
  development: { x: 52, y: 42, w: 43, h: 22 },
  gapAnalysis: { x: 5, y: 67, w: 90, h: 18 },
  closing: { x: 5, y: 88, w: 90, h: 7 },
}

export function getReport360CanvasObjects(type: Report360BlockType): Report360CanvasObjectId[] {
  switch (type) {
    case 'cover':
      return [...REPORT360_COVER_CANVAS_OBJECTS]
    case 'executiveSummary':
      return ['heading', 'introduction', 'participation', 'strengths', 'development', 'gapAnalysis', 'closing']
    case 'spiderChart':
    case 'competencyPriorityIndex':
      return ['heading', 'introduction', 'chart', 'closing']
    case 'introduction':
    case 'customContent':
    case 'aiRecommendations':
    case 'actionPlan':
    case 'priorityComments':
      return ['heading', 'introduction', 'body', 'closing']
    case 'masterDesign':
      return []
    default:
      return ['heading', 'introduction', 'table', 'closing']
  }
}

export function getDefaultCanvasLayout(type: Report360BlockType): Report360CanvasLayout {
  switch (type) {
    case 'cover':
      return { ...DEFAULT_COVER_CANVAS_LAYOUT }
    case 'executiveSummary':
      return { ...DEFAULT_EXEC_SUMMARY_LAYOUT }
    case 'spiderChart':
    case 'competencyPriorityIndex':
      return { ...DEFAULT_CHART_PAGE_LAYOUT }
    case 'introduction':
    case 'customContent':
    case 'aiRecommendations':
    case 'actionPlan':
    case 'priorityComments':
      return { ...DEFAULT_TEXT_PAGE_LAYOUT }
    default:
      return { ...DEFAULT_TABLE_PAGE_LAYOUT }
  }
}

export function blockSupportsChartStyle(type: Report360BlockType): boolean {
  return (
    type === 'spiderChart' ||
    type === 'overallData' ||
    type === 'rankingByRelationship' ||
    type === 'keyDevelopmentAreas' ||
    type === 'strengthGrowthIndicators' ||
    type === 'competencyPriorityIndex' ||
    type === 'competencyDetail' ||
    type === 'executiveSummary'
  )
}

export function blockSupportsTableStyle(type: Report360BlockType): boolean {
  return (
    type === 'overallData' ||
    type === 'rankingByRelationship' ||
    type === 'competencyDetail' ||
    type === 'competencyPriorityIndex' ||
    type === 'surveyRespondents' ||
    type === 'nominatedRaters' ||
    type === 'keyDevelopmentAreas' ||
    type === 'strengthGrowthIndicators' ||
    type === 'actionPlan' ||
    type === 'executiveSummary'
  )
}

export function mergeCanvasLayout(
  type: Report360BlockType,
  layout?: Report360CanvasLayout,
): Report360CanvasLayout {
  return { ...getDefaultCanvasLayout(type), ...layout }
}

export function hasCustomCanvasLayout(block: Report360Block): boolean {
  return Boolean(block.canvasLayout && Object.keys(block.canvasLayout).length > 0)
}

export type Report360Template = {
  masterDesign: Report360MasterDesign
  blocks: Report360Block[]
  /** Bumped when the starter block list changes. Older saved reports open on Master Design and Cover. */
  layoutVersion?: number
}

export type Report360BehaviorScore = {
  id: string
  competencyId: string
  competency: string
  text: string
  scores: Record<Report360Relationship, number | null>
  responseCounts: Record<Report360Relationship, number>
  importance: number
  overall: number
  mean: number
}

export type Report360Gap = {
  competencyId: string
  competency: string
  selfScore: number
  othersAvg: number
  gap: number
}

export type Report360ConditionalText = {
  id: string
  metric: 'scoringCategory'
  operator: 'equal' | 'notEqual' | 'greaterThan' | 'lessThan'
  value: number
  body: string
}

export type Report360Comment = {
  relationship: Report360Relationship
  text: string
  /** Competency or survey section this comment belongs to. */
  source?: string
}

export type Report360QxBotCard = {
  title: string
  tag: string
  body: string
  steps: string[]
}

export type Report360Subject = {
  id: string
  surveyId: string
  name: string
  role: string
  /** Seed value used to generate mock ratings. Displayed scores are computed from weights. */
  baselineScore: number
  generatedDate: string | null
  evaluatorCounts: Record<Report360Relationship, number>
  behaviors: Report360BehaviorScore[]
  gaps: Report360Gap[]
  trend: {
    year: number
    overall: number
    leadership: number
    communication: number
    collaboration: number
    inclusion: number
    influence: number
  }[]
  strengths: string[]
  developmentAreas: string[]
  alignmentStatement: string
  qxBot: {
    responseCount: number
    generatedAt: string | null
    sentimentPositive: number
    sentimentNeutral: number
    sentimentNegative: number
    cards: Report360QxBotCard[]
    commentInsights: { strengths: string[]; improvements: string[] }
  }
  comments: Record<string, Report360Comment[]>
  nominatedRaters: { name: string; relationship: string; status: string }[]
  actionPlanItems: { priority: string; behavior: string; action: string }[]
}

const DEFAULT_WEIGHTS: Record<Report360Relationship, number> = {
  self: 10,
  manager: 30,
  direct_report: 25,
  peer: 25,
  external: 10,
}

const DEFAULT_LINE_STYLES: Record<Report360Relationship, 'solid' | 'dashed' | 'dotted'> = {
  self: 'solid',
  manager: 'dashed',
  direct_report: 'solid',
  peer: 'dotted',
  external: 'dashed',
}

export const DEFAULT_RELATIONSHIP_ICONS: Record<Report360Relationship, Report360RelationshipIcon> = {
  self: { letter: 'S', color: REPORT360_RELATIONSHIP_COLORS.self },
  manager: { letter: 'M', color: REPORT360_RELATIONSHIP_COLORS.manager },
  direct_report: { letter: 'D', color: REPORT360_RELATIONSHIP_COLORS.direct_report },
  peer: { letter: 'P', color: REPORT360_RELATIONSHIP_COLORS.peer },
  external: { letter: 'O', color: REPORT360_RELATIONSHIP_COLORS.external },
}

export const DEFAULT_PERFORMANCE_CATEGORIES: Report360PerformanceCategory[] = [
  { id: 'cat_outstanding', label: 'Outstanding', min: 4.5, max: 5, color: '#16A34A' },
  { id: 'cat_excellent', label: 'Excellent', min: 4, max: 4.4, color: '#1B87E6' },
  { id: 'cat_strong', label: 'Strong', min: 3, max: 3.9, color: '#7C3AED' },
  { id: 'cat_developing', label: 'Developing', min: 2, max: 2.9, color: '#EA580C' },
  { id: 'cat_attention', label: 'Needs attention', min: 1, max: 1.9, color: '#DC2626' },
]

function createBlock(
  type: Report360BlockType,
  extras: Partial<Report360Block> = {},
): Report360Block {
  const defaultTitle = REPORT360_BLOCK_DEFAULT_TITLES[type]
  return {
    id: `block_${type}`,
    type,
    title: defaultTitle,
    defaultTitle,
    enabled: true,
    locked: type === 'masterDesign',
    introduction: '',
    closingText: '',
    dataSource: 'Inclusive leadership',
    chartType: 'bar',
    meanColumn: true,
    relationshipIcons: true,
    tabularData: true,
    priorityColumn: false,
    qxBotInsights: type === 'competencyDetail' || type === 'aiRecommendations',
    priorityText: 'Priority',
    tabularDataHeading: '',
    conditionalTexts: [],
    conditionalElse: '',
    behavioursPerPage: 5,
    includeInOverallScore: REPORT360_SCORED_BLOCK_TYPES.includes(type),
    useBlockWeights: false,
    relationshipWeights: { ...DEFAULT_WEIGHTS },
    spiderCompetencyIds: REPORT360_COMPETENCIES.map((item) => item.id),
    spiderQuestionIds: [],
    spiderRelationships: ['self', 'manager', 'direct_report', 'peer'],
    lineStyles: { ...DEFAULT_LINE_STYLES },
    rankingCount: 5,
    itemCount: 5,
    behaviorDisplay: 'top',
    rankingRelationships: [],
    showManagerComments: false,
    generateRecommendations: false,
    actionPlanPriorities: ['#1', '#2', '#3'],
    coverTemplate: 'classic',
    coverBackgroundColor: '#0B1F4B',
    showOverallScoreOnCover: true,
    showPerformanceCategoryOnCover: true,
    coverImage: null,
    coverLabel: '360° development report',
    coverBody: '',
    showSurveyRespondents: false,
    excludeZeroResponses: false,
    showTotalSent: false,
    showNominatedRatersOnCover: false,
    includeBackCover: false,
    backCoverLogo: true,
    contactName: 'People Development Team',
    contactEmail: 'people-development@questionpro.com',
    confidentialityNote:
      'This report is confidential and intended for development purposes only. Do not redistribute.',
    commentQuestionIds: REPORT360_OPEN_QUESTIONS.map((question) => question.id),
    commentDisplayMode: 'grouped',
    showRelationshipLabel: true,
    aiDataSource: 'All open-ended questions',
    aiRecommendationCount: 3,
    showSentimentBar: true,
    showThemeTags: true,
    includeReinforcement: true,
    customBody: '',
    chartStyle: 'default',
    beautify: createDefaultBeautify(type),
    ...extras,
  }
}

export const REPORT360_CONSTANT_BLOCK_TYPES: Report360BlockType[] = [
  'masterDesign',
  'cover',
  'introduction',
]

export const REPORT360_STARTER_BLOCK_TYPES: Report360BlockType[] = [
  'masterDesign',
  'cover',
  'introduction',
]

export type Report360SpiderQuestion = {
  id: string
  competencyId: string
  competency: string
  text: string
}

const BEHAVIOR_BANK: { competencyId: string; competency: string; text: string; importance: number }[] = [
  {
    competencyId: 'comp_leadership',
    competency: 'Leadership',
    text: 'Sets a clear direction for the team.',
    importance: 82,
  },
  {
    competencyId: 'comp_leadership',
    competency: 'Leadership',
    text: 'Makes timely decisions with incomplete information.',
    importance: 91,
  },
  {
    competencyId: 'comp_leadership',
    competency: 'Leadership',
    text: 'Develops people for the next role.',
    importance: 74,
  },
  {
    competencyId: 'comp_communication',
    competency: 'Communication',
    text: 'Pays focused attention when speaking with others.',
    importance: 63,
  },
  {
    competencyId: 'comp_communication',
    competency: 'Communication',
    text: 'Communicates a compelling vision.',
    importance: 79,
  },
  {
    competencyId: 'comp_collaboration',
    competency: 'Collaboration',
    text: 'Brings people together to make the best decisions.',
    importance: 68,
  },
  {
    competencyId: 'comp_inclusion',
    competency: 'Inclusive leadership',
    text: 'Listens to and understands diverse viewpoints.',
    importance: 71,
  },
  {
    competencyId: 'comp_inclusion',
    competency: 'Inclusive leadership',
    text: 'Fosters a team where each member feels included.',
    importance: 66,
  },
  {
    competencyId: 'comp_influence',
    competency: 'Influence',
    text: 'Has effective relationships with diverse stakeholders.',
    importance: 58,
  },
]

export function report360SpiderQuestions(): Report360SpiderQuestion[] {
  return BEHAVIOR_BANK.map((item, index) => ({
    id: `beh_${index + 1}`,
    competencyId: item.competencyId,
    competency: item.competency,
    text: item.text,
  }))
}

export function createReport360Block(type: Report360BlockType, id?: string): Report360Block {
  const block = createTypedReport360Block(type)
  return id ? { ...block, id } : block
}

/** One All Items block per survey section, with that section as the data source. */
export function createSurveyMeasureBlocks(
  sections: { title: string }[],
  stamp = Date.now().toString(36),
): Report360Block[] {
  return sections
    .map((section) => section.title.trim())
    .filter((title) => title.length > 0)
    .map((title, index) => {
      const block = createReport360Block('competencyDetail', `block_competencyDetail_${stamp}_${index}`)
      return { ...block, title, dataSource: title }
    })
}

/** Report pages added by Create default report. Presentation Text is left out. */
export const REPORT360_DEFAULT_REPORT_BLOCK_TYPES: Report360BlockType[] = [
  'surveyRespondents',
  'nominatedRaters',
  'executiveSummary',
  'spiderChart',
  'overallData',
  'rankingByRelationship',
  'strengthGrowthIndicators',
  'keyDevelopmentAreas',
  'competencyPriorityIndex',
  'priorityComments',
  'aiRecommendations',
  'actionPlan',
]

export function createDefaultReportBlocks(
  sections: { title: string }[],
  stamp = Date.now().toString(36),
): Report360Block[] {
  const measures = createSurveyMeasureBlocks(sections, stamp)
  const measureBlocks =
    measures.length > 0
      ? measures
      : [createReport360Block('competencyDetail', `block_competencyDetail_${stamp}_0`)]
  const others = REPORT360_DEFAULT_REPORT_BLOCK_TYPES.map((type, index) =>
    createReport360Block(type, `block_${type}_${stamp}_${index}`),
  )
  const afterSummary = others.findIndex((block) => block.type === 'executiveSummary') + 1
  return [...others.slice(0, afterSummary), ...measureBlocks, ...others.slice(afterSummary)]
}

function createTypedReport360Block(type: Report360BlockType): Report360Block {
  if (type === 'cover') {
    return createBlock(type, {
      introduction: '',
      relationshipIcons: false,
      coverBody: '${FIRST_NAME_SUBJECT} ${LAST_NAME_SUBJECT}\n${DEPLOYMENT_DATE_MMM_DD_YYYY}',
    })
  }
  if (type === 'introduction') {
    return createBlock(type, {
      relationshipIcons: false,
      introduction:
        'This report summarizes multi-rater feedback for development planning. Scores are shown by relationship and should be read as patterns, not as a performance rating.',
    })
  }
  if (type === 'spiderChart') {
    const questions = report360SpiderQuestions()
    return createBlock(type, {
      spiderRelationships: [],
      spiderQuestionIds: questions.map((question) => question.id),
      introduction:
        'Competency scores by relationship. Higher spikes are strengths; dips are opportunities.',
    })
  }
  if (type === 'priorityComments') {
    return createBlock(type, { actionPlanPriorities: [] })
  }
  if (type === 'actionPlan') {
    return createBlock(type, { actionPlanPriorities: [] })
  }
  if (type === 'aiRecommendations') {
    return createBlock(type, {
      dataSource: 'All',
      commentDisplayMode: 'grouped',
      generateRecommendations: true,
      showSentimentBar: true,
    })
  }
  if (type === 'customContent') {
    return createBlock(type, {
      introduction:
        'Use this page for a message from leadership, a description of the competency model, or next steps in the development program.',
    })
  }
  return createBlock(type)
}

export function createDefaultReport360Template(): Report360Template {
  return {
    masterDesign: {
      showLogo: true,
      pageNumbering: true,
      leftHeaderLogo: { name: 'qp.png', dataUrl: '' },
      rightHeaderLogo: null,
      headerText: 'QuestionPro Employee Experience',
      footerText: 'Confidential — for development use only',
      themeColor: '#1B87E6',
      fontFamily: 'Fira Sans',
      fontColor: '#111827',
      tableHeadingTextColor: '#374151',
      tableBackground1: '#FFFFFF',
      tableBackground2: '#F9FAFB',
      tableBorderColor: '#E5E7EB',
      relationshipIcons: { ...DEFAULT_RELATIONSHIP_ICONS },
      globalWeightsEnabled: true,
      relationshipWeights: { ...DEFAULT_WEIGHTS },
      performanceCategoriesEnabled: true,
      showCategoryHeaders: true,
      categoryHeaderTitle: 'Competency',
      excludeSelfInAverageScore: false,
      excludeSelfInPriorityScore: false,
      performanceCategories: DEFAULT_PERFORMANCE_CATEGORIES.map((category) => ({ ...category })),
      pageSize: 'A4',
      minRatersPerGroup: 3,
      skipEmptyBlocks: true,
    },
    blocks: REPORT360_STARTER_BLOCK_TYPES.map((type) => createReport360Block(type)),
    layoutVersion: 3,
  }
}

export type Report360TemplateOption = {
  id: string
  name: string
  description: string
  template: Report360Template
}

function templateWithBlocks(types: Report360BlockType[]): Report360Template {
  const base = createDefaultReport360Template()
  return {
    ...base,
    blocks: [...base.blocks, ...types.map((type) => createReport360Block(type))],
  }
}

export const REPORT360_TEMPLATE_OPTIONS: Report360TemplateOption[] = [
  {
    id: 'tpl_leadership_debrief',
    name: 'Leadership debrief',
    description:
      'Competency scores, a radar chart, comments, and a development plan for a manager conversation.',
    template: templateWithBlocks([
      'competencyDetail',
      'spiderChart',
      'priorityComments',
      'keyDevelopmentAreas',
      'actionPlan',
    ]),
  },
  {
    id: 'tpl_executive_summary',
    name: 'Executive summary',
    description: 'A short report: overview, top behaviors, and strengths next to growth areas.',
    template: templateWithBlocks(['executiveSummary', 'overallData', 'strengthGrowthIndicators']),
  },
  {
    id: 'tpl_full_individual',
    name: 'Full individual report',
    description:
      'Response counts, scores, comments, recommendations, and an action plan.',
    template: templateWithBlocks([
      'surveyRespondents',
      'executiveSummary',
      'competencyDetail',
      'spiderChart',
      'rankingByRelationship',
      'priorityComments',
      'strengthGrowthIndicators',
      'keyDevelopmentAreas',
      'aiRecommendations',
      'actionPlan',
    ]),
  },
]

export function cloneReport360Template(template: Report360Template): Report360Template {
  return {
    layoutVersion: template.layoutVersion ?? 3,
    masterDesign: {
      ...template.masterDesign,
      relationshipWeights: { ...template.masterDesign.relationshipWeights },
      relationshipIcons: { ...template.masterDesign.relationshipIcons },
      leftHeaderLogo: template.masterDesign.leftHeaderLogo
        ? { ...template.masterDesign.leftHeaderLogo }
        : null,
      rightHeaderLogo: template.masterDesign.rightHeaderLogo
        ? { ...template.masterDesign.rightHeaderLogo }
        : null,
      performanceCategories: template.masterDesign.performanceCategories.map((category) => ({
        ...category,
      })),
    },
    blocks: template.blocks.map((block) => ({
      ...block,
      relationshipWeights: { ...block.relationshipWeights },
      coverImage: block.coverImage ? { ...block.coverImage } : null,
      spiderCompetencyIds: [...block.spiderCompetencyIds],
      spiderQuestionIds: [...block.spiderQuestionIds],
      spiderRelationships: [...block.spiderRelationships],
      lineStyles: { ...block.lineStyles },
      actionPlanPriorities: [...block.actionPlanPriorities],
      canvasLayout: block.canvasLayout
        ? Object.fromEntries(
            Object.entries(block.canvasLayout).map(([key, rect]) => [key, { ...rect }]),
          )
        : undefined,
      beautify: mergeBeautify(
        block.type,
        block.beautify
          ? {
              ...block.beautify,
              objectStyles: Object.fromEntries(
                Object.entries(block.beautify.objectStyles ?? {}).map(([key, style]) => [
                  key,
                  { ...style },
                ]),
              ),
            }
          : undefined,
      ),
      commentQuestionIds: [...block.commentQuestionIds],
      conditionalTexts: block.conditionalTexts.map((item) => ({ ...item })),
    })),
  }
}

function mergeStoredBlock(freshBlock: Report360Block, previous?: Report360Block): Report360Block {
  if (!previous) return freshBlock
  const hadCustomTitle = Boolean(
    previous.title && previous.defaultTitle && previous.title !== previous.defaultTitle,
  )
  return {
    ...freshBlock,
    ...previous,
    defaultTitle: freshBlock.defaultTitle,
    title: hadCustomTitle ? previous.title : freshBlock.defaultTitle,
    locked: freshBlock.locked,
    relationshipWeights: { ...freshBlock.relationshipWeights, ...previous.relationshipWeights },
    lineStyles: { ...freshBlock.lineStyles, ...previous.lineStyles },
    spiderCompetencyIds: previous.spiderCompetencyIds ?? freshBlock.spiderCompetencyIds,
    spiderQuestionIds: previous.spiderQuestionIds ?? freshBlock.spiderQuestionIds,
    spiderRelationships: previous.spiderRelationships ?? freshBlock.spiderRelationships,
    actionPlanPriorities: previous.actionPlanPriorities ?? freshBlock.actionPlanPriorities,
    commentQuestionIds: previous.commentQuestionIds ?? freshBlock.commentQuestionIds,
    conditionalTexts: (previous.conditionalTexts ?? freshBlock.conditionalTexts).map((item) => ({
      id: item.id,
      metric: 'scoringCategory' as const,
      operator:
        item.operator === 'notEqual' || item.operator === 'greaterThan' || item.operator === 'lessThan'
          ? item.operator
          : ('equal' as const),
      value: typeof item.value === 'number' ? item.value : 0,
      body: item.body ?? '',
    })),
    conditionalElse: previous.conditionalElse ?? freshBlock.conditionalElse,
    priorityText: previous.priorityText || freshBlock.priorityText,
    tabularDataHeading: previous.tabularDataHeading ?? freshBlock.tabularDataHeading,
    chartType: previous.chartType === 'horizontalBar' ? 'horizontalBar' : 'bar',
    behaviorDisplay: previous.behaviorDisplay === 'bottom' ? 'bottom' : 'top',
    rankingRelationships: (previous.rankingRelationships ?? []).filter((item) =>
      REPORT360_RELATIONSHIPS.includes(item),
    ),
    coverLabel:
      !previous.coverLabel || previous.coverLabel === '360° Development Report'
        ? freshBlock.coverLabel
        : previous.coverLabel,
    dataSource:
      previous.dataSource === 'Inclusive Leadership'
        ? 'Inclusive leadership'
        : (previous.dataSource ?? freshBlock.dataSource),
    showManagerComments: Boolean(previous.showManagerComments),
    generateRecommendations: previous.generateRecommendations ?? freshBlock.generateRecommendations,
    showSentimentBar: previous.showSentimentBar ?? freshBlock.showSentimentBar,
    chartStyle:
      previous.chartStyle === 'modern' ||
      previous.chartStyle === 'soft' ||
      previous.chartStyle === 'bold'
        ? previous.chartStyle
        : freshBlock.chartStyle,
    canvasLayout: previous.canvasLayout
      ? Object.fromEntries(
          Object.entries(previous.canvasLayout).map(([key, rect]) => [key, { ...rect }]),
        )
      : undefined,
    beautify: mergeBeautify(freshBlock.type, previous.beautify ?? freshBlock.beautify),
  }
}

function percentBandToScore(percent: number): number {
  const score = 1 + (percent / 100) * 4
  return Math.round(Math.min(5, Math.max(1, score)) * 10) / 10
}

function normalizePerformanceCategories(
  categories: Report360PerformanceCategory[],
): Report360PerformanceCategory[] {
  const usesPercent = categories.some((category) => category.max > 5 || category.min > 5)
  if (!usesPercent) return categories.map((category) => ({ ...category }))
  return categories.map((category) => {
    const min = percentBandToScore(category.min)
    const max = percentBandToScore(category.max)
    return { ...category, min: Math.min(min, max), max: Math.max(min, max) }
  })
}

function isKnownBlockType(type: string): type is Report360BlockType {
  return Object.prototype.hasOwnProperty.call(REPORT360_BLOCK_DEFAULT_TITLES, type)
}

export function migrateReport360Template(stored: Report360Template): Report360Template {
  const fresh = createDefaultReport360Template()
  const storedBlocks = (stored.blocks ?? []).filter((block) => isKnownBlockType(block.type))
  const masterDesign: Report360Template['masterDesign'] = {
    ...fresh.masterDesign,
    ...stored.masterDesign,
    relationshipWeights: {
      ...fresh.masterDesign.relationshipWeights,
      ...stored.masterDesign?.relationshipWeights,
    },
    relationshipIcons: {
      ...fresh.masterDesign.relationshipIcons,
      ...stored.masterDesign?.relationshipIcons,
    },
    pageSize: 'A4',
    performanceCategoriesEnabled: stored.masterDesign?.performanceCategoriesEnabled ?? true,
    performanceCategories: normalizePerformanceCategories(
      stored.masterDesign?.performanceCategories?.length
        ? stored.masterDesign.performanceCategories
        : fresh.masterDesign.performanceCategories,
    ),
  }

  if ((stored.layoutVersion ?? 1) < 2) {
    return {
      layoutVersion: 3,
      masterDesign,
      blocks: REPORT360_STARTER_BLOCK_TYPES.map((type) => {
        const freshBlock = fresh.blocks.find((block) => block.type === type) ?? createReport360Block(type)
        return mergeStoredBlock(
          freshBlock,
          storedBlocks.find((block) => block.type === type),
        )
      }),
    }
  }

  const kept = storedBlocks.map((previous) =>
    mergeStoredBlock(createReport360Block(previous.type), previous),
  )
  return {
    layoutVersion: 3,
    masterDesign,
    blocks: withRequiredBlocks(kept),
  }
}

function withRequiredBlocks(blocks: Report360Block[]): Report360Block[] {
  const seen = new Set<Report360BlockType>()
  const unique = blocks.filter((block) => {
    if (!REPORT360_CONSTANT_BLOCK_TYPES.includes(block.type)) return true
    if (seen.has(block.type)) return false
    seen.add(block.type)
    return true
  })
  const master =
    unique.find((block) => block.type === 'masterDesign') ?? createReport360Block('masterDesign')
  let rest = unique.filter((block) => block.type !== 'masterDesign')
  if (!rest.some((block) => block.type === 'cover')) {
    rest = [createReport360Block('cover'), ...rest]
  }
  if (!rest.some((block) => block.type === 'introduction')) {
    const coverIndex = rest.findIndex((block) => block.type === 'cover')
    rest = [
      ...rest.slice(0, coverIndex + 1),
      createReport360Block('introduction'),
      ...rest.slice(coverIndex + 1),
    ]
  }
  return [master, ...rest]
}

function round1(value: number) {
  return Math.round(value * 10) / 10
}

const COMPETENCY_ORDER = REPORT360_COMPETENCIES.map((item) => item.id)

function clamp(value: number) {
  return round1(Math.min(5, Math.max(1, value)))
}

/**
 * `selfBias` shifts the self-rating relative to everyone else, which is what
 * produces blind spots (positive bias) and hidden strengths (negative bias).
 * The per-competency offset keeps a subject from being uniformly off.
 */
function buildBehaviors(
  base: number,
  counts: Record<Report360Relationship, number>,
  selfBias: number,
): Report360BehaviorScore[] {
  return BEHAVIOR_BANK.map((item, index) => {
    const anchor = round1(Math.min(5, Math.max(2.2, base + (index % 3) * 0.15 - 0.2)))
    const competencyOffset = ((COMPETENCY_ORDER as readonly string[]).indexOf(item.competencyId) - 2) * 0.4
    const raw: Record<Report360Relationship, number> = {
      self: clamp(anchor + selfBias + competencyOffset),
      manager: clamp(anchor + 0.3),
      direct_report: clamp(anchor + 0.1),
      peer: clamp(anchor - 0.05),
      external: clamp(anchor + 0.05),
    }
    const scores = {} as Record<Report360Relationship, number | null>
    const responseCounts = {} as Record<Report360Relationship, number>
    REPORT360_RELATIONSHIPS.forEach((relationship) => {
      const responders = counts[relationship] ?? 0
      responseCounts[relationship] = responders
      scores[relationship] = responders > 0 ? raw[relationship] : null
    })
    const present = REPORT360_RELATIONSHIPS.map((key) => scores[key]).filter(
      (value): value is number => value != null,
    )
    const mean = present.length === 0 ? 0 : round1(present.reduce((sum, value) => sum + value, 0) / present.length)
    return {
      id: `beh_${index + 1}`,
      competencyId: item.competencyId,
      competency: item.competency,
      text: item.text,
      importance: item.importance,
      scores,
      responseCounts,
      overall: mean,
      mean,
    }
  })
}

function buildGaps(behaviors: Report360BehaviorScore[]): Report360Gap[] {
  const byComp = new Map<string, Report360BehaviorScore[]>()
  behaviors.forEach((behavior) => {
    const list = byComp.get(behavior.competencyId) ?? []
    list.push(behavior)
    byComp.set(behavior.competencyId, list)
  })
  return [...byComp.entries()].map(([competencyId, items]) => {
    const selfScore = round1(
      items.reduce((sum, item) => sum + (item.scores.self ?? 0), 0) / items.length,
    )
    const othersAvg = round1(
      items.reduce((sum, item) => {
        const others = [
          item.scores.manager,
          item.scores.direct_report,
          item.scores.peer,
          item.scores.external,
        ].filter((value): value is number => value != null)
        if (others.length === 0) return sum
        return sum + others.reduce((inner, value) => inner + value, 0) / others.length
      }, 0) / items.length,
    )
    return {
      competencyId,
      competency: items[0]?.competency ?? competencyId,
      selfScore,
      othersAvg,
      gap: round1(othersAvg - selfScore),
    }
  })
}

function buildTrend(overall: number) {
  const start = Math.max(58, overall - 8)
  return [2022, 2023, 2024, 2025].map((year, index) => {
    const bump = index * ((overall - start) / 3)
    return {
      year,
      overall: Math.round(start + bump),
      leadership: Math.round(start + bump + 1),
      communication: Math.round(start + bump - 1),
      collaboration: Math.round(start + bump),
      inclusion: Math.round(start + bump + 2),
      influence: Math.round(start + bump - 2),
    }
  })
}

const DEFAULT_COMMENTS: Record<string, Report360Comment[]> = {
  q_open_continue: [
    {
      relationship: 'manager',
      source: 'Leadership',
      text: 'Keep running the cross-functional forum — it is the one meeting where decisions actually get made.',
    },
    {
      relationship: 'peer',
      source: 'Communication',
      text: 'Continue bringing people in early. Partner teams feel consulted rather than informed.',
    },
    {
      relationship: 'direct_report',
      source: 'Inclusive leadership',
      text: 'Please keep the weekly written update. It is the only place I see the full picture.',
    },
  ],
  q_open_stop: [
    {
      relationship: 'peer',
      source: 'Collaboration',
      text: 'Stop reopening decisions after the group has committed. It resets the work.',
    },
    {
      relationship: 'direct_report',
      source: 'Leadership',
      text: 'Stop taking the escalation yourself — hand it to the person who owns the area.',
    },
  ],
  q_open_start: [
    {
      relationship: 'manager',
      source: 'Influence',
      text: 'Start naming one development focus per quarter so we can track progress together.',
    },
    {
      relationship: 'external',
      source: 'Communication',
      text: 'Start sharing the reasoning earlier. Trusted advisor already, but the "why" arrives late.',
    },
    {
      relationship: 'peer',
      source: 'Collaboration',
      text: 'Start closing meetings with who owns what by when.',
    },
  ],
}

function defaultQxBotCards(): Report360QxBotCard[] {
  return [
    {
      title: 'Coach in public, correct in private',
      tag: 'Leadership',
      body: 'Direct reports consistently describe fair process but want more visible recognition of their work.',
      steps: [
        'Schedule two skip-level conversations this month.',
        'Share one decision rationale in the next team meeting.',
        'Ask a direct report to lead a standup recap.',
      ],
    },
    {
      title: 'Close the self versus others gap',
      tag: 'Self-awareness',
      body: 'Self-ratings sit below the manager and peer average on decision-making behaviors.',
      steps: [
        'Ask your manager which behavior they rated highest.',
        'Pick one inclusion behavior to practice for 30 days.',
        'Request a mid-cycle pulse from two peers.',
      ],
    },
    {
      title: 'Turn comments into a 90-day plan',
      tag: 'Development planning',
      body: 'Multiple rater groups raised decision speed, which makes it the highest-value place to start.',
      steps: [
        'Choose the top priority comment and write a success metric.',
        'Pair with a peer coach for monthly check-ins.',
        'Review progress in your next 1:1.',
      ],
    },
    {
      title: 'Protect the deep-work block',
      tag: 'Focus',
      body: 'Comments mention slow written responses during weeks with heavy meeting load.',
      steps: [
        'Block two 90-minute focus sessions each week.',
        'Move status updates to an async doc.',
        'Decline meetings without an agenda.',
      ],
    },
    {
      title: 'Make priorities visible',
      tag: 'Communication',
      body: 'Peers report they are unsure which of three initiatives matters most this quarter.',
      steps: [
        'Publish a one-page quarterly priority list.',
        'Restate the top priority at the start of each staff meeting.',
        'Retire one initiative that no longer fits.',
      ],
    },
  ]
}

function createSubject(params: {
  id: string
  surveyId: string
  name: string
  role: string
  baselineScore: number
  generatedDate: string | null
  evaluatorCounts?: Partial<Record<Report360Relationship, number>>
  strengths: string[]
  developmentAreas: string[]
  alignmentStatement: string
  comments?: Record<string, Report360Comment[]>
  includeTrend?: boolean
  qxBotGeneratedAt?: string | null
  /** Positive: rates self above others. Negative: rates self below others. */
  selfBias?: number
}): Report360Subject {
  const counts: Record<Report360Relationship, number> = {
    self: 1,
    manager: 1,
    direct_report: 4,
    peer: 5,
    external: 1,
    ...params.evaluatorCounts,
  }
  const behaviors = buildBehaviors(params.baselineScore / 20, counts, params.selfBias ?? 0)
  const comments = params.comments ?? DEFAULT_COMMENTS
  const commentCount = Object.values(comments).reduce((sum, list) => sum + list.length, 0)
  return {
    id: params.id,
    surveyId: params.surveyId,
    name: params.name,
    role: params.role,
    baselineScore: params.baselineScore,
    generatedDate: params.generatedDate,
    evaluatorCounts: counts,
    behaviors,
    gaps: buildGaps(behaviors),
    trend: params.includeTrend === false ? [] : buildTrend(params.baselineScore),
    strengths: params.strengths,
    developmentAreas: params.developmentAreas,
    alignmentStatement: params.alignmentStatement,
    qxBot: {
      responseCount: commentCount,
      generatedAt: params.qxBotGeneratedAt ?? params.generatedDate,
      sentimentPositive: Math.min(78, params.baselineScore - 4),
      sentimentNeutral: 14,
      sentimentNegative: Math.max(8, 100 - params.baselineScore - 10),
      cards: defaultQxBotCards(),
      commentInsights: {
        strengths: [
          'Raters describe calm, inclusive facilitation in mixed-stakeholder meetings.',
          'Manager comments highlight reliable follow-through on commitments.',
        ],
        improvements: [
          'Peers want faster decisions when tradeoffs are clear.',
          'Direct reports asked for more visible career-path conversations.',
        ],
      },
    },
    comments,
    nominatedRaters: [
      { name: 'Rajesh Kumar', relationship: 'Manager', status: 'Completed' },
      { name: 'Nina Patel', relationship: 'Direct report', status: 'Completed' },
      { name: 'Omar Haddad', relationship: 'Direct report', status: 'Completed' },
      { name: 'Grace Liu', relationship: 'Peer', status: 'Completed' },
      { name: 'Chris Vogel', relationship: 'Peer', status: 'Opened' },
      { name: 'Dana Ruiz', relationship: 'External', status: 'Invited' },
    ],
    actionPlanItems: [
      {
        priority: '#1',
        behavior: 'Makes timely decisions with incomplete information.',
        action: 'Time-box two decisions per week and share the rationale in Slack.',
      },
      {
        priority: '#2',
        behavior: 'Develops people for the next role.',
        action: 'Run a career 1:1 with each direct report this month.',
      },
      {
        priority: '#3',
        behavior: 'Communicates a compelling vision.',
        action: 'Open the next all-hands with a 3-slide “where we are going” story.',
      },
    ],
  }
}

export const MOCK_360_REPORT_SUBJECTS: Report360Subject[] = [
  createSubject({
    id: 'sub_sarah_mehta',
    surveyId: 'surv360_leadership_2025',
    name: 'Sarah Mehta',
    role: 'Senior Manager',
    baselineScore: 76,
    generatedDate: '2025-06-12T10:00:00.000Z',
    strengths: ['Inclusive facilitation', 'Stakeholder relationships', 'Follow-through'],
    developmentAreas: ['Decision speed', 'Visible career coaching', 'Closing the loop'],
    alignmentStatement:
      'Others rate Sarah slightly higher than she rates herself — a constructive, modest self-view.',
  }),
  createSubject({
    id: 'sub_arun_sharma',
    surveyId: 'surv360_leadership_2025',
    name: 'Arun Sharma',
    role: 'Director',
    baselineScore: 82,
    generatedDate: '2025-06-11T10:00:00.000Z',
    evaluatorCounts: { self: 1, manager: 1, direct_report: 5, peer: 6, external: 2 },
    strengths: ['Strategic framing', 'Cross-team influence', 'Calm under pressure'],
    developmentAreas: ['Delegating earlier', 'Written brevity'],
    alignmentStatement: 'Self and others are closely aligned at the high end of the scale.',
  }),
  createSubject({
    id: 'sub_priya_nair',
    surveyId: 'surv360_leadership_2025',
    name: 'Priya Nair',
    role: 'Team Lead',
    baselineScore: 71,
    generatedDate: '2025-06-10T09:00:00.000Z',
    strengths: ['Peer collaboration', 'Listening'],
    developmentAreas: ['Setting direction', 'Holding the bar'],
    alignmentStatement:
      'Priya rates herself above peers on direction-setting; others want more explicit priorities.',
    selfBias: 1,
  }),
  createSubject({
    id: 'sub_raj_patel',
    surveyId: 'surv360_leadership_2025',
    name: 'Raj Patel',
    role: 'Analyst',
    baselineScore: 64,
    generatedDate: '2025-06-09T09:00:00.000Z',
    evaluatorCounts: { self: 1, manager: 1, direct_report: 0, peer: 4, external: 0 },
    strengths: ['Reliability', 'Peer support'],
    developmentAreas: ['Influence without authority', 'Executive presence'],
    alignmentStatement:
      'No direct report or external evaluators — those columns are omitted from this report.',
  }),
  createSubject({
    id: 'sub_alexandria',
    surveyId: 'surv360_leadership_2025',
    name: 'Alexandria-Catherine Montgomery-Whitaker',
    role: 'Principal Program Manager, Global Workforce Experience Operations',
    baselineScore: 88,
    generatedDate: '2025-06-08T14:00:00.000Z',
    strengths: ['Inclusive leadership', 'Stakeholder orchestration', 'Coaching'],
    developmentAreas: ['Protecting focus time'],
    alignmentStatement: 'Consistently high scores across relationships with little self-other gap.',
    selfBias: 0,
  }),
  createSubject({
    id: 'sub_maya_okonkwo',
    surveyId: 'surv360_leadership_2025',
    name: 'Maya Okonkwo',
    role: 'Engineering Manager',
    baselineScore: 69,
    generatedDate: null,
    strengths: ['Technical mentoring', 'Fair process'],
    developmentAreas: ['Upward communication', 'Celebrating wins'],
    alignmentStatement: 'First cycle for Maya, so there is no prior-year trend to compare against.',
    includeTrend: false,
    selfBias: 0.5,
  }),
  createSubject({
    id: 'sub_james_whitfield',
    surveyId: 'surv360_leadership_2025',
    name: 'James Whitfield',
    role: 'Sales Manager',
    baselineScore: 79,
    generatedDate: '2025-06-07T11:00:00.000Z',
    strengths: ['Energy in the room', 'Customer advocacy'],
    developmentAreas: ['Listening before pitching', 'Peer coordination'],
    alignmentStatement: 'Manager scores lead self scores — others see more leadership than James claims.',
    selfBias: -1,
  }),
  createSubject({
    id: 'sub_elena_vasquez',
    surveyId: 'surv360_leadership_2025',
    name: 'Elena Vasquez',
    role: 'People Partner',
    baselineScore: 84,
    generatedDate: '2025-06-06T16:00:00.000Z',
    strengths: ['Psychological safety', 'Difficult conversations'],
    developmentAreas: ['Saying no to extra programs'],
    alignmentStatement: 'High alignment between self, manager, and peers.',
  }),
  createSubject({
    id: 'sub_tom_bergstrom',
    surveyId: 'surv360_leadership_2025',
    name: 'Tom Bergström',
    role: 'Finance Manager',
    baselineScore: 74,
    generatedDate: '2025-06-05T09:00:00.000Z',
    strengths: ['Analytical rigor', 'Audit readiness'],
    developmentAreas: ['Storytelling with numbers'],
    alignmentStatement: 'Ratings are stable, but no evaluator left written feedback this cycle.',
    comments: {},
  }),
  createSubject({
    id: 'sub_david_park',
    surveyId: 'surv360_manager_q1',
    name: 'David Park',
    role: 'Engineering Manager',
    baselineScore: 80,
    generatedDate: '2026-03-10T10:00:00.000Z',
    strengths: ['Clear expectations', 'Timely feedback'],
    developmentAreas: ['Workload leveling'],
    alignmentStatement:
      'Direct reports rate David higher than he rates himself on feedback quality.',
    selfBias: -0.6,
  }),
  createSubject({
    id: 'sub_lisa_wang',
    surveyId: 'surv360_manager_q1',
    name: 'Lisa Wang',
    role: 'Customer Success Manager',
    baselineScore: 58,
    generatedDate: null,
    evaluatorCounts: { self: 1, manager: 1, direct_report: 2, peer: 1, external: 0 },
    strengths: ['Customer empathy'],
    developmentAreas: ['Team coaching', 'Prioritization'],
    alignmentStatement:
      'Direct report and peer groups are below the confidentiality threshold, so they are reported as combined others.',
    comments: {
      q_open_continue: [
        { relationship: 'manager', source: 'Leadership', text: 'Keep protecting renewal accounts during the transition.' },
      ],
      q_open_start: [
        { relationship: 'manager', source: 'Inclusive leadership', text: 'Start delegating the weekly account review.' },
      ],
    },
  }),
  createSubject({
    id: 'sub_noah_kim',
    surveyId: 'surv360_manager_q1',
    name: 'Noah Kim',
    role: 'Operations Lead',
    baselineScore: 73,
    generatedDate: '2026-03-08T10:00:00.000Z',
    strengths: ['Process clarity', 'Cross-team handoffs'],
    developmentAreas: ['Coaching depth'],
    alignmentStatement:
      'Self and others agree on process strength and coaching as the stretch area.',
  }),
  createSubject({
    id: 'sub_amira_hassan',
    surveyId: 'surv360_newhire_90',
    name: 'Amira Hassan',
    role: 'Associate Product Manager',
    baselineScore: 70,
    generatedDate: '2025-08-20T10:00:00.000Z',
    evaluatorCounts: { self: 1, manager: 1, direct_report: 0, peer: 3, external: 1 },
    strengths: ['Curiosity', 'Onboarding speed'],
    developmentAreas: ['Asking for context earlier'],
    alignmentStatement: '90-day scores are directional; rater groups are still thin.',
    includeTrend: false,
  }),
]

export function getReport360Subjects(surveyId: string): Report360Subject[] {
  return MOCK_360_REPORT_SUBJECTS.filter((subject) => subject.surveyId === surveyId)
}

/** Sample person used when the preview is set to mock data. */
export function getReport360MockSubject(surveyId: string): Report360Subject {
  const sample = MOCK_360_REPORT_SUBJECTS[0]
  return {
    ...JSON.parse(JSON.stringify(sample)) as Report360Subject,
    id: 'sub_mock_preview',
    surveyId,
    name: 'Sample employee',
    role: 'Sample role',
  }
}

export function getReport360Subject(
  surveyId: string,
  subjectId: string,
): Report360Subject | undefined {
  return getReport360Subjects(surveyId).find((subject) => subject.id === subjectId)
}

export function countGeneratedReports(surveyId: string): number {
  return getReport360Subjects(surveyId).filter((subject) => subject.generatedDate).length
}

export function evaluatorTotal(subject: Report360Subject): number {
  return Object.values(subject.evaluatorCounts).reduce((sum, value) => sum + value, 0)
}

export function getOpenQuestion(questionId: string): Report360OpenQuestion | undefined {
  return REPORT360_OPEN_QUESTIONS.find((question) => question.id === questionId)
}
