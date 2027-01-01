import { is16by9, ratioText } from './thumbnail-upload'

test('16:9 check allows rounding, refuses other shapes', () => {
  expect(is16by9(1920, 1080)).toBe(true)
  expect(is16by9(1366, 768)).toBe(true)
  expect(is16by9(1280, 960)).toBe(false)
  expect(is16by9(1000, 1000)).toBe(false)
  expect(is16by9(10, 0)).toBe(false)
})

test('ratio text names common shapes', () => {
  expect(ratioText(1280, 960)).toBe('4:3')
  expect(ratioText(800, 800)).toBe('1:1')
  expect(ratioText(1500, 1001)).toBe('1.50:1')
})
