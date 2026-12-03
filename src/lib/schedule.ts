// 기존 schedule.ts를 사용하는 다른 모듈과의 호환성을 위해 timetable.ts의 함수들을 그대로 re-export합니다.
export {
  type DayOfWeek,
  type ParsedSchedule,
  timeStringToMinutes,
  minutesToTimeString,
  parseTimetable,
  checkScheduleConflict,
} from './timetable'
