import { loadTossPayments, TossPaymentsSDK } from '@tosspayments/tosspayments-sdk'

let tossPaymentsPromise: Promise<TossPaymentsSDK> | null = null

/**
 * NEXT_PUBLIC_TOSS_CLIENT_KEY를 가져옵니다.
 */
export function getTossClientKey(): string {
  const clientKey = process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY
  if (!clientKey || !clientKey.trim()) {
    throw new Error(
      '토스페이먼츠 연동 오류: NEXT_PUBLIC_TOSS_CLIENT_KEY 환경 변수가 설정되지 않았습니다. .env.local 파일에 테스트 클라이언트 키를 등록해 주세요.'
    )
  }
  return clientKey.trim()
}

/**
 * NEXT_PUBLIC_TOSS_CLIENT_KEY를 사용하여 TossPayments SDK 인스턴스를 로드합니다.
 */
export async function getTossPayments(): Promise<TossPaymentsSDK> {
  const clientKey = getTossClientKey()

  if (!tossPaymentsPromise) {
    tossPaymentsPromise = loadTossPayments(clientKey)
  }

  return tossPaymentsPromise
}

/**
 * 클라이언트 키 유형이 결제위젯 키(test_gck_...)인지 API 개별 연동 키(test_ck_...)인지 확인합니다.
 */
export function isWidgetClientKey(clientKey: string): boolean {
  return clientKey.startsWith('test_gck_') || clientKey.startsWith('live_gck_')
}

