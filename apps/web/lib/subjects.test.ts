import { artFor, subjectOf } from './subjects'

test('reads the subject from English and Bangla titles', () => {
  expect(subjectOf('HSC Physics 1st Paper')).toBe('physics')
  expect(subjectOf('HSC Higher Math')).toBe('math')
  expect(subjectOf('এইচএসসি রসায়ন ১ম পত্র')).toBe('chemistry')
  // The same word with its য় typed as one letter, and as two.
  expect(subjectOf('রসা\u09df\u09a8')).toBe('chemistry')
  expect(subjectOf('রসা\u09af\u09bc\u09a8')).toBe('chemistry')
  expect(subjectOf('HSC ICT & Programming')).toBe('ict')
  expect(subjectOf('Spoken English')).toBeNull()
  expect(subjectOf('Predicting exam questions')).toBeNull()
  expect(subjectOf(null)).toBeNull()
})

test('falls back to the generic art', () => {
  expect(artFor('HSC Biology 2nd Paper').dark).toBe('/art/course-4-dark.jpg')
  expect(artFor('Something else').light).toBe('/art/course-6-light.jpg')
})
