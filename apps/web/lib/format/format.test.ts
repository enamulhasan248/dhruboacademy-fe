import { formatDate, formatDuration, formatMoney, formatPercent } from '.'

describe('formatMoney', () => {
  it('uses BDT in English and ৳ in Bangla with Western digits', () => {
    expect(formatMoney('1500.00', 'en')).toBe('BDT 1,500')
    expect(formatMoney('1500.00', 'bn')).toBe('৳ 1,500')
    expect(formatMoney('1234567.5', 'en')).toBe('BDT 1,234,567.5')
  })
  it('handles zero, negatives and rejects garbage', () => {
    expect(formatMoney(0, 'en')).toBe('BDT 0')
    expect(formatMoney('-250.75', 'bn')).toBe('-৳ 250.75')
    expect(() => formatMoney('abc', 'en')).toThrow(RangeError)
  })
})

describe('formatDate', () => {
  it('shows UTC instants in Asia/Dhaka (UTC+6), crossing midnight', () => {
    expect(formatDate('2026-11-03T18:30:00Z', 'en')).toBe('4 Nov 2026')
    expect(formatDate('2026-11-03T18:30:00Z', 'bn', 'dateTime')).toMatch(/2026.*12:30/)
  })
  it('keeps Western digits in Bangla', () => {
    expect(formatDate('2026-11-03T05:00:00Z', 'bn')).not.toMatch(/[০-৯]/)
  })
  it('rejects invalid input', () => {
    expect(() => formatDate('nope', 'en')).toThrow(RangeError)
  })
})

describe('formatDuration / formatPercent', () => {
  it('formats durations', () => {
    expect(formatDuration(725)).toBe('12:05')
    expect(formatDuration(3723)).toBe('1:02:03')
    expect(formatDuration(-5)).toBe('0:00')
  })
  it('rounds percentages to one decimal', () => {
    expect(formatPercent(66.666)).toBe('66.7%')
  })
})
