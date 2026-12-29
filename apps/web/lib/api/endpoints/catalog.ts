import { request } from '../client'
import type {
  CourseDetail,
  CourseQuery,
  CourseSummary,
  OutlineNode,
  Page,
  TeacherProfile,
} from '../types'

const enc = encodeURIComponent

export const listCourses = (query: CourseQuery = {}) =>
  request<Page<CourseSummary>>('/courses', { query: { ...query } })

/** Logged server-side to search_logs (analytics #12). */
export const searchCourses = (q: string, query: Omit<CourseQuery, 'q'> = {}) =>
  request<Page<CourseSummary>>('/search', { query: { ...query, q } })

/** Hashtags on published courses, most used first. */
export const listHashtags = () => request<{ tag: string; courses: number }[]>('/hashtags')

/** What an API from before the public details leaves out (be rolled back under this web). */
const NO_DETAILS: Pick<CourseDetail, 'offlineStudents' | 'includes' | 'faq'> = {
  offlineStudents: 0,
  includes: [],
  faq: [],
}
export const getCourse = async (slug: string) => ({
  ...NO_DETAILS,
  ...(await request<CourseDetail>(`/courses/${enc(slug)}`)),
})

export const getCourseOutline = (slug: string) =>
  request<OutlineNode[]>(`/courses/${enc(slug)}/outline`)

export const listTeachers = (query: { q?: string; page?: number; pageSize?: number } = {}) =>
  request<Page<TeacherProfile>>('/teachers', { query })

export const getTeacher = (id: string) => request<TeacherProfile>(`/teachers/${enc(id)}`)
