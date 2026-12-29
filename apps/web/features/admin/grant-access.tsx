'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { ConfirmDialog } from '@/components/ui/dialog'
import { Label } from '@/components/ui/display'
import { SelectField, TextField } from '@/components/ui/form'
import { grantAccess, grantCourses, grantStudents } from '@/lib/api/endpoints/admin'
import type { Id } from '@/lib/api/types'
import { useErrorMessage } from '@/lib/api/use-error-message'

type Student = Awaited<ReturnType<typeof grantStudents>>[number]
type Course = Awaited<ReturnType<typeof grantCourses>>[number]

// The picked item stays listed if a refetch drops it: Confirm must never grant something not on screen.
const listed = <T extends { id: Id }>(found: T[] = [], picked: T | null) =>
  picked && !found.some((x) => x.id === picked.id) ? [picked, ...found] : found

/** Grant access (reason required). With `student` given, only the course is chosen. */
export function GrantAccessDialog({
  open,
  onClose,
  student,
}: {
  open: boolean
  onClose: () => void
  student?: { id: Id; fullName: string }
}) {
  const t = useTranslations('admin.enrollments')
  const s = useTranslations('status')
  const errorMessage = useErrorMessage()
  const qc = useQueryClient()
  const [who, setWho] = useState('')
  const [pickedStudent, setPickedStudent] = useState<Student | null>(null)
  const [what, setWhat] = useState('')
  const [course, setCourse] = useState<Course | null>(null)
  const q = who.trim()
  const found = useQuery({
    queryKey: ['admin', 'grant', 'students', q],
    queryFn: () => grantStudents(q),
    enabled: open && !student && q.length >= 2,
  })
  const courses = useQuery({
    queryKey: ['admin', 'grant', 'courses', what.trim()],
    queryFn: () => grantCourses(what.trim()),
    enabled: open,
  })
  const studentList = listed(found.data, pickedStudent)
  const courseList = listed(courses.data, course)
  const chosen = student ?? pickedStudent
  return (
    <ConfirmDialog
      open={open}
      reason
      disabled={!chosen || !course}
      onClose={() => {
        setWho('')
        setPickedStudent(null)
        setWhat('')
        setCourse(null)
        onClose()
      }}
      title={t('grant')}
      body={t('grantBody')}
      onConfirm={async (reason) => {
        await grantAccess(chosen!.id, course!.id, reason)
        await Promise.all(
          ['enrollments', 'userHistory'].map((k) =>
            qc.invalidateQueries({ queryKey: ['admin', k] }),
          ),
        )
      }}
    >
      {student ? (
        <div className="flex justify-between gap-3 text-sm">
          <Label>{t('student')}</Label>
          <span className="text-right">{student.fullName}</span>
        </div>
      ) : (
        <>
          <TextField
            type="search"
            label={t('findStudent')}
            value={who}
            maxLength={100}
            onChange={(e) => (setWho(e.target.value), setPickedStudent(null))}
          />
          <SelectField
            label={t('student')}
            error={found.error ? errorMessage(found.error) : undefined}
            hint={found.data?.length === 0 ? t('noStudent') : undefined}
            value={pickedStudent?.id ?? ''}
            onChange={(e) =>
              setPickedStudent(studentList.find((u) => u.id === e.target.value) ?? null)
            }
            options={[
              ['', '—'],
              ...studentList.map((u) => [u.id, `${u.fullName} · ${u.email}`] as const),
            ]}
          />
        </>
      )}
      <TextField
        type="search"
        label={t('findCourse')}
        value={what}
        maxLength={100}
        onChange={(e) => (setWhat(e.target.value), setCourse(null))}
      />
      <SelectField
        label={t('course')}
        error={courses.error ? errorMessage(courses.error) : undefined}
        hint={courses.data?.length === 0 ? t('noCourse') : undefined}
        value={course?.id ?? ''}
        onChange={(e) => setCourse(courseList.find((x) => x.id === e.target.value) ?? null)}
        options={[
          ['', '—'],
          ...courseList.map(
            (x) =>
              [x.id, x.status === 'PUBLISHED' ? x.title : `${x.title} · ${s(x.status)}`] as const,
          ),
        ]}
      />
    </ConfirmDialog>
  )
}
