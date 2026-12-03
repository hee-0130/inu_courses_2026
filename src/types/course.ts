export interface Course {
  순번: number
  이수구분?: string | null
  이수영역?: string | null
  학수번호?: string | null
  교과목명?: string | null
  '교과목명(영문)'?: string | null
  담당교수?: string | null
  강의실?: string | null
  '시간표(교시)'?: string | null
  '시간표(시간)'?: string | null
  교시유형?: string | null
  수강가격?: number | null
  단가?: number | null
  학점?: number | null
  시수?: number | null
  이론?: number | null
  실습?: number | null
  정원?: number | null
  수업구분?: string | null
  수업유형?: string | null
  성적평가?: string | null
  원어강의?: string | null
}
