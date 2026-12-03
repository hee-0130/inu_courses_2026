import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#F4F4F6] text-zinc-900 flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white rounded-3xl border border-zinc-200/90 shadow-xl p-8 flex flex-col items-center text-center gap-4">
        <span className="text-xs font-mono px-3 py-1 rounded-full bg-zinc-100 text-zinc-600 font-semibold">
          404 NOT FOUND
        </span>
        <h1 className="text-xl font-bold text-zinc-900 tracking-tight">
          페이지를 찾을 수 없습니다
        </h1>
        <p className="text-xs text-zinc-500 leading-relaxed">
          요청하신 페이지가 이동되었거나 존재하지 않습니다.
        </p>
        <Link
          href="/"
          className="mt-2 px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-black text-white text-xs font-semibold transition-colors"
        >
          메인 페이지로 돌아가기
        </Link>
      </div>
    </div>
  )
}
