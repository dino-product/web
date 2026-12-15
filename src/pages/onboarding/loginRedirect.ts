import type { WebLoginProvider } from '@/api/token';
import type { WebLoginFailure } from '@/data/store';

/** 카카오·Apple 로그인 실패 화면 */
export const LOGIN_ERROR_PATH = '/login/error';

/** 로그인 실패 화면에 넘기는 값(location.state). from은 로그인 뒤 갈 원래 경로 */
export interface LoginErrorState {
  provider: WebLoginProvider;
  reason: WebLoginFailure;
  from: string | null;
}

/** 로그인 뒤 갈 경로. RequireAuth가 담아 둔 원래 경로(location.state.from, 같은 출처 경로만)가 없으면 타임테이블 */
export function redirectTarget(from: unknown): string {
  return typeof from === 'string' && /^\/(?![/\\])\S*$/.test(from) && !from.startsWith('/login') ? from : '/timetable';
}
