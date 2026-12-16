import { request } from '../client'
import type {
  ContentKind,
  CourseSummary,
  Id,
  IsoDate,
  MediaKind,
  MyEnrollment,
  NodeType,
  OutlineNode,
  QuestionType,
  RichText,
} from '../types'

export type MyCourse = MyEnrollment & { course: CourseSummary | null }

export type ProgressNode = Omit<OutlineNode, 'children'> & {
  status: 'IN_PROGRESS' | 'COMPLETED' | null
  completedAt: IsoDate | null
  children: ProgressNode[]
}

export interface CourseProgress {
  courseId: Id
  percent: number
  lessonsDone: number
  lessonsTotal: number
  lastNodeId: Id | null
  completedAt: IsoDate | null
  tree: ProgressNode[]
}

export interface Attachment {
  mediaAssetId: Id
  label: string | null
  kind: MediaKind
  filename: string
  mimeType: string
  sizeBytes: number | null
}

export interface LearnerNode {
  node: {
    id: Id
    courseId: Id
    parentId: Id | null
    nodeType: NodeType
    title: string
    isFreePreview: boolean
    quizId: Id | null
  }
  revision: {
    contentKind: ContentKind
    title: string
    body: RichText | null
    mediaAssetId: Id | null
    estimatedMinutes: number | null
    publishedAt: IsoDate | null
    attachments: Attachment[]
  } | null
  prevId: Id | null
  nextId: Id | null
}

export interface MediaUrl {
  kind: MediaKind
  mimeType: string
  url: string
  expiresAt: IsoDate
}

export interface QuizOverview {
  id: Id
  nodeId: Id
  title: string
  passPercent: string
  maxAttempts: number | null
  timeLimitSeconds: number | null
  questionCount: number
  attemptsUsed: number
  attemptsLeft: number | null
  bestScorePercent: number | null
  passed: boolean
  inProgressAttemptId: Id | null
}

export interface AttemptQuestion {
  id: Id
  questionType: QuestionType
  prompt: RichText
  mediaAssetId: Id | null
  points: number
  options: { id: Id; label: string; isCorrect?: boolean }[]
  selectedOptionIds: Id[]
  isCorrect?: boolean
  explanation?: RichText | null
}

export interface Attempt {
  id: Id
  quizId: Id
  nodeId: Id
  attemptNo: number
  status: 'IN_PROGRESS' | 'SUBMITTED' | 'ABANDONED'
  startedAt: IsoDate
  submittedAt: IsoDate | null
  deadline: IsoDate | null
  result: {
    scorePoints: string
    maxPoints: string
    scorePercent: string
    passed: boolean | null
  } | null
  questions: AttemptQuestion[]
}

export const myCourses = () => request<MyCourse[]>('/me/courses')
export const courseProgress = (courseId: Id) =>
  request<CourseProgress>(`/me/courses/${courseId}/progress`)
export const saveProgress = (
  nodeId: Id,
  body: {
    positionSeconds?: number
    positionPage?: number
    timeSpentSeconds?: number
    completed?: boolean
  },
) =>
  request<{ status: string; coursePercent: number }>(`/me/progress/${nodeId}`, {
    method: 'PUT',
    body,
  })

export const getNode = (id: Id) => request<LearnerNode>(`/nodes/${id}`)
/** Never cached: signed URLs expire (X-03). */
export const mediaUrl = (mediaId: Id, nodeId: Id) =>
  request<MediaUrl>(`/media/${mediaId}/url`, { query: { nodeId } })

export const quizOverview = (quizId: Id) => request<QuizOverview>(`/quizzes/${quizId}`)
export const startAttempt = (quizId: Id) =>
  request<Attempt>(`/quizzes/${quizId}/attempts`, { method: 'POST', body: {} })
export const getAttempt = (id: Id) => request<Attempt>(`/attempts/${id}`)
export const saveAnswers = (id: Id, answers: { questionId: Id; selectedOptionIds: Id[] }[]) =>
  request<void>(`/attempts/${id}/answers`, { method: 'PUT', body: { answers } })
export const submitAttempt = (id: Id) =>
  request<Attempt>(`/attempts/${id}/submit`, { method: 'POST', body: {} })

export interface AttemptSummary {
  id: Id
  quizId: Id
  attemptNo: number
  status: Attempt['status']
  scorePercent: string | null
  passed: boolean | null
  startedAt: IsoDate
  submittedAt: IsoDate | null
}
export const myAttempts = (quizId: Id) =>
  request<AttemptSummary[]>('/me/attempts', { query: { quizId } })
