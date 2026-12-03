// 시간표 파싱 및 시간 겹침 검사 유틸리티

export type DayOfWeek = '월' | '화' | '수' | '목' | '금' | '토'

export interface ParsedSchedule {
  room: string
  day: DayOfWeek
  start: string // 'HH:MM'
  end: string // 'HH:MM'
}

/**
 * 'HH:MM' 문자열을 자정 기준 분(minutes) 단위 숫자로 변환
 */
export function timeStringToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number)
  return h * 60 + m
}

/**
 * 분(minutes) 단위 숫자를 'HH:MM' 형식 문자열로 변환
 */
export function minutesToTimeString(minutes: number): string {
  const h = String(Math.floor(minutes / 60)).padStart(2, '0')
  const m = String(minutes % 60).padStart(2, '0')
  return `${h}:${m}`
}

/**
 * courses 테이블의 '시간표' 문자열을 파싱하는 함수
 *
 * 형식 예시:
 * - "[15-214:목(14:00~14:50)(15:00~15:50)]"
 * - "[15-214:월(09:00~09:50)][7-301:수(10:00~10:50)]"
 *
 * 특징:
 * 1. 한 과목에 여러 개의 [ ] 블록이 있는 경우 모두 처리
 * 2. 같은 요일에 이어지는 연속 교시(예: 14:00~14:50 + 15:00~15:50)는 하나의 블록(14:00~15:50)으로 자동 병합
 * 3. 비어 있거나 형식이 다를 경우(원격/온라인 등) 오류 없이 빈 배열([]) 반환
 */
export function parseTimetable(scheduleText?: string | null): ParsedSchedule[] {
  if (!scheduleText || typeof scheduleText !== 'string') {
    return []
  }

  const trimmed = scheduleText.trim()
  if (!trimmed) {
    return []
  }

  // 대괄호 블록 추출: [강의실:요일(시간)...]
  const blockMatches = trimmed.match(/\[[^\]]+\]/g)
  if (!blockMatches) {
    return []
  }

  const results: ParsedSchedule[] = []

  for (const block of blockMatches) {
    // 괄호 제거 후 콜론(:) 분리
    const inner = block.slice(1, -1).trim()
    const colonIndex = inner.indexOf(':')
    if (colonIndex === -1) continue

    const room = inner.slice(0, colonIndex).trim()
    const rest = inner.slice(colonIndex + 1).trim()

    // 요일 뒤에 시간 구간 (HH:MM~HH:MM) 패턴들이 오는 형태 매칭
    // 예: "수(10:00~10:50)(11:00~11:50)" 또는 "월,수(10:00~11:15)"
    const dayMatches = rest.match(/([월화수목금토일])(\(\d{1,2}:\d{2}~\d{1,2}:\d{2}\))+/g)
    if (!dayMatches) continue

    for (const dayPart of dayMatches) {
      const day = dayPart[0] as DayOfWeek
      const timeMatches = dayPart.match(/\((\d{1,2}:\d{2})~(\d{1,2}:\d{2})\)/g)
      if (!timeMatches || timeMatches.length === 0) continue

      // 시간 구간 추출
      const intervals = timeMatches.map((tm) => {
        const [s, e] = tm.slice(1, -1).split('~')
        return {
          startMinutes: timeStringToMinutes(s.trim()),
          endMinutes: timeStringToMinutes(e.trim()),
        }
      })

      // 시작 시각 기준으로 오름차순 정렬
      intervals.sort((a, b) => a.startMinutes - b.startMinutes)

      // 연속된 교시 병합
      // (예: 50분 표준 수업의 경우 10분 쉬는 시간 간격(start <= end + 15)이면 하나의 블록으로 합침)
      let mergedStart = intervals[0].startMinutes
      let mergedEnd = intervals[0].endMinutes

      for (let i = 1; i < intervals.length; i++) {
        const nextStart = intervals[i].startMinutes
        const nextEnd = intervals[i].endMinutes

        if (nextStart <= mergedEnd + 15) {
          mergedEnd = Math.max(mergedEnd, nextEnd)
        } else {
          results.push({
            room,
            day,
            start: minutesToTimeString(mergedStart),
            end: minutesToTimeString(mergedEnd),
          })
          mergedStart = nextStart
          mergedEnd = nextEnd
        }
      }

      results.push({
        room,
        day,
        start: minutesToTimeString(mergedStart),
        end: minutesToTimeString(mergedEnd),
      })
    }
  }

  return results
}

/**
 * parseTimetable 유틸을 사용하여 두 시간표 간의 시간 겹침(충돌)을 검사하는 함수
 * 충돌 시 충돌 요일 및 시간대 안내 문자열을 반환하고, 충돌이 없으면 null 반환
 */
export function checkScheduleConflict(
  existingSchedule?: string | null,
  newSchedule?: string | null
): string | null {
  if (!existingSchedule || !newSchedule) return null

  const existingSlots = parseTimetable(existingSchedule)
  const newSlots = parseTimetable(newSchedule)

  if (existingSlots.length === 0 || newSlots.length === 0) return null

  for (const newSlot of newSlots) {
    const newStart = timeStringToMinutes(newSlot.start)
    const newEnd = timeStringToMinutes(newSlot.end)

    for (const exSlot of existingSlots) {
      if (newSlot.day === exSlot.day) {
        const exStart = timeStringToMinutes(exSlot.start)
        const exEnd = timeStringToMinutes(exSlot.end)

        // 시간 구간 겹침 공식: newStart < exEnd && newEnd > exStart
        if (newStart < exEnd && newEnd > exStart) {
          return `${newSlot.day}요일 (${newSlot.start} ~ ${newSlot.end})`
        }
      }
    }
  }

  return null
}
